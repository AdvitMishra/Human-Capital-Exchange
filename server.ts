import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { canonicalizeSkillName, mergeSkillAliases } from './src/lib/skillAliases.ts';

dotenv.config({ path: '.env.local' });
dotenv.config();

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseApiKey = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '';
if (!firebaseApiKey && fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    firebaseApiKey = parsed.apiKey || '';
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.');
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

async function verifyFirebaseBearer(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || !firebaseApiKey) {
    res.status(401).json({ error: 'Invalid authentication token or Firebase configuration.' });
    return;
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Firebase session expired or invalid. Please sign in again.' });
      return;
    }

    const payload = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      res.status(403).json({ error: 'Verified Google account required.' });
      return;
    }
    next();
  } catch (err) {
    console.error('Token verification failed:', err);
    res.status(502).json({ error: 'Unable to verify user session with Firebase Authentication.' });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.use((_req, res, next) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  /**
   * 1. Extract required skills & proficiency levels (1-5) from a project description.
   */
  app.post('/api/ai/extract-project-skills', verifyFirebaseBearer, async (req, res) => {
    try {
      const { title, description } = req.body as { title?: string; description?: string };
      if (typeof description !== 'string' || description.trim().length < 10) {
        res.status(400).json({ error: 'Please provide a project description of at least 10 characters.' });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Project Title: ${(title || '').trim() || 'Untitled Project'}\n\nProject Brief:\n${description.trim().slice(0, 4000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: [
            'You are a technical staffing analyst for Nimbus Retail.',
            'Extract the core required skills and target proficiency levels (1=Awareness, 2=Working, 3=Proficient, 4=Advanced, 5=Expert) from the project brief.',
            'Assign importance weight 1 (helpful), 2 (important), or 3 (critical).',
            'Normalize skill aliases cleanly (e.g., ReactJS/React.js -> React, Postgres -> PostgreSQL, Time-series/Forecasting -> Time-Series Forecasting, ETL/Airflow -> Data Engineering, Retail/Merchandising -> Retail Domain Knowledge).',
            'Never consider or output any demographic, age, gender, religion, caste, disability, or proxy attributes.',
            'Keep the list concise (4 to 8 distinct skills).',
          ].join(' '),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: { type: Type.STRING },
              requiredSkills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    canonicalName: { type: Type.STRING },
                    category: {
                      type: Type.STRING,
                      enum: ['Engineering', 'Data & ML', 'Domain', 'Product & Design'],
                    },
                    requiredLevel: { type: Type.INTEGER },
                    weight: { type: Type.INTEGER },
                    rationale: { type: Type.STRING },
                  },
                  required: ['name', 'canonicalName', 'category', 'requiredLevel', 'weight', 'rationale'],
                },
              },
            },
            required: ['suggestedTitle', 'requiredSkills'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        suggestedTitle: string;
        requiredSkills: Array<{
          name: string;
          canonicalName: string;
          category: 'Engineering' | 'Data & ML' | 'Domain' | 'Product & Design';
          requiredLevel: number;
          weight: number;
          rationale: string;
        }>;
      };

      const normalizedSkills = (parsed.requiredSkills || []).slice(0, 12).map((s, idx) => {
        const canonical = canonicalizeSkillName(s.canonicalName || s.name);
        return {
          id: `req_${idx + 1}_${canonical.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
          name: s.name.trim(),
          canonicalName: canonical,
          category: s.category || 'Engineering',
          requiredLevel: Math.max(1, Math.min(5, Math.round(s.requiredLevel || 3))),
          weight: Math.max(1, Math.min(3, Math.round(s.weight || 2))),
          rationale: (s.rationale || '').trim().slice(0, 240),
        };
      });

      res.json({
        suggestedTitle: parsed.suggestedTitle || title || 'Internal Staffing Project',
        requiredSkills: normalizedSkills,
      });
    } catch (err) {
      console.error('extract-project-skills failed:', err);
      const message = err instanceof Error ? err.message : 'Failed to extract project skills with Gemini.';
      res.status(502).json({ error: message });
    }
  });

  /**
   * 2. Extract employee skills with evidence quotes from project text and merge aliases.
   */
  app.post('/api/ai/extract-employee-skills', verifyFirebaseBearer, async (req, res) => {
    try {
      const { employees } = req.body as {
        employees?: Array<{
          id: string;
          jobTitle: string;
          department: string;
          projectSource: string;
          projectText: string;
          lastProjectMonthsAgo: number;
        }>;
      };

      if (!Array.isArray(employees) || employees.length === 0 || employees.length > 20) {
        res.status(400).json({ error: 'Provide between 1 and 20 employee records per extraction batch.' });
        return;
      }

      const ai = getAiClient();
      const inputPayload = employees.map((e) => ({
        id: e.id,
        jobTitle: e.jobTitle,
        department: e.department,
        projectSource: e.projectSource,
        lastProjectMonthsAgo: e.lastProjectMonthsAgo,
        projectText: String(e.projectText || '').slice(0, 2000),
      }));

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: JSON.stringify(inputPayload),
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: [
            'You are a structured skill-evidence extractor for Nimbus Retail.',
            'For each employee object in the JSON array, extract ONLY skills that are directly supported by their projectText.',
            'Include a short verbatim evidenceQuote copied from projectText, the sourceContext (projectSource), inferred level (1=Awareness, 2=Working, 3=Proficient, 4=Advanced, 5=Expert), and monthsAgo (using lastProjectMonthsAgo unless text mentions a different recency).',
            'Merge aliases into one canonicalName (for example: ReactJS, React.js, React -> React; Postgres, PostgreSQL -> PostgreSQL; Time series, ARIMA, Prophet, Demand forecasting -> Time-Series Forecasting; Airflow, dbt, Spark, ETL -> Data Engineering; Merchandising, Inventory planning, Retail ops -> Retail Domain Knowledge) and list all raw alias strings found in aliasesFound.',
            'Never infer skills not backed by projectText. Never reference or infer age, gender, religion, caste, disability, or proxies.',
          ].join(' '),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                skills: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      skillName: { type: Type.STRING },
                      canonicalName: { type: Type.STRING },
                      aliasesFound: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                      },
                      level: { type: Type.INTEGER },
                      evidenceQuote: { type: Type.STRING },
                      sourceContext: { type: Type.STRING },
                      monthsAgo: { type: Type.INTEGER },
                    },
                    required: ['skillName', 'canonicalName', 'aliasesFound', 'level', 'evidenceQuote', 'sourceContext', 'monthsAgo'],
                  },
                },
              },
              required: ['id', 'skills'],
            },
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response while extracting employee skills.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Array<{
        id: string;
        skills: Array<{
          skillName: string;
          canonicalName: string;
          aliasesFound: string[];
          level: number;
          evidenceQuote: string;
          sourceContext: string;
          monthsAgo: number;
        }>;
      }>;

      const sourceMap = new Map(inputPayload.map((e) => [e.id, e]));
      const results = parsed.map((entry) => {
        const src = sourceMap.get(entry.id);
        const sanitized = (entry.skills || []).map((s) => ({
          skillName: String(s.skillName || '').trim().slice(0, 80),
          canonicalName: canonicalizeSkillName(s.canonicalName || s.skillName),
          aliasesFound: (s.aliasesFound || [s.skillName]).map((a) => String(a).trim()).filter(Boolean).slice(0, 8),
          level: Math.max(1, Math.min(5, Math.round(s.level || 2))),
          evidenceQuote: String(s.evidenceQuote || '').trim().slice(0, 320),
          sourceContext: String(s.sourceContext || src?.projectSource || 'Internal Project Log').trim().slice(0, 160),
          monthsAgo: Math.max(0, Math.min(60, Math.round(s.monthsAgo ?? src?.lastProjectMonthsAgo ?? 3))),
        }));

        return {
          id: entry.id,
          extractedSkills: mergeSkillAliases(sanitized),
        };
      });

      res.json({ results });
    } catch (err) {
      console.error('extract-employee-skills failed:', err);
      const message = err instanceof Error ? err.message : 'Failed to extract employee skills with Gemini.';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Human Capital Exchange server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
