import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_OCR_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
]);
const MAX_IMAGE_BASE64_LENGTH = 8 * 1024 * 1024; // ~6 MB binary
const MAX_AUDIO_BASE64_LENGTH = 7 * 1024 * 1024; // ~5 MB binary
const MAX_EXTRACTED_FRIENDS = 150;
const DEFAULT_ADMIN_EMAILS = ['sagardesaiappdeveloper@gmail.com'];

function getAdminEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set(configured.length > 0 ? configured : DEFAULT_ADMIN_EMAILS);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Audio transcription requires v1beta endpoint
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ExtractedFriendRaw {
  name?: unknown;
  phone?: unknown;
  village?: unknown;
  currentLocation?: unknown;
  school?: unknown;
}

function cleanStr(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanPhone(value: unknown): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  const digits = String(value).replace(/\D/g, '');
  if (digits.length < 7) return '';
  return digits.slice(0, 15);
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  // Verify Google OAuth access token directly with Google userinfo and check Admin allowlist
  app.post('/api/auth/verify-role', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        return res.status(401).json({ error: 'Missing Google access token.' });
      }

      const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!infoRes.ok) {
        return res.status(401).json({ error: 'Invalid or expired Google session.' });
      }

      const profile = (await infoRes.json()) as {
        email?: unknown;
        email_verified?: unknown;
      };
      const email = typeof profile.email === 'string' ? profile.email.trim().toLowerCase() : '';
      const emailVerified = profile.email_verified === true;
      const isAdmin = Boolean(email && emailVerified && getAdminEmails().has(email));

      return res.json({ email, isAdmin, role: isAdmin ? 'admin' : 'member' });
    } catch (err) {
      console.error('[verify-role]', err instanceof Error ? err.message : String(err));
      return res.status(502).json({ error: 'Could not verify account role with Google.' });
    }
  });

  app.post('/api/extract-friends', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: 'API key is not configured. Please check Settings > Secrets.',
        });
      }

      const body = req.body as { imageBase64?: unknown; mimeType?: unknown };
      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
      const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';

      const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      if (!ALLOWED_OCR_MIMES.has(normalizedMime)) {
        return res.status(400).json({
          error: 'Unsupported image format. Please upload a JPG, PNG, or WebP image.',
        });
      }

      if (!rawBase64 || rawBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        return res.status(400).json({
          error: 'Image is missing or too large. Please upload a clearer, smaller image.',
        });
      }

      const cleanBase64 = rawBase64.includes(',')
        ? rawBase64.slice(rawBase64.indexOf(',') + 1)
        : rawBase64;

      if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
        return res.status(400).json({ error: 'Invalid image data.' });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You extract alumni/friends contact directories from images (printed tables, handwritten lists, WhatsApp screenshots, or Excel photos) in Marathi, Hindi, or English. Preserve original script/names accurately. Return only valid entries present in the image. Never invent data.',
        input: [
          {
            type: 'image',
            mime_type: normalizedMime,
            data: cleanBase64.replace(/\s+/g, ''),
          },
          {
            type: 'text',
            text: 'Extract every friend/contact row visible in this image into JSON with fields: name, phone (digits only), village (hometown / गाव), currentLocation (सध्याचे ठिकाण / city), and school (शाळा / batch, empty string if absent). Keep missing fields as empty strings.',
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                phone: { type: 'string' },
                village: { type: 'string' },
                currentLocation: { type: 'string' },
                school: { type: 'string' },
              },
              required: ['name', 'phone', 'village', 'currentLocation', 'school'],
            },
          },
        },
      });

      const jsonText = interaction.output_text?.trim() || '[]';
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return res.status(502).json({
          error: 'Could not read contact rows clearly from this image. Try a sharper photo.',
        });
      }

      if (!Array.isArray(parsed)) {
        return res.status(502).json({ error: 'Unexpected response format from OCR service.' });
      }

      const friends = parsed
        .slice(0, MAX_EXTRACTED_FRIENDS)
        .map((row: ExtractedFriendRaw) => ({
          name: cleanStr(row?.name, 100),
          phone: cleanPhone(row?.phone),
          village: cleanStr(row?.village, 80),
          currentLocation: cleanStr(row?.currentLocation, 100),
          school: cleanStr(row?.school, 100),
        }))
        .filter((item) => item.name.length > 0 || item.phone.length > 0);

      return res.json({ friends });
    } catch (err: unknown) {
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const msg =
        status === 400 || status === 403
          ? 'Please verify your API key in Settings > Secrets.'
          : status === 429
            ? 'Too many requests right now. Please wait a moment and try again.'
            : 'Failed to read contacts from the image. Please try again.';
      console.error('[extract-friends]', err instanceof Error ? err.message : String(err));
      return res.status(status >= 400 && status < 600 ? status : 500).json({ error: msg });
    }
  });

  app.post('/api/transcribe', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: 'API key is not configured. Please check Settings > Secrets.',
        });
      }

      const body = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        language?: unknown;
        digitsOnly?: unknown;
      };
      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
      const baseMime = rawMime.split(';')[0].trim();
      const rawBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const lang = body?.language === 'hi' ? 'hi' : body?.language === 'en' ? 'en' : 'mr';
      const digitsOnly = Boolean(body?.digitsOnly);

      if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
        return res.status(400).json({
          error: 'Unsupported audio format.',
        });
      }

      if (!rawBase64 || rawBase64.length > MAX_AUDIO_BASE64_LENGTH) {
        return res.status(400).json({
          error: 'Audio clip is missing or too long. Please record a shorter clip.',
        });
      }

      const cleanBase64 = rawBase64.includes(',')
        ? rawBase64.slice(rawBase64.indexOf(',') + 1)
        : rawBase64;

      if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
        return res.status(400).json({ error: 'Invalid audio data.' });
      }

      const normalizedMime = baseMime === 'audio/m4a' ? 'audio/mp4' : baseMime;
      const langName =
        lang === 'mr' ? 'Marathi (Devanagari script)' : lang === 'hi' ? 'Hindi (Devanagari script)' : 'English';
      const prompt = digitsOnly
        ? `Transcribe only the spoken phone number or year digits from this ${langName} audio as plain ASCII digits (0-9). Return only digits with no extra words.`
        : `Transcribe this spoken audio accurately in ${langName}. Return only the spoken text with no explanations, quotes, or extra labels.`;

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        store: false,
        input: [
          {
            type: 'audio',
            data: cleanBase64.replace(/\s+/g, ''),
            mime_type: normalizedMime,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
      });

      const rawText = (interaction.output_text ?? '').trim();
      const text = digitsOnly
        ? rawText.replace(/\D/g, '')
        : cleanStr(rawText.replace(/^["'“”]+|["'“”]+$/g, ''), 500);

      return res.json({ text });
    } catch (err: unknown) {
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const msg =
        status === 400 || status === 403
          ? 'Please verify your API key in Settings > Secrets.'
          : status === 429
            ? 'Too many requests right now. Please wait a moment and try again.'
            : 'Could not transcribe voice recording. Please try again.';
      console.error('[transcribe]', err instanceof Error ? err.message : String(err));
      return res.status(status >= 400 && status < 600 ? status : 500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Magic Moment server running on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
