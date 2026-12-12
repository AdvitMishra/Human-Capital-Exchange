import { ThinkingLevel, Type } from '@google/genai';
import { canonicalizeSkillName, mergeSkillAliases } from '../../src/lib/skillAliases';
import { getAiClient, MODEL_NAME, verifyFirebaseBearerRequest } from '../_utils';

export async function POST(request: Request) {
  const authFailure = await verifyFirebaseBearerRequest(request);
  if (authFailure) return authFailure;

  try {
    const { employees } = (await request.json()) as {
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
      return Response.json(
        { error: 'Provide between 1 and 20 employee records per extraction batch.' },
        { status: 400 }
      );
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
                  required: [
                    'skillName',
                    'canonicalName',
                    'aliasesFound',
                    'level',
                    'evidenceQuote',
                    'sourceContext',
                    'monthsAgo',
                  ],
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
      return Response.json(
        { error: 'Gemini returned an empty response while extracting employee skills.' },
        { status: 502 }
      );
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
        aliasesFound: (s.aliasesFound || [s.skillName])
          .map((a) => String(a).trim())
          .filter(Boolean)
          .slice(0, 8),
        level: Math.max(1, Math.min(5, Math.round(s.level || 2))),
        evidenceQuote: String(s.evidenceQuote || '').trim().slice(0, 320),
        sourceContext: String(s.sourceContext || src?.projectSource || 'Internal Project Log')
          .trim()
          .slice(0, 160),
        monthsAgo: Math.max(0, Math.min(60, Math.round(s.monthsAgo ?? src?.lastProjectMonthsAgo ?? 3))),
      }));

      return {
        id: entry.id,
        extractedSkills: mergeSkillAliases(sanitized),
      };
    });

    return Response.json({ results });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Failed to extract employee skills with Gemini.';
    return Response.json({ error: message }, { status: 502 });
  }
}
