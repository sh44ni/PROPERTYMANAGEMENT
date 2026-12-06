type Format = 'PDF' | 'Excel';
export type ExportStage = 'preparing' | 'rendering' | 'writing' | 'waiting' | 'ready' | 'too_large' | 'failed';
export type ExportJob = {
  id: string;
  filename: string;
  format: Format;
  stages: ExportStage[];
  restoreId?: string;
  retryable?: boolean;
  href?: string;
};
type Task = (progress: (stage: ExportStage) => void) => Promise<string | null>;

const empty: ExportJob[] = [];
let jobs: ExportJob[] = empty;
const listeners = new Set<() => void>();
const retries = new Map<string, Task>();
const active = new Map<string, Promise<void>>();
const persistedKey = 'telal:pdf-exports';
let sessionVersion = 0;

export const exportJobs = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  snapshot: () => jobs,
  serverSnapshot: () => empty,
};

function publish(job: ExportJob) {
  jobs = [job, ...jobs.filter((entry) => entry.id !== job.id)];
  for (const listener of listeners) listener();
}

export function dismissExport(id: string) {
  const job = jobs.find((entry) => entry.id === id);
  if (!job || active.has(id)) return;
  if (job.href?.startsWith('blob:')) URL.revokeObjectURL(job.href);
  retries.delete(id);
  if (job.restoreId) remember(job.restoreId, false);
  jobs = jobs.filter((entry) => entry.id !== id);
  for (const listener of listeners) listener();
}

export function clearExportSession() {
  sessionVersion++;
  for (const job of jobs) {
    if (job.href?.startsWith('blob:')) URL.revokeObjectURL(job.href);
  }
  jobs = empty;
  retries.clear();
  active.clear();
  try { sessionStorage.removeItem(persistedKey); } catch { /* Storage is optional. */ }
  for (const listener of listeners) listener();
}

export function downloadExport(href: string, filename: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function run(job: ExportJob, task: Task, autoDownload = true) {
  const inProgress = active.get(job.id);
  if (inProgress) return inProgress;
  if (job.href?.startsWith('blob:')) URL.revokeObjectURL(job.href);
  const version = sessionVersion;
  job = { ...job, href: undefined, retryable: true, stages: ['preparing'] };
  publish(job);

  function progress(stage: ExportStage) {
    if (version !== sessionVersion || job.stages.at(-1) === stage) return;
    job = { ...job, stages: [...job.stages, stage] };
    publish(job);
  }

  retries.set(job.id, task);
  const promise = Promise.resolve().then(() => task(progress)).then((href) => {
    if (version !== sessionVersion) {
      if (href?.startsWith('blob:')) URL.revokeObjectURL(href);
      return;
    }
    if (!href) {
      if (job.stages.at(-1) !== 'too_large') progress('failed');
      return;
    }
    const id = href.startsWith('/api/render-pdf?') ? new URLSearchParams(href.split('?')[1]).get('job') : null;
    job = { ...job, href, restoreId: id ?? job.restoreId };
    progress('ready');
    if (autoDownload) downloadExport(href, job.filename);
  }).catch(() => progress('failed')).finally(() => {
    if (active.get(job.id) === promise) active.delete(job.id);
  });
  active.set(job.id, promise);
  return promise;
}

export function startExport(filename: string, format: Format, work: Task, id: string = crypto.randomUUID()) {
  return run({ id, filename, format, stages: [] }, work);
}

export function retryExport(id: string) {
  const job = jobs.find((entry) => entry.id === id);
  const task = retries.get(id);
  if (job && task) void run(job, task);
}

type PdfStatus = { id: string; filename: string; status: 'rendering' | 'ready' | 'failed' };

function remembered() {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(persistedKey) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function remember(id: string, save: boolean) {
  try {
    const ids = remembered().filter((entry) => entry !== id);
    if (save) ids.unshift(id);
    sessionStorage.setItem(persistedKey, JSON.stringify(ids.slice(0, 12)));
  } catch {
    // Progress still works when the browser disallows session storage.
  }
}

function statusUrl(id: string) {
  return '/api/render-pdf?job=' + encodeURIComponent(id);
}

async function waitForPdf(job: PdfStatus, progress: (stage: ExportStage) => void, signal?: AbortSignal) {
  let current = job;
  const deadline = Date.now() + 90_000;
  let attempt = 0;
  while (current.status === 'rendering' && Date.now() < deadline) {
    progress(attempt < 4 ? 'rendering' : 'waiting');
    await new Promise((resolve) => setTimeout(resolve, Math.min(1_500 + attempt * 1_000, 5_000)));
    signal?.throwIfAborted();
    if (document.visibilityState === 'hidden' && attempt > 0) continue;
    attempt++;
    let response: Response;
    try {
      response = await fetch(statusUrl(job.id), { signal: signal ?? AbortSignal.timeout(8_000) });
    } catch {
      continue;
    }
    if (response.ok) current = await response.json() as PdfStatus;
    else if (response.status < 500) break;
  }
  if (current.status === 'failed') remember(job.id, false);
  return current.status === 'ready' ? statusUrl(job.id) + '&download=1' : null;
}

export async function requestPdfExport(
  payload: { kind: string; html: string; filename: string; landscape?: boolean },
  progress: (stage: ExportStage) => void,
) {
  const version = sessionVersion;
  progress('rendering');
  const response = await fetch('/api/render-pdf', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, background: true }),
  });
  if (!response.ok) throw new Error('PDF export was rejected');
  const result = await response.json() as PdfStatus | { url: string };
  if (version !== sessionVersion) return null;
  if ('url' in result) return result.url;
  remember(result.id, true);
  return waitForPdf(result, progress);
}

export async function restorePdfExports(signal: AbortSignal) {
  for (const id of remembered()) {
    const response = await fetch(statusUrl(id), { signal }).catch(() => null);
    if (signal.aborted) return;
    if (!response?.ok) {
      if (response?.status === 404) remember(id, false);
      continue;
    }
    const job = await response.json() as PdfStatus;
    if (jobs.some((entry) => entry.id === id || entry.restoreId === id)) continue;
    if (job.status === 'failed') {
      publish({ id, filename: job.filename, format: 'PDF', stages: ['preparing', 'failed'] });
      remember(id, false);
    } else if (job.status === 'ready') {
      publish({ id, restoreId: id, filename: job.filename, format: 'PDF', stages: ['ready'], href: statusUrl(id) + '&download=1' });
    } else {
      void run({ id, restoreId: id, filename: job.filename, format: 'PDF', stages: [] },
        (progress) => waitForPdf(job, progress), false);
    }
  }
}
