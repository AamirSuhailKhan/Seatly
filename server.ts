import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const MODEL_ID = 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'EduYield Revenue Desk API' });
});

/**
 * 1. Tone & Conduct Checker for Parent Collection / Admissions Messages
 */
app.post('/api/ai/tone-check', async (req, res) => {
  try {
    const message = cleanString(req.body?.message, 1500);
    const desk = req.body?.desk === 'admissions' ? 'admissions' : 'fees';
    const instituteName = cleanString(req.body?.instituteName, 140) || 'the institute';

    if (!message) {
      res.status(400).json({ error: 'Please provide a message to evaluate.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Evaluate this ${desk} message drafted for parents/students of ${instituteName}:\n\n"${message}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You are the EduYield Compliance & Tone Officer for Indian schools and coaching institutes. Check parent/student messages against strict conduct rules: polite, patient, zero threats, zero shaming, zero debt-recovery intimidation, no withholding exam results/TC threats, respect financial hardship, and clear next step (such as instalment option or callback). Return JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verdict: {
              type: Type.STRING,
              description: 'One of: Approved, Needs Softening, Blocked',
            },
            flags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Specific tone or compliance issues detected, empty if Approved.',
            },
            explanation: {
              type: Type.STRING,
              description: 'Concise 1-2 sentence assessment.',
            },
            politeRewrite: {
              type: Type.STRING,
              description: 'Warm, respectful school-approved rewrite in English.',
            },
            hindiRewrite: {
              type: Type.STRING,
              description: 'Warm, respectful school-approved rewrite in natural Hindi (Devanagari).',
            },
          },
          required: ['verdict', 'flags', 'explanation', 'politeRewrite', 'hindiRewrite'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    console.error('AI tone-check error:', error);
    const message = error instanceof Error ? error.message : 'Unable to run tone check.';
    res.status(500).json({ error: message });
  }
});

/**
 * 2. Operator Reply Drafter (Human-in-the-loop WhatsApp response)
 */
app.post('/api/ai/draft-reply', async (req, res) => {
  try {
    const parentMessage = cleanString(req.body?.parentMessage, 1500);
    const desk = req.body?.desk === 'fees' ? 'fees' : 'admissions';
    const language = ['English', 'Hindi', 'Hinglish'].includes(req.body?.language)
      ? req.body.language
      : 'English';
    const context = cleanString(req.body?.context, 400);

    if (!parentMessage) {
      res.status(400).json({ error: 'Please enter the parent or student message.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Desk: ${desk}\nPreferred Language: ${language}\nContext: ${context || 'Standard institute outreach'}\nIncoming parent/student message: "${parentMessage}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You draft concise, respectful, human-approvable WhatsApp replies for Indian school/coaching operators. Follow the EduYield playbook: never pressure, acknowledge hardship with principal escalation if mentioned, offer concrete next steps (demo slot, brochure, instalment plan, or UPI link), and match the requested language (English, Hindi, or Hinglish). Return JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            replyDraft: {
              type: Type.STRING,
              description: 'Ready-to-review WhatsApp reply in requested language.',
            },
            detectedIntent: {
              type: Type.STRING,
              description: 'Short label like Fee Objection, Hardship Signal, Demo Interest, Promise to Pay.',
            },
            escalateToPrincipal: {
              type: Type.BOOLEAN,
              description: 'True if parent mentions financial hardship, medical emergency, or sensitive complaint.',
            },
            recommendedNextAction: {
              type: Type.STRING,
              description: 'Action for the operator after sending.',
            },
          },
          required: ['replyDraft', 'detectedIntent', 'escalateToPrincipal', 'recommendedNextAction'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    console.error('AI draft-reply error:', error);
    const message = error instanceof Error ? error.message : 'Unable to draft reply.';
    res.status(500).json({ error: message });
  }
});

/**
 * 3. Call Summary, Promise-to-Pay & Lead Temperature Extractor
 */
app.post('/api/ai/call-summary', async (req, res) => {
  try {
    const rawNotes = cleanString(req.body?.notes, 2000);
    const desk = req.body?.desk === 'fees' ? 'fees' : 'admissions';

    if (!rawNotes) {
      res.status(400).json({ error: 'Please provide call notes to summarize.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Desk: ${desk}\nRaw operator call notes:\n"${rawNotes}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'Extract a clean CRM call summary, structured next step, any Promise-to-Pay amount/date mentioned, lead temperature (Hot/Warm/Cold), and whether the account should be flagged as a Sensitive Hold case for principal-only follow-up. Return JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cleanSummary: { type: Type.STRING },
            nextStep: { type: Type.STRING },
            leadTemperature: { type: Type.STRING, description: 'Hot, Warm, or Cold' },
            hasPromiseToPay: { type: Type.BOOLEAN },
            promisedAmount: { type: Type.NUMBER, description: '0 if none mentioned' },
            promisedDate: { type: Type.STRING, description: 'YYYY-MM-DD or empty string if none' },
            flagPrincipalHold: { type: Type.BOOLEAN },
          },
          required: [
            'cleanSummary',
            'nextStep',
            'leadTemperature',
            'hasPromiseToPay',
            'promisedAmount',
            'promisedDate',
            'flagPrincipalHold',
          ],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    console.error('AI call-summary error:', error);
    const message = error instanceof Error ? error.message : 'Unable to summarize call notes.';
    res.status(500).json({ error: message });
  }
});

/**
 * 4. Weekly Executive Insight Narrative for Founder / Principal
 */
app.post('/api/ai/weekly-digest', async (req, res) => {
  try {
    const instituteName = cleanString(req.body?.instituteName, 140) || 'Institute';
    const metricsSummary = cleanString(req.body?.metricsSummary, 2000);

    if (!metricsSummary) {
      res.status(400).json({ error: 'Metrics summary is required.' });
      return;
    }

    const ai = getAiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Institute: ${instituteName}\nCurrent Metrics:\n${metricsSummary}`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'Write a sharp, grounded executive weekly review brief for an Indian school principal or coaching institute founder. No fluff or generic praise. Give a 3-sentence summary of cash-in health (admissions leakage + fee working capital) and 3 concrete operational actions for next week. Return JSON.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            whatsappDigest: { type: Type.STRING, description: 'Crisp 3-line WhatsApp summary ready to forward.' },
            recommendedActions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: ['executiveSummary', 'whatsappDigest', 'recommendedActions'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (error) {
    console.error('AI weekly-digest error:', error);
    const message = error instanceof Error ? error.message : 'Unable to generate executive brief.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduYield server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EduYield server:', err);
  process.exit(1);
});
