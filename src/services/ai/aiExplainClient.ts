import type { ComputationResult } from '../../types/computation';

export interface AiExplanationResponse {
  available: boolean;
  explanation?: string;
  model?: string;
  reason?: string;
}

export async function requestAiExplanation(
  result: ComputationResult,
  signal?: AbortSignal
): Promise<AiExplanationResponse> {
  const res = await fetch('/api/ai/explain', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      query: result.query,
      domain: result.domain,
      operation: result.operation,
      exactResult: result.exactResult,
      approximateResult: result.approximateResult,
      units: result.units,
      formula: result.formula,
      steps: result.steps?.slice(0, 8),
      assumptions: result.assumptions,
    }),
  });

  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string; reason?: string };
    return {
      available: false,
      reason: data.error ?? data.reason ?? 'AI explanation endpoint unavailable.',
    };
  }

  return (await res.json()) as AiExplanationResponse;
}
