import { computeQuery } from '../engine/router/computeRouter';
import type { ComputationOptions, ComputationResult } from '../types/computation';

interface WorkerRequest {
  requestId: string;
  query: string;
  options: Partial<ComputationOptions>;
}

interface WorkerResponse {
  requestId: string;
  result?: ComputationResult;
  error?: string;
}

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const { requestId, query, options } = event.data;
  try {
    const result = computeQuery(query, options);
    const payload: WorkerResponse = { requestId, result };
    self.postMessage(payload);
  } catch (err) {
    const payload: WorkerResponse = {
      requestId,
      error: err instanceof Error ? err.message : 'Worker computation failed.',
    };
    self.postMessage(payload);
  }
};
