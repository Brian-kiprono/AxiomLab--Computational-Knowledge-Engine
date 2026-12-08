import { computeQuery } from '../../engine/router/computeRouter';
import type { ComputationOptions, ComputationResult } from '../../types/computation';

let workerInstance: Worker | null = null;

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined') {
    return null;
  }
  if (!workerInstance) {
    workerInstance = new Worker(new URL('../../workers/compute.worker.ts', import.meta.url), {
      type: 'module',
    });
  }
  return workerInstance;
}

export function resetWorker(): void {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
}

/**
 * Executes a computation in the Web Worker with timeout & AbortSignal cancellation
 * so heavy plots or large computations never freeze the UI thread.
 */
export function runComputationAsync(
  query: string,
  options: Partial<ComputationOptions> = {},
  signal?: AbortSignal,
  timeoutMs = 5000
): Promise<ComputationResult> {
  const worker = getWorker();
  if (!worker) {
    return Promise.resolve(computeQuery(query, options));
  }

  return new Promise((resolve, reject) => {
    const requestId = crypto.randomUUID();
    let settled = false;

    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
      clearTimeout(timer);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resetWorker();
      reject(new DOMException('Computation cancelled by user.', 'AbortError'));
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resetWorker();
      reject(new Error(`Computation timed out after ${timeoutMs} ms.`));
    }, timeoutMs);

    const onMessage = (event: MessageEvent<{ requestId: string; result?: ComputationResult; error?: string }>) => {
      if (event.data.requestId !== requestId || settled) return;
      settled = true;
      cleanup();
      if (event.data.error) {
        reject(new Error(event.data.error));
      } else if (event.data.result) {
        resolve(event.data.result);
      } else {
        reject(new Error('Empty response from computation worker.'));
      }
    };

    const onError = (err: ErrorEvent) => {
      if (settled) return;
      settled = true;
      cleanup();
      resetWorker();
      reject(new Error(err.message || 'Worker error during computation.'));
    };

    if (signal?.aborted) {
      onAbort();
      return;
    }

    signal?.addEventListener('abort', onAbort, { once: true });
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage({ requestId, query, options });
  });
}
