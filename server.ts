import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = Number(process.env.PORT) || 3000;

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

const analysisSchema = {
  type: 'object',
  properties: {
    projectName: {
      type: 'string',
      description: 'Short, descriptive project title inferred from the client message.',
    },
    detectedType: {
      type: 'string',
      enum: [
        'Website Development',
        'Mobile Application',
        'E-commerce Platform',
        'Appointment Booking',
        'Custom Dashboard',
      ],
    },
    senderName: {
      type: 'string',
      description: 'Client sender name if present, otherwise "Client Stakeholder".',
    },
    requirements: {
      type: 'array',
      description: '8 to 12 extracted requirement items classified strictly from evidence.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          classification: {
            type: 'string',
            enum: ['confirmed', 'unclear', 'missing', 'excluded'],
          },
          category: {
            type: 'string',
            enum: [
              'Deliverables',
              'Features',
              'Design',
              'Deadline',
              'Content',
              'Responsibilities',
              'Constraints',
              'Acceptance Criteria',
            ],
          },
          quote: {
            type: 'string',
            description:
              'Exact verbatim quote copied from the client request for confirmed/unclear/excluded items. Empty string for missing items.',
          },
          evidenceContext: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['title', 'classification', 'category', 'quote', 'evidenceContext', 'explanation'],
      },
    },
    clarifications: {
      type: 'array',
      description: '5 to 8 concrete clarification questions targeting unclear and missing items.',
      items: {
        type: 'object',
        properties: {
          priority: { type: 'string', enum: ['high', 'medium', 'low'] },
          question: { type: 'string' },
          relatedReq: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['priority', 'question', 'relatedReq', 'reason'],
      },
    },
    scenarios: {
      type: 'array',
      description: '3 IntentTwin blind-review scenarios surfacing potential client vs developer expectation gaps.',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          quote: { type: 'string' },
          question: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                label: { type: 'string' },
                previewTitle: { type: 'string' },
                previewBadge: { type: 'string' },
                previewDesc: { type: 'string' },
              },
              required: ['id', 'label', 'previewTitle', 'previewBadge', 'previewDesc'],
            },
          },
          scopeImplications: { type: 'string' },
        },
        required: ['category', 'quote', 'question', 'options', 'scopeImplications'],
      },
    },
    briefSections: {
      type: 'array',
      description: 'Structured project brief sections with honest provenance.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          provenance: { type: 'string', enum: ['confirmed', 'tbc', 'user'] },
          evidence: { type: 'string' },
          body: { type: 'string' },
        },
        required: ['title', 'provenance', 'evidence', 'body'],
      },
    },
  },
  required: [
    'projectName',
    'detectedType',
    'senderName',
    'requirements',
    'clarifications',
    'scenarios',
    'briefSections',
  ],
};

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

app.post('/api/analyze', async (req: Request, res: Response) => {
  const { message, title, projectType } = req.body ?? {};

  if (typeof message !== 'string' || message.trim().length < 15) {
    res.status(400).json({
      error: 'Please paste a client request with at least 15 characters before starting analysis.',
    });
    return;
  }

  if (message.length > 5000) {
    res.status(400).json({
      error: 'Client request exceeds the 5,000-character limit. Please trim and try again.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live AI requirement analysis.',
    });
    return;
  }

  try {
    const promptText = [
      title ? `Optional Project Title: ${title}` : 'Project Title: Auto-generate a concise title',
      projectType && projectType !== 'auto'
        ? `User-Selected Project Type: ${projectType}`
        : 'Project Type: Auto-detect from request',
      '',
      'Client Request Message:',
      message.trim(),
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are BriefReady – IntentTwin, an evidence-backed software requirement analyst. ' +
        'Never invent or assume scope that is not explicitly written in the client request. ' +
        'Strictly classify items into: "confirmed" (explicit, unambiguous fact with exact verbatim quote), ' +
        '"unclear" (vague/subjective phrase with exact verbatim quote), ' +
        '"missing" (critical unstated decision with empty quote ""), or ' +
        '"excluded" (explicitly out of scope with exact verbatim quote). ' +
        'Always copy quotes verbatim substring-for-substring from the client message so source highlighting works. ' +
        'Provide 3 IntentTwin alignment scenarios, each with exactly 3 options (the 3rd being "Other / Need to discuss"). ' +
        'Provide 10-14 concise brief sections marking unresolved items with provenance "tbc".',
      input: promptText,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: analysisSchema,
      },
      generation_config: {
        thinking_level: 'low',
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'The analysis service returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(raw);
    res.json({ result: parsed });
  } catch (err: unknown) {
    const messageErr = err instanceof Error ? err.message : 'Unexpected server error during analysis.';
    console.error('[/api/analyze] Gemini API error:', messageErr);
    if (messageErr.includes('API_KEY_INVALID') || messageErr.includes('PERMISSION_DENIED') || messageErr.includes('403')) {
      res.status(403).json({
        error: 'Gemini API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    if (messageErr.includes('RESOURCE_EXHAUSTED') || messageErr.includes('429')) {
      res.status(429).json({
        error: 'Gemini API quota exceeded. Please wait a moment and retry, or check your billing plan in Settings > Secrets.',
      });
      return;
    }
    res.status(502).json({
      error: `Unable to complete AI analysis: ${messageErr}`,
    });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BriefReady server running on http://localhost:${PORT}`);
  });
}

startServer();
