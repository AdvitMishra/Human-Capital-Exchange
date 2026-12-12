import { ThinkingLevel, Type } from '@google/genai';
import { canonicalizeSkillName } from '../../src/lib/skillAliases';
import { getAiClient, MODEL_NAME, verifyFirebaseBearerRequest } from '../_utils';

export async function POST(request: Request) {
  const authFailure = await verifyFirebaseBearerRequest(request);
  if (authFailure) return authFailure;

  try {
    const { title, description } = (await request.json()) as {
      title?: string;
      description?: string;
    };
    if (typeof description !== 'string' || description.trim().length < 10) {
      return Response.json(
        { error: 'Please provide a project description of at least 10 characters.' },
        { status: 400 }
      );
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
      return Response.json(
        { error: 'Gemini returned an empty response. Please try again.' },
        { status: 502 }
      );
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

    return Response.json({
      suggestedTitle: parsed.suggestedTitle || title || 'Internal Staffing Project',
      requiredSkills: normalizedSkills,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to extract project skills with Gemini.';
    return Response.json({ error: message }, { status: 502 });
  }
}
