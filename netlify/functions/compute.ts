import { z } from 'zod';
import { computeQuery } from '../../src/engine/router/computeRouter.js';

const bodySchema = z.object({
  query: z.string().min(1).max(1000),
  options: z
    .object({
      angleUnit: z.enum(['rad', 'deg']).optional(),
      precision: z.number().int().min(2).max(16).optional(),
      measurementSystem: z.enum(['SI', 'Imperial']).optional(),
      locale: z.string().min(2).max(20).optional(),
    })
    .optional(),
});

export async function handler(event: { httpMethod: string; body: string | null }) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  try {
    const rawBody = event.body ? JSON.parse(event.body) : {};
    const parsed = bodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return {
        statusCode: 400,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Invalid computation request payload.' }),
      };
    }

    const result = computeQuery(parsed.data.query, parsed.data.options ?? {});
    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
    };
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Malformed JSON body.' }),
    };
  }
}
