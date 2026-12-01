/**
 * Phase 2 — OS spooler queue list + fast accept confirm.
 * Ports relevant parts of pos-print-bridge queue.ts for Electron main.
 */
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

const execFileAsync = promisify(execFile);

function normalizeQueueName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '');
}

function queueNamesMatch(a, b) {
  return normalizeQueueName(a) === normalizeQueueName(b);
}

async function cupsPrinterState(queue) {
  try {
    const { stdout } = await execFileAsync('lpstat', ['-p', queue], { timeout: 8000 });
    const text = stdout.trim();
    const lower = text.toLowerCase();
    if (lower.includes('disabled') || lower.includes('offline')) {
      return { state: 'offline', detail: text };
    }
    if (lower.includes('paused') || lower.includes('stopped')) {
      return { state: 'paused', detail: text };
    }
    if (lower.includes('idle') || lower.includes('printing') || lower.includes('enabled')) {
      return { state: 'online', detail: text };
    }
    return { state: 'unknown', detail: text };
  } catch (error) {
    return {
      state: 'error',
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

async function cupsListJobs(queue) {
  try {
    const args = queue ? ['-o', queue] : ['-o'];
    const { stdout } = await execFileAsync('lpstat', args, { timeout: 8000 });
    const jobs = [];
    for (const line of stdout.split('\n')) {
      const match = line.match(/^(\S+)\s+(\S+)\s+(\d+)\s+(.+)$/);
      if (!match) continue;
      const osJobId = match[1];
      const queueName = osJobId.replace(/-\d+$/, '');
      jobs.push({
        os_job_id: osJobId,
        queue: queue || queueName,
        title: match[2],
        state: 'pending',
        size: Number(match[3]) || undefined,
        submitted_at: match[4]?.trim() || null,
      });
    }
    return jobs;
  } catch {
    return [];
  }
}

async function cupsListQueues() {
  const names = new Set();
  try {
    const { stdout } = await execFileAsync('lpstat', ['-a'], { timeout: 8000 });
    for (const line of stdout.split('\n')) {
      const name = line.trim().split(/\s+/)[0];
      if (name) names.add(name);
    }
  } catch {
    /* ignore */
  }
  try {
    const { stdout } = await execFileAsync('lpstat', ['-v'], { timeout: 8000 });
    for (const line of stdout.split('\n')) {
      const match = line.match(/^device for (.+):/i);
      if (match?.[1]) names.add(match[1].trim());
    }
  } catch {
    /* ignore */
  }

  const queues = [];
  for (const name of [...names].sort()) {
    const { state, detail } = await cupsPrinterState(name);
    const jobs = await cupsListJobs(name);
    queues.push({
      name,
      state,
      detail,
      pending_count: jobs.length,
      jobs,
    });
  }
  return queues;
}

async function cupsCancelJob(osJobId) {
  await execFileAsync('cancel', [osJobId], { timeout: 8000 });
}

async function windowsPrinterState(queue) {
  const script = `
$ErrorActionPreference = 'Stop'
$p = Get-Printer -Name ${JSON.stringify(queue)} -ErrorAction Stop
$state = 'online'
$detail = [string]$p.PrinterStatus
if ($p.PrinterStatus -match 'Offline|Error|NotAvailable') { $state = 'offline' }
elseif ($p.PrinterStatus -match 'Paused') { $state = 'paused' }
elseif ($p.WorkOffline) { $state = 'offline' }
@{ state = $state; detail = $detail } | ConvertTo-Json -Compress
`;
  try {
    const { stdout } = await execFileAsync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout: 15000, maxBuffer: 2 * 1024 * 1024 },
    );
    const parsed = JSON.parse(stdout.trim() || '{}');
    return {
      state: parsed.state || 'unknown',
      detail: parsed.detail || '',
    };
  } catch (error) {
    return {
      state: 'error',
      detail: error instanceof Error ? error.message : String(error),
    };
  }
}

async function windowsListJobs(queue) {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Get-PrintJob -PrinterName ${JSON.stringify(queue)} | ForEach-Object {
  [PSCustomObject]@{
    os_job_id = [string]$_.Id
    queue = ${JSON.stringify(queue)}
    title = $_.DocumentName
    state = [string]$_.JobStatus
    size = $_.Size
    submitted_at = if ($_.SubmittedTime) { $_.SubmittedTime.ToString('o') } else { $null }
  }
} | ConvertTo-Json -Compress
`;
  try {
    const { stdout } = await execFileAsync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout: 15000, maxBuffer: 4 * 1024 * 1024 },
    );
    const trimmed = stdout.trim();
    if (!trimmed) return [];
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

async function windowsListQueues() {
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
Get-Printer | ForEach-Object {
  $jobs = @(Get-PrintJob -PrinterName $_.Name -ErrorAction SilentlyContinue)
  $state = 'online'
  if ($_.WorkOffline -or $_.PrinterStatus -match 'Offline|Error|NotAvailable') { $state = 'offline' }
  elseif ($_.PrinterStatus -match 'Paused') { $state = 'paused' }
  [PSCustomObject]@{
    name = $_.Name
    state = $state
    detail = [string]$_.PrinterStatus
    pending_count = $jobs.Count
    jobs = @($jobs | ForEach-Object {
      [PSCustomObject]@{
        os_job_id = [string]$_.Id
        queue = $_.PrinterName
        title = $_.DocumentName
        state = [string]$_.JobStatus
        size = $_.Size
        submitted_at = if ($_.SubmittedTime) { $_.SubmittedTime.ToString('o') } else { $null }
      }
    })
  }
} | ConvertTo-Json -Compress -Depth 5
`;
  try {
    const { stdout } = await execFileAsync(
      'powershell',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
      { timeout: 30000, maxBuffer: 8 * 1024 * 1024 },
    );
    const trimmed = stdout.trim();
    if (!trimmed) return [];
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

async function windowsCancelJob(queue, osJobId) {
  const script = `
$ErrorActionPreference = 'Stop'
Remove-PrintJob -PrinterName ${JSON.stringify(queue)} -ID ${Number(osJobId)}
`;
  await execFileAsync(
    'powershell',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { timeout: 15000 },
  );
}

async function listQueues() {
  if (process.platform === 'win32') return windowsListQueues();
  return cupsListQueues();
}

async function listQueueJobs(queue) {
  if (process.platform === 'win32') return windowsListJobs(queue);
  return cupsListJobs(queue);
}

async function cancelQueueJob(queue, osJobId) {
  if (process.platform === 'win32') {
    await windowsCancelJob(queue, osJobId);
    return;
  }
  await cupsCancelJob(osJobId);
}

function parseCupsSubmitJobId(stdout) {
  const match = String(stdout || '').match(/request id is\s+(\S+)/i);
  return match?.[1]?.replace(/[.,;]+$/, '') || null;
}

/** Fast accept: fail if offline/paused; otherwise treat as printed. */
async function acceptQueuePrint({ queue, osJobId }) {
  const { state, detail } =
    process.platform === 'win32'
      ? await windowsPrinterState(queue)
      : await cupsPrinterState(queue);

  if (state === 'offline' || state === 'error' || state === 'paused') {
    if (osJobId) {
      try {
        await cancelQueueJob(queue, osJobId);
      } catch {
        /* best effort */
      }
    }
    const jobs = await listQueueJobs(queue);
    return {
      printed: false,
      status: 'failed',
      message:
        state === 'paused'
          ? `Printer paused — job not printed (${detail || state})`
          : `Printer ${state} — job not printed`,
      os_job_id: osJobId || null,
      queue_jobs: jobs.length,
      printer_state: state,
    };
  }

  const jobs = await listQueueJobs(queue);
  return {
    printed: true,
    status: 'printed',
    message: 'Print accepted by printer queue',
    os_job_id: osJobId || null,
    queue_jobs: jobs.length,
    printer_state: state,
  };
}

module.exports = {
  listQueues,
  listQueueJobs,
  cancelQueueJob,
  acceptQueuePrint,
  parseCupsSubmitJobId,
  queueNamesMatch,
  cupsPrinterState,
  windowsPrinterState,
};
