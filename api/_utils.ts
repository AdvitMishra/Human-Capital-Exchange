import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';

export const MODEL_NAME = 'gemini-4-hydrogen';

export function getFirebaseApiKey(): string {
  const fromEnv = process.env.FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || '';
  if (fromEnv) return fromEnv;

  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { apiKey?: string };
      return parsed.apiKey || '';
    } catch {
      return '';
    }
  }
  return '';
}

export function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({ apiKey });
}

export async function verifyFirebaseBearerRequest(request: Request): Promise<Response | null> {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return Response.json(
      { error: 'Authentication required. Please sign in.' },
      { status: 401 }
    );
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return Response.json({ error: 'Invalid authentication token.' }, { status: 401 });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const supaRes = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${token}`,
        },
      });
      if (supaRes.ok) {
        const supaUser = (await supaRes.json()) as { id?: string };
        if (supaUser?.id) {
          return null;
        }
      }
    } catch {
      // Fall through to Firebase check
    }
  }

  const firebaseApiKey = getFirebaseApiKey();
  if (!firebaseApiKey) {
    return Response.json(
      { error: 'Invalid authentication token or configuration.' },
      { status: 401 }
    );
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );

    if (!lookupRes.ok) {
      return Response.json(
        { error: 'Session expired or invalid. Please sign in again.' },
        { status: 401 }
      );
    }

    const payload = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      return Response.json({ error: 'Verified account required.' }, { status: 403 });
    }
    return null;
  } catch {
    return Response.json(
      { error: 'Unable to verify user session.' },
      { status: 502 }
    );
  }
}
