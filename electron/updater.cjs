/**
 * Desktop auto-update (electron-updater, generic provider on our update server).
 *
 * Windows / Linux: check → download (progress) → restart and install.
 * macOS (unsigned build): Squirrel.Mac refuses unsigned updates, so the app
 * downloads the matching .dmg itself, verifies its sha512, opens it, and the
 * user drags the app to Applications.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { app, ipcMain, net, shell } = require('electron');

const FIRST_CHECK_DELAY_MS = 15_000;
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;
const PRINT_IDLE_WAIT_MS = 60_000;
const PLACEHOLDER_HOST = 'updates.example.com';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Feed URL: POS_UPDATE_URL override, else from app-update.yml written by electron-builder
 * (generic → `url`, s3 → same base URL electron-updater itself uses).
 */
function readFeedUrl() {
  const override = String(process.env.POS_UPDATE_URL || '').trim();
  if (override) return override;
  try {
    const raw = fs.readFileSync(path.join(process.resourcesPath, 'app-update.yml'), 'utf8');
    const field = (name) => {
      const match = raw.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'));
      return match ? match[1].trim().replace(/^['"]|['"]$/g, '') : null;
    };
    if (field('provider') === 's3') {
      if (!field('bucket')) return null;
      const { getS3LikeProviderBaseUrl } = require('builder-util-runtime');
      const base = getS3LikeProviderBaseUrl({
        provider: 's3',
        bucket: field('bucket'),
        region: field('region') || undefined,
        path: field('path') || undefined,
      });
      return base.endsWith('/') ? base : `${base}/`;
    }
    return field('url');
  } catch {
    return null;
  }
}

function notesToText(releaseNotes) {
  if (!releaseNotes) return null;
  const text = Array.isArray(releaseNotes)
    ? releaseNotes.map((n) => n?.note || '').filter(Boolean).join('\n\n')
    : String(releaseNotes);
  // Release notes may be HTML (from release-notes.md); the UI shows plain text.
  return text.replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim() || null;
}

function friendlyError(err) {
  const message = err instanceof Error ? err.message : String(err || 'Update failed');
  const lower = message.toLowerCase();
  if (lower.includes('enotfound') || lower.includes('econnrefused') || lower.includes('net::') || lower.includes('etimedout')) {
    return 'Could not reach the update server. Check the internet connection and try again.';
  }
  if (lower.includes('404') || lower.includes('403') || lower.includes('cannot find latest') || lower.includes('channel_file_not_found')) {
    return 'No update information on the update server yet.';
  }
  if (lower.includes('sha512') || lower.includes('checksum')) {
    return 'The downloaded update was damaged. Please try again.';
  }
  return message;
}

/**
 * @param {{ getWindow: () => import('electron').BrowserWindow | null, isPrintBusy: () => boolean, beforeQuit: () => void }} deps
 */
function createUpdater(deps) {
  const supported = app.isPackaged;
  const installMode = process.platform === 'darwin' ? 'manual-dmg' : 'auto';
  const feedUrl = supported ? readFeedUrl() : null;
  const configured = Boolean(feedUrl) && !String(feedUrl).includes(PLACEHOLDER_HOST);

  /** @type {import('electron-updater').AppUpdater | null} */
  let autoUpdater = null;
  let latestInfo = null;
  let checking = null;
  let downloading = null;
  let timer = null;

  const state = {
    status: supported ? (configured ? 'idle' : 'not-configured') : 'unsupported',
    currentVersion: app.getVersion(),
    platform: process.platform,
    installMode,
    version: null,
    releaseNotes: null,
    releaseDate: null,
    percent: null,
    transferred: null,
    total: null,
    bytesPerSecond: null,
    downloadedFile: null,
    message: supported
      ? configured
        ? null
        : 'Update server is not set for this build.'
      : 'Updates work in the installed app only.',
    lastCheckedAt: null,
    /** 'user' when the last check/download was started by a click (UI shows errors only then). */
    source: 'auto',
  };

  function publish(patch) {
    Object.assign(state, patch);
    const win = deps.getWindow();
    if (win && !win.isDestroyed()) win.webContents.send('desktop-update:state', { ...state });
  }

  function getAutoUpdater() {
    if (autoUpdater) return autoUpdater;
    ({ autoUpdater } = require('electron-updater'));
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowDowngrade = false;
    if (process.env.POS_UPDATE_URL) {
      autoUpdater.setFeedURL({ provider: 'generic', url: process.env.POS_UPDATE_URL });
    }

    autoUpdater.on('update-available', (info) => {
      latestInfo = info;
      publish({
        status: 'available',
        version: info.version,
        releaseNotes: notesToText(info.releaseNotes),
        releaseDate: info.releaseDate || null,
        message: null,
      });
    });
    autoUpdater.on('update-not-available', () => {
      publish({ status: 'up-to-date', version: null, releaseNotes: null, message: null });
    });
    autoUpdater.on('download-progress', (p) => {
      publish({
        status: 'downloading',
        percent: Math.round(p.percent || 0),
        transferred: p.transferred || 0,
        total: p.total || 0,
        bytesPerSecond: p.bytesPerSecond || 0,
      });
    });
    autoUpdater.on('update-downloaded', (info) => {
      publish({ status: 'downloaded', version: info.version, percent: 100, message: null });
    });
    autoUpdater.on('error', (err) => {
      console.error('[updater]', err);
      publish({ status: 'error', message: friendlyError(err) });
    });
    return autoUpdater;
  }

  async function check(source = 'auto') {
    if (!supported || !configured) return { ...state };
    if (state.status === 'downloading' || state.status === 'downloaded') return { ...state };
    if (checking) return checking;
    publish({ status: 'checking', source, message: null });
    checking = (async () => {
      try {
        await getAutoUpdater().checkForUpdates();
      } catch (err) {
        publish({ status: 'error', message: friendlyError(err) });
      } finally {
        publish({ lastCheckedAt: new Date().toISOString() });
        checking = null;
      }
      return { ...state };
    })();
    return checking;
  }

  async function downloadMacDmg() {
    const info = latestInfo;
    const base = feedUrl.endsWith('/') ? feedUrl : `${feedUrl}/`;
    const files = Array.isArray(info?.files) ? info.files : [];
    const dmgs = files.filter((f) => /\.dmg$/i.test(String(f.url)));
    const entry = dmgs.find((f) => String(f.url).includes(process.arch)) || dmgs[0] || null;
    const fileName = entry?.url || `POS Billing Desktop-${info.version}-mac-${process.arch}.dmg`;
    const url = new URL(fileName, base).toString();
    const target = path.join(app.getPath('downloads'), path.basename(decodeURIComponent(new URL(url).pathname)));

    const res = await net.fetch(url);
    if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
    const total = Number(res.headers.get('content-length')) || Number(entry?.size) || 0;
    const hash = crypto.createHash('sha512');
    const out = fs.createWriteStream(`${target}.part`);
    const reader = res.body.getReader();
    let transferred = 0;
    let lastEmit = 0;
    const started = Date.now();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = Buffer.from(value);
        hash.update(chunk);
        transferred += chunk.length;
        if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
        if (Date.now() - lastEmit > 250) {
          lastEmit = Date.now();
          const seconds = Math.max((Date.now() - started) / 1000, 0.001);
          publish({
            status: 'downloading',
            percent: total ? Math.round((transferred / total) * 100) : null,
            transferred,
            total,
            bytesPerSecond: Math.round(transferred / seconds),
          });
        }
      }
    } finally {
      await new Promise((r) => out.end(r));
    }
    if (entry?.sha512 && hash.digest('base64') !== entry.sha512) {
      fs.rmSync(`${target}.part`, { force: true });
      throw new Error('sha512 checksum mismatch');
    }
    fs.renameSync(`${target}.part`, target);
    publish({ status: 'downloaded', percent: 100, transferred, total, downloadedFile: target, message: null });
  }

  async function download() {
    if (state.status !== 'available' && state.status !== 'error') return { ...state };
    if (!latestInfo) return { ...state };
    if (downloading) return downloading;
    publish({ status: 'downloading', source: 'user', percent: 0, message: null });
    downloading = (async () => {
      try {
        if (installMode === 'manual-dmg') await downloadMacDmg();
        else await getAutoUpdater().downloadUpdate();
      } catch (err) {
        console.error('[updater] download failed', err);
        publish({ status: 'error', message: friendlyError(err) });
      } finally {
        downloading = null;
      }
      return { ...state };
    })();
    return downloading;
  }

  async function install() {
    if (state.status !== 'downloaded') return { ok: false, message: 'No downloaded update yet' };
    if (deps.isPrintBusy()) {
      publish({ message: 'Waiting for prints to finish before installing…' });
      const start = Date.now();
      while (deps.isPrintBusy() && Date.now() - start < PRINT_IDLE_WAIT_MS) await sleep(500);
      if (deps.isPrintBusy()) {
        publish({ message: 'Prints are still running. Try installing again in a moment.' });
        return { ok: false, message: state.message };
      }
    }

    if (installMode === 'manual-dmg') {
      const error = await shell.openPath(state.downloadedFile || '');
      if (error) {
        publish({ message: `Could not open the installer: ${error}. It is in your Downloads folder.` });
        return { ok: false, message: state.message };
      }
      publish({ message: 'Drag POS Billing Desktop into Applications, replace the old one, then open it again.' });
      setTimeout(() => {
        deps.beforeQuit();
        app.quit();
      }, 2_000);
      return { ok: true };
    }

    deps.beforeQuit();
    setImmediate(() => getAutoUpdater().quitAndInstall(true, true));
    return { ok: true };
  }

  function registerIpc() {
    ipcMain.handle('desktop-update:get-state', () => ({ ...state }));
    ipcMain.handle('desktop-update:check', () => check('user'));
    ipcMain.handle('desktop-update:download', () => download());
    ipcMain.handle('desktop-update:install', () => install());
  }

  function start() {
    if (!supported || !configured) return;
    setTimeout(() => void check('auto'), FIRST_CHECK_DELAY_MS);
    timer = setInterval(() => void check('auto'), CHECK_INTERVAL_MS);
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  return { registerIpc, start, stop, check, download, install, getState: () => ({ ...state }) };
}

module.exports = { createUpdater };
