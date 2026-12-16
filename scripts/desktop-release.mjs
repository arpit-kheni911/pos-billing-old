#!/usr/bin/env node
/**
 * Build POS Billing Desktop and upload it to the S3 update folder
 * (package.json → build.publish). Installed apps pick it up from there.
 *
 *   npm run desktop:release:win   # Windows installer
 *   npm run desktop:release:mac   # macOS Intel + Apple Silicon
 *   npm run desktop:release       # both
 *
 * If the upload breaks halfway, resume without rebuilding (uploaded files are skipped):
 *   npm run desktop:release -- --upload-only
 *
 * AWS keys are read from (first match wins):
 *   1. AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY in the shell
 *   2. pos-billing/.env.release
 *   3. pos-backend/.env.local, then pos-backend/.env  (AWS_ACCESS_KEY / SECRET_ACCESS_KEY)
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, rmSync, statSync } from 'node:fs';
import https from 'node:https';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const requireFromHere = createRequire(import.meta.url);
const aws4 = requireFromHere('aws4');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const releaseDir = join(root, pkg.build?.directories?.output || 'release');
const args = process.argv.slice(2);
const uploadOnly = args.includes('--upload-only');
const target = args.find((a) => !a.startsWith('--')) || 'all';
const UPLOAD_ATTEMPTS = 4;
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000];
const UPLOAD_IDLE_TIMEOUT_MS = 60_000;
const PLATFORM_FLAGS = { win: ['--win', '--x64'], mac: ['--mac'], all: ['--win', '--x64', '--mac'] };

if (!PLATFORM_FLAGS[target]) {
  console.error(`Unknown target "${target}". Use: win | mac | all`);
  process.exit(1);
}
if (target !== 'win' && process.platform !== 'darwin') {
  console.error('macOS builds must run on a Mac. Use: npm run desktop:release:win');
  process.exit(1);
}

function parseEnvFile(file) {
  const out = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    out[match[1]] = match[2].replace(/^['"]|['"]$/g, '').trim();
  }
  return out;
}

function resolveAwsKeys() {
  if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
    return { source: 'shell environment' };
  }
  const candidates = [
    join(root, '.env.release'),
    join(root, '..', 'pos-backend', '.env.local'),
    join(root, '..', 'pos-backend', '.env'),
  ];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    const env = parseEnvFile(file);
    const id = env.AWS_ACCESS_KEY_ID || env.AWS_ACCESS_KEY;
    const secret = env.AWS_SECRET_ACCESS_KEY || env.SECRET_ACCESS_KEY;
    if (id && secret) {
      process.env.AWS_ACCESS_KEY_ID = id;
      process.env.AWS_SECRET_ACCESS_KEY = secret;
      return { source: file.replace(`${join(root, '..')}/`, '') };
    }
  }
  return null;
}

const publish = (pkg.build?.publish || [])[0];
if (publish?.provider !== 's3' || !publish.bucket) {
  console.error('package.json build.publish[0] must be the s3 update folder.');
  process.exit(1);
}
const prefix = String(publish.path || '').replace(/^\/+|\/+$/g, '');
const publicBase = `https://${publish.bucket}.s3.${publish.region}.amazonaws.com/${prefix ? `${prefix}/` : ''}`;

const keys = resolveAwsKeys();
if (!keys) {
  console.error(
    'AWS keys not found. Add AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY to pos-billing/.env.release (see .env.release.example).',
  );
  process.exit(1);
}

console.log(`\nReleasing POS Billing Desktop v${pkg.version} (${target})`);
console.log(`Upload to: s3://${publish.bucket}/${prefix}/`);
console.log(`AWS keys from: ${keys.source}\n`);

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

function run(cmd, args, extraEnv = {}) {
  const res = spawnSync(cmd, args, {
    cwd: root,
    stdio: 'inherit',
    env: { ...env, ...extraEnv },
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error(`\n${cmd} ${args.join(' ')} failed (exit ${res.status}).`);
    process.exit(res.status || 1);
  }
}

if (uploadOnly) {
  console.log('Skipping build (--upload-only): uploading the files already in release/.\n');
} else {
  // Old latest*.yml files from an earlier build must not be uploaded by mistake.
  if (releaseDir !== root) rmSync(releaseDir, { recursive: true, force: true });
  run('npm', ['run', 'desktop:build']);
  run('npx', ['electron-builder', ...PLATFORM_FLAGS[target], '--publish', 'never']);
}

function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function hashFile(file, algorithm, encoding) {
  return new Promise((resolve, reject) => {
    const hash = createHash(algorithm);
    createReadStream(file)
      .on('error', reject)
      .on('data', (chunk) => hash.update(chunk))
      .on('end', () => resolve(hash.digest(encoding)));
  });
}

function readUpdateInfo(name) {
  const file = join(releaseDir, name);
  if (!existsSync(file)) fail(`release/${name} is missing — the build did not finish. Run the release again without --upload-only.`);
  const raw = readFileSync(file, 'utf8');
  const version = raw.match(/^version:\s*(.+)$/m)?.[1]?.trim().replace(/^['"]|['"]$/g, '');
  if (version !== pkg.version) {
    fail(`release/${name} is for v${version}, not v${pkg.version}. Run the release again without --upload-only.`);
  }
  const entries = [];
  const re = /-\s+url:\s*(.+)\n\s+sha512:\s*(\S+)\n\s+size:\s*(\d+)/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    entries.push({ name: m[1].trim().replace(/^['"]|['"]$/g, ''), sha512: m[2], size: Number(m[3]) });
  }
  if (!entries.length) fail(`release/${name} lists no installer files.`);
  return { name, entries };
}

/** Every installer listed in latest*.yml must exist and match its checksum, or apps reject the update. */
async function collectArtifacts(infos) {
  const artifacts = [];
  for (const info of infos) {
    for (const entry of info.entries) {
      const file = join(releaseDir, entry.name);
      if (!existsSync(file)) fail(`release/${entry.name} (listed in ${info.name}) is missing.`);
      if (statSync(file).size !== entry.size || (await hashFile(file, 'sha512', 'base64')) !== entry.sha512) {
        fail(`release/${entry.name} does not match ${info.name}. Run the release again without --upload-only.`);
      }
      artifacts.push(file);
      if (existsSync(`${file}.blockmap`)) artifacts.push(`${file}.blockmap`);
    }
  }
  return artifacts;
}

const s3Upload = requireFromHere('electron-publish/out/s3/s3UploadHelper.js');
const credentials = {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  sessionToken: process.env.AWS_SESSION_TOKEN || undefined,
};
const s3Host = `${publish.bucket}.s3.${publish.region}.amazonaws.com`;
const keyFor = (file) => `${prefix ? `${prefix}/` : ''}${basename(file)}`;
const urlPathFor = (key) => `/${key.split('/').map(encodeURIComponent).join('/')}`;

/** ETag of the object already in S3 (MD5 for single-part uploads), or null. */
function remoteEtag(key) {
  const signed = aws4.sign(
    { service: 's3', region: publish.region, method: 'HEAD', host: s3Host, path: urlPathFor(key), headers: {} },
    credentials,
  );
  return new Promise((resolve) => {
    const req = https.request({ hostname: s3Host, path: urlPathFor(key), method: 'HEAD', headers: signed.headers }, (res) => {
      res.resume();
      resolve(res.statusCode === 200 ? String(res.headers.etag || '').replace(/"/g, '') : null);
    });
    req.setTimeout(15_000, () => req.destroy());
    req.on('error', () => resolve(null));
    req.end();
  });
}

const formatMb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

function putOnce(file, key) {
  const { req, done } = s3Upload.startS3PutObject({
    file,
    key,
    bucket: publish.bucket,
    region: publish.region,
    acl: publish.acl ?? undefined,
    contentType: s3Upload.getS3ContentType(file),
    credentials,
  });
  req.setTimeout(UPLOAD_IDLE_TIMEOUT_MS, () => req.destroy(new Error('upload stalled (no progress for 60s)')));
  return done;
}

async function upload(file) {
  const key = keyFor(file);
  const size = statSync(file).size;
  const md5 = await hashFile(file, 'md5', 'hex');
  if ((await remoteEtag(key)) === md5) {
    console.log(`  skip   ${basename(file)} (already uploaded)`);
    return;
  }
  for (let attempt = 1; attempt <= UPLOAD_ATTEMPTS; attempt++) {
    const started = Date.now();
    process.stdout.write(`  upload ${basename(file)} (${formatMb(size)})${attempt > 1 ? ` — attempt ${attempt}` : ''}… `);
    try {
      await putOnce(file, key);
      if ((await remoteEtag(key)) !== md5) throw new Error('uploaded file does not match the local file');
      console.log(`done in ${Math.round((Date.now() - started) / 1000)}s`);
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`failed: ${message}`);
      if (/HTTP 40[13]/.test(message)) {
        fail('S3 refused the upload. The AWS keys need s3:PutObject on this folder.');
      }
      if (attempt < UPLOAD_ATTEMPTS) {
        const wait = RETRY_DELAYS_MS[attempt - 1];
        console.log(`         retrying in ${wait / 1000}s…`);
        await new Promise((r) => setTimeout(r, wait));
      }
    }
  }
  fail(
    `Could not upload ${basename(file)} after ${UPLOAD_ATTEMPTS} attempts. Check the internet connection, then run:\n` +
      `  npm run desktop:release${target === 'all' ? '' : `:${target}`} -- --upload-only\n` +
      'Files already uploaded are skipped, and installed apps keep using the previous version until it finishes.',
  );
}

const updateInfos = [];
if (target !== 'mac') updateInfos.push(readUpdateInfo('latest.yml'));
if (target !== 'win') updateInfos.push(readUpdateInfo('latest-mac.yml'));

console.log('\nChecking build files…');
const artifacts = await collectArtifacts(updateInfos);

console.log(`\nUploading to s3://${publish.bucket}/${prefix}/ (one file at a time)…`);
for (const file of artifacts) await upload(file);
// Update info goes last so installed apps never see a version whose installers are not uploaded yet.
for (const info of updateInfos) await upload(join(releaseDir, info.name));

async function verify(file) {
  const url = `${publicBase}${file}`;
  try {
    const res = await fetch(`${url}?t=${Date.now()}`);
    const text = res.ok ? await res.text() : '';
    const version = text.match(/^version:\s*(.+)$/m)?.[1]?.trim();
    if (res.ok && version === pkg.version) {
      console.log(`  OK  ${url} → v${version}`);
      return true;
    }
    console.error(
      `  FAIL ${url} → HTTP ${res.status}${version ? ` (v${version})` : ''}. ` +
        (res.status === 403
          ? 'Files must be publicly readable — allow s3:GetObject on this folder in the bucket policy.'
          : 'Upload did not complete.'),
    );
    return false;
  } catch (err) {
    console.error(`  FAIL ${url} → ${err instanceof Error ? err.message : err}`);
    return false;
  }
}

console.log('\nChecking installed apps can read the update…');
const checks = [];
if (target !== 'mac') checks.push(verify('latest.yml'));
if (target !== 'win') checks.push(verify('latest-mac.yml'));
const ok = (await Promise.all(checks)).every(Boolean);
console.log(ok ? `\nReleased v${pkg.version}. Installed apps will show the update within 4 hours (or on Check updates).\n` : '\nRelease uploaded but not readable yet — fix the issue above.\n');
process.exit(ok ? 0 : 1);
