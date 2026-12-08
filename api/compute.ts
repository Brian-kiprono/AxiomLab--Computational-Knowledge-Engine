import { z } from 'zod';
import { computeQuery } from '../src/engine/router/computeRouter.js';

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

interface VercelRequest {
  method?: string;
  body?: unknown;
}

interface VercelResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method Not Allowed' });
    return;
  }

  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid computation request payload.' });
    return;
  }

  const result = computeQuery(parsed.data.query, parsed.data.options ?? {});
  res.status(200).json(result);
}
