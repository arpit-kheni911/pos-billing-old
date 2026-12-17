/**
 * POS Billing Desktop — Phase 4
 * Packaged Electron app: LAN + USB print, tray, optional login auto-start.
 */
const electron = require('electron');
if (!electron || typeof electron === 'string' || !electron.app) {
  console.error(
    'Electron API unavailable. Unset ELECTRON_RUN_AS_NODE (IDE shells often set it) and run via: npm run desktop:dev',
  );
  process.exit(1);
}
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage } = electron;
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { discoverAllPrinters } = require('./print/discover-all.cjs');
const { printDesktop } = require('./print/print-desktop.cjs');
const { listQueues } = require('./print/os-queues.cjs');
const { PrintEngine } = require('./print/print-engine.cjs');
const { createUpdater } = require('./updater.cjs');

/** @type {PrintEngine | null} */
let printEngine = null;
/** @type {ReturnType<typeof createUpdater> | null} */
let updater = null;

const DESKTOP_VERSION = app.isPackaged
  ? app.getVersion()
  : '0.3.0-phase4-dev';

const isDev =
  Boolean(process.env.VITE_DEV_SERVER_URL) ||
  process.env.ELECTRON_DEV === '1' ||
  !app.isPackaged;

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {Tray | null} */
let tray = null;
let isQuitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });
}

function resolveIconPath() {
  const candidates = [
    path.join(__dirname, 'build', 'icon.png'),
    path.join(process.resourcesPath || '', 'icon.png'),
    path.join(__dirname, '..', 'public', 'pwa-192x192.png'),
  ];
  for (const candidate of candidates) {
    try {
      if (candidate && fs.existsSync(candidate)) return candidate;
    } catch {
      /* ignore */
    }
  }
  return null;
}

function createWindow() {
  const iconPath = resolveIconPath();
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'POS Billing Desktop',
    backgroundColor: '#FBFAFD',
    show: false,
    icon: iconPath || undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  const devUrl =
    process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173';

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('[desktop] did-fail-load', { code, desc, url });
    mainWindow?.show();
    if (!isDev) {
      mainWindow?.webContents.openDevTools({ mode: 'detach' });
    }
  });

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[desktop] render-process-gone', details);
    mainWindow?.show();
  });

  if (isDev) {
    mainWindow.loadURL(devUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    const indexHtml = path.join(__dirname, '..', 'dist', 'index.html');
    console.log('[desktop] loading', indexHtml);
    mainWindow.loadFile(indexHtml).catch((err) => {
      console.error('[desktop] loadFile failed', err);
      mainWindow?.show();
      mainWindow?.webContents.openDevTools({ mode: 'detach' });
    });
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && process.platform === 'darwin') {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function getOpenAtLogin() {
  try {
    const settings = app.getLoginItemSettings();
    return Boolean(settings.openAtLogin);
  } catch {
    return false;
  }
}

function setOpenAtLogin(enabled) {
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      openAsHidden: true,
      path: process.execPath,
      args: app.isPackaged ? [] : [path.resolve(__dirname, '..')],
    });
  } catch (err) {
    console.warn('setLoginItemSettings failed', err);
  }
}

function buildTrayMenu() {
  const openAtLogin = getOpenAtLogin();
  return Menu.buildFromTemplate([
    {
      label: 'Open POS Billing',
      click: () => showMainWindow(),
    },
    { type: 'separator' },
    {
      label: 'Start at login',
      type: 'checkbox',
      checked: openAtLogin,
      click: (item) => setOpenAtLogin(item.checked),
    },
    { type: 'separator' },
    {
      label: `Version ${DESKTOP_VERSION}`,
      enabled: false,
    },
    {
      label: 'Check for updates',
      enabled: app.isPackaged,
      click: () => {
        showMainWindow();
        void updater?.check('user');
      },
    },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
}

function createTray() {
  const iconPath = resolveIconPath();
  let image = iconPath
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty();
  if (!image.isEmpty()) {
    image = image.resize({ width: 18, height: 18 });
  }
  tray = new Tray(image.isEmpty() ? nativeImage.createEmpty() : image);
  tray.setToolTip('POS Billing Desktop');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => showMainWindow());
}

function createPrintEngine() {
  printEngine = new PrintEngine({
    storePath: path.join(app.getPath('userData'), 'print-jobs.json'),
    send: (payload) => printDesktop(payload),
    onUpdate: (job) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('desktop-print:job-update', job);
      }
    },
  });
}

function registerPrintIpc() {
  ipcMain.handle('desktop-branding:read-config', (event) => {
    if (event.sender !== mainWindow?.webContents || event.senderFrame?.url !== mainWindow.webContents.getURL()) return null;
    return fs.promises.readFile(path.join(__dirname, '..', 'dist', 'branding', 'branding.json'), 'utf8');
  });

  ipcMain.handle('desktop-print:status', async () => ({
    ok: true,
    version: DESKTOP_VERSION,
    platform: process.platform,
    hostname: os.hostname(),
    port: 0,
    host: 'desktop-native',
    mode: 'native-engine',
    packaged: app.isPackaged,
    message: 'Desktop print engine — LAN, USB/BT and silent print via IPC',
  }));

  ipcMain.handle('desktop-print:discover', async () => {
    try {
      return await discoverAllPrinters();
    } catch (err) {
      return {
        networks: [],
        devices: [],
        source: 'desktop-native',
        warning: err instanceof Error ? err.message : String(err),
      };
    }
  });

  ipcMain.handle('desktop-print:print', async (_event, payload) => {
    const body = { ...(payload || {}) };
    delete body.html;
    return printEngine.enqueue(body);
  });

  ipcMain.handle('desktop-print:print-html', async (_event, payload) =>
    printEngine.enqueue({
      request_id: payload?.request_id,
      title: payload?.title,
      device_name: payload?.device_name,
      html: String(payload?.html || ''),
    }),
  );

  ipcMain.handle('desktop-print:jobs', async (_event, limit) =>
    printEngine.list(Math.min(Math.max(Number(limit) || 100, 1), 500)),
  );

  ipcMain.handle('desktop-print:retry', async (_event, jobId) =>
    printEngine.retry(String(jobId || '')),
  );

  ipcMain.handle('desktop-print:cancel', async (_event, jobId) =>
    printEngine.cancel(String(jobId || '')),
  );

  ipcMain.handle('desktop-print:queues', async () => {
    try {
      const queues = await listQueues();
      return { ok: true, queues };
    } catch (err) {
      return {
        ok: false,
        queues: [],
        message: err instanceof Error ? err.message : String(err),
      };
    }
  });
}

if (gotLock) {
  app.whenReady().then(() => {
    createPrintEngine();
    registerPrintIpc();
    updater = createUpdater({
      getWindow: () => mainWindow,
      isPrintBusy: () => Boolean(printEngine?.isBusy()),
      beforeQuit: () => {
        isQuitting = true;
        printEngine?.flush();
      },
    });
    updater.registerIpc();
    createWindow();
    createTray();
    updater.start();

    app.on('activate', () => {
      showMainWindow();
    });
  });

  app.on('before-quit', () => {
    isQuitting = true;
    updater?.stop();
    printEngine?.flush();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
