# POS Billing Desktop

Native thermal printing via Electron IPC — no `pos-print-bridge` / no `localhost:9247` inside the desktop app.

## Run (dev)

```bash
cd pos-billing
npm install
npm run desktop:dev
```

## Print path

`React → window.desktopPrint (preload IPC) → print engine (Electron main) → printer`

The engine (`print/print-engine.cjs`):
- prints one job at a time per printer (different printers in parallel);
- skips a second print of the same `request_id` on the same printer (also after restart, for 24h);
- retries only when nothing reached the printer (connect failures), never after bytes were sent;
- saves job history to `print-jobs.json` in the app data folder; jobs cut off by a crash are marked `interrupted`, not re-sent.

| Connection | How it prints |
|------------|----------------|
| LAN | Raw TCP `:9100` / `:515`, cover / paper check (`DLE EOT 2`) first, sent in 4 KB pieces |
| USB (macOS) | CUPS USB backend, fallback `lp -o raw` |
| USB/BT (Windows) | Winspool RAW (`windows-raw-print.ps1`) |
| Installed queue | CUPS / Windows spooler |
| A4 / laser ("browser" printers) | Silent `webContents.print` (no popup) |

Failures carry a code for the UI and backend: `OFFLINE`, `TIMEOUT`, `PAPER_OUT`, `COVER_OPEN`, `QUEUE_NOT_FOUND`, `NOT_CONFIRMED`, `CONFIG`, `CANCELLED`, `INTERRUPTED`.

## Installers (Phase 4)

```bash
npm run desktop:pack              # unpacked app (smoke)
npm run desktop:dist:mac          # Intel + Apple Silicon
npm run desktop:dist:mac:intel
npm run desktop:dist:mac:arm
npm run desktop:dist:win          # Windows x64 NSIS
```

Artifacts: `pos-billing/release/`.

## Auto-update

The app checks the update server 15 s after start, every 4 h, from **Check updates** in the sidebar, and from the tray menu. A card appears bottom-right: **Download** → progress → install.

| Platform | Install |
|----------|---------|
| Windows | **Restart and install** — waits for running prints, installs silently, reopens |
| macOS (unsigned) | Downloads the `.dmg` for this Mac (sha512 checked), opens it, closes the app; user drags it to Applications |

**Update folder:** `s3://multizone-bucket-01/pos-soft/pos-billing-desktop/` (`package.json` → `build.publish`). Installed apps read it at `https://multizone-bucket-01.s3.amazonaws.com/pos-soft/pos-billing-desktop/`.

**Release a version**
1. Bump `version` in `package.json` (e.g. `0.4.0`). Optional: release notes in `electron/build/release-notes.md`.
2. Run on a Mac:
   - `npm run desktop:release` — Windows + macOS
   - `npm run desktop:release:win` / `npm run desktop:release:mac` — one platform
3. The script builds, checks every installer against `latest.yml` / `latest-mac.yml`, uploads the installers one at a time (each retried up to 4 times), uploads the `.yml` files last, then checks they are publicly readable with the new version.
4. If the upload stops halfway (network drop), run the same command with `-- --upload-only`, e.g. `npm run desktop:release -- --upload-only`. It skips the build and any file already in S3; installed apps keep the previous version until the `.yml` files are uploaded.

AWS keys come from `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` in the shell, else `pos-billing/.env.release` (copy `.env.release.example`), else `AWS_ACCESS_KEY` / `SECRET_ACCESS_KEY` in `pos-backend/.env.local`. The keys need `s3:PutObject` on the folder; the folder must stay publicly readable (`s3:GetObject`).

`desktop:dist:*` still builds locally without uploading.

Test against another server without rebuilding: start the installed app with `POS_UPDATE_URL=https://staging.example.com/pos-billing/`.

**Notes**
- macOS builds are unsigned (`identity: null`) — Gatekeeper may warn until you add Apple Developer signing later. With signing, macOS can switch to automatic install like Windows.
- Tray menu: **Open**, **Start at login**, **Quit**. Closing on macOS hides to tray.

## Scope

- **Phase 1 (done):** LAN discover + TCP print
- **Phase 2 (done):** USB / Bluetooth via OS queues
- **Phase 3 (done):** Captain KOT reliability (`priority`, station emit, tab dedupe)
- **Phase 4 (done):** Installers + tray + start-at-login
