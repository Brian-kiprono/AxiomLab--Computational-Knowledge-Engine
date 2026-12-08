import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { computeQuery } from './src/engine/router/computeRouter.ts';
import { parseDatasetContent } from './src/engine/datasets/datasetParser.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Simple in-memory sliding-window rate limiter per IP
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 120;

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const bucket = rateBuckets.get(ip);

  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }

  if (bucket.count >= RATE_LIMIT_MAX) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait before submitting more requests.' });
    return;
  }
  bucket.count++;
  next();
}

function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob:",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
    ].join('; ')
  );
  next();
}

const computeBodySchema = z.object({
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

const datasetValidateSchema = z.object({
  name: z.string().min(1).max(200),
  content: z.string().min(1).max(5 * 1024 * 1024),
});

const aiExplainSchema = z.object({
  query: z.string().min(1).max(1000),
  domain: z.string().min(1).max(50),
  operation: z.string().min(1).max(120),
  exactResult: z.string().max(1000).optional(),
  approximateResult: z.string().max(1000).optional(),
  units: z.string().max(60).optional(),
  formula: z.string().max(400).optional(),
  steps: z
    .array(
      z.object({
        title: z.string().max(200),
        expression: z.string().max(400).optional(),
      })
    )
    .max(10)
    .optional(),
  assumptions: z.array(z.string().max(300)).max(8).optional(),
});

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(securityHeadersMiddleware);
  app.use('/api', rateLimitMiddleware);
  app.use('/api/datasets', express.json({ limit: '5mb' }));
  app.use('/api', express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
    res.json({
      status: 'ok',
      engine: 'deterministic-local',
      aiAssistantConfigured: aiConfigured,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/compute', (req: Request, res: Response) => {
    const parsed = computeBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid computation request payload.', details: parsed.error.flatten() });
      return;
    }

    try {
      const result = computeQuery(parsed.data.query, parsed.data.options ?? {});
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Computation failed unexpectedly.' });
    }
  });

  app.post('/api/datasets/validate', (req: Request, res: Response) => {
    const parsed = datasetValidateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid dataset payload or file exceeds 5 MB limit.' });
      return;
    }

    try {
      const bytes = Buffer.byteLength(parsed.data.content, 'utf8');
      const dataset = parseDatasetContent(parsed.data.name, parsed.data.content, bytes, false);
      res.json({ valid: true, dataset });
    } catch (err) {
      res.status(400).json({
        valid: false,
        error: err instanceof Error ? err.message : 'Malformed dataset.',
      });
    }
  });

  app.post('/api/ai/explain', async (req: Request, res: Response) => {
    const parsed = aiExplainSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ available: false, error: 'Invalid explanation request payload.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        available: false,
        reason: 'Optional AI assistant is not configured (GEMINI_API_KEY is unset). Deterministic computation remains fully active.',
      });
      return;
    }

    try {
      const payload = parsed.data;
      const prompt = [
        `User query: ${payload.query}`,
        `Domain: ${payload.domain}`,
        `Operation: ${payload.operation}`,
        payload.exactResult ? `Verified exact result: ${payload.exactResult}` : '',
        payload.approximateResult ? `Verified approximate result: ${payload.approximateResult}` : '',
        payload.units ? `Units: ${payload.units}` : '',
        payload.formula ? `Formula: ${payload.formula}` : '',
        payload.steps && payload.steps.length > 0
          ? `Steps:\n${payload.steps.map((s, i) => `${i + 1}. ${s.title}${s.expression ? `: ${s.expression}` : ''}`).join('\n')}`
          : '',
        payload.assumptions && payload.assumptions.length > 0
          ? `Assumptions: ${payload.assumptions.join('; ')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a concise scientific & mathematical tutor. Explain the ALREADY VERIFIED computational result provided in the prompt clearly in 3-5 sentences: what the result means, why the formula works, and any physical/domain intuition. NEVER alter, contradict, or recompute the numerical answer, and NEVER invent external citations.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({
        available: true,
        model: 'gemini-4-hydrogen',
        explanation: response.text?.trim() || 'No additional explanation returned.',
      });
    } catch {
      res.status(502).json({
        available: false,
        reason: 'Unable to reach AI explanation provider at this moment.',
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

// Start server when run directly (tsx server.ts or node server.js)
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith('server.ts') || process.argv[1].endsWith('server.js'));

if (isDirectRun) {
  createApp().then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`AxiomLab server listening on http://localhost:${PORT}`);
    });
  });
}
