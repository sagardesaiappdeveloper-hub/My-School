import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  broadcastPush,
  checkAndSendDailyReminders,
  getPublicVapidKey,
  getSubscriptionOwner,
  getSubscriptionStats,
  getTodaysBirthdayNames,
  removeSubscription,
  sendPushToEndpoint,
  startPushScheduler,
  syncBirthdaySnapshots,
  upsertSubscription,
  type BirthdaySnapshot,
  type EventSnapshot,
} from './pushService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_OCR_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_INVITEE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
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
const MAX_DOC_BASE64_LENGTH = 14 * 1024 * 1024; // ~10 MB binary
const MAX_AUDIO_BASE64_LENGTH = 7 * 1024 * 1024; // ~5 MB binary
const MAX_EXTRACTED_FRIENDS = 150;
const MAX_EXTRACTED_INVITEES = 300;
const DEFAULT_ADMIN_EMAILS = ['sagardesaiappdeveloper@gmail.com'];

function getAdminEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().replace(/^["']+|["']+$/g, '').toLowerCase())
    .filter((e) => e.includes('@'));
  return new Set([...DEFAULT_ADMIN_EMAILS, ...configured]);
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

let cachedFirebaseApiKey: string | null = null;
function getFirebaseApiKey(): string {
  if (cachedFirebaseApiKey !== null) return cachedFirebaseApiKey;
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    cachedFirebaseApiKey = typeof cfg.apiKey === 'string' ? cfg.apiKey : '';
  } catch {
    cachedFirebaseApiKey = '';
  }
  return cachedFirebaseApiKey;
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  isAdmin: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser | null> {
  const cleanToken = (idToken || '').trim();
  if (!cleanToken) return null;
  const apiKey = getFirebaseApiKey();
  if (!apiKey) return null;
  try {
    const idRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: cleanToken }),
      }
    );
    if (!idRes.ok) return null;
    const idData = (await idRes.json()) as {
      users?: Array<{
        localId?: unknown;
        email?: unknown;
        emailVerified?: unknown;
        displayName?: unknown;
      }>;
    };
    const fbUser = idData.users?.[0];
    const uid = typeof fbUser?.localId === 'string' ? fbUser.localId.trim() : '';
    const email = typeof fbUser?.email === 'string' ? fbUser.email.trim().toLowerCase() : '';
    const emailVerified = fbUser?.emailVerified === true;
    const displayName = typeof fbUser?.displayName === 'string' ? cleanStr(fbUser.displayName, 100) : '';
    if (!uid) return null;
    const isAdmin = Boolean(email && emailVerified && getAdminEmails().has(email));
    return { uid, email, emailVerified, displayName, isAdmin };
  } catch {
    return null;
  }
}

function readBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization || '';
  return authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
}

function isValidPushEndpoint(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || raw.length > 2048) return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'fcm.googleapis.com' ||
      host === 'android.googleapis.com' ||
      host === 'web.push.apple.com' ||
      host.endsWith('.push.apple.com') ||
      host.endsWith('.push.services.mozilla.com') ||
      host.endsWith('.notify.windows.com')
    );
  } catch {
    return false;
  }
}

function safeSecretEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // Verify Google OAuth access token (and optional Firebase ID token fallback) and check Admin allowlist
  app.post('/api/auth/verify-role', async (req, res) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const firebaseIdToken =
        typeof (req.body as { firebaseIdToken?: unknown })?.firebaseIdToken === 'string'
          ? (req.body as { firebaseIdToken: string }).firebaseIdToken.trim()
          : '';

      if (!token && !firebaseIdToken) {
        return res.status(401).json({ error: 'Missing Google access token.' });
      }

      let email = '';
      let emailVerified = false;

      if (token) {
        const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (infoRes.ok) {
          const profile = (await infoRes.json()) as {
            email?: unknown;
            email_verified?: unknown;
          };
          if (typeof profile.email === 'string' && profile.email.trim()) {
            email = profile.email.trim().toLowerCase();
            emailVerified = profile.email_verified === true;
          }
        }
      }

      // Fallback: verify Firebase Auth ID token via Identity Toolkit if Drive OAuth token lacked email/email_verified
      if ((!email || !emailVerified) && firebaseIdToken) {
        try {
          const fs = await import('fs');
          const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
          const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
          if (cfg.apiKey) {
            const idRes = await fetch(
              `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ idToken: firebaseIdToken }),
              }
            );
            if (idRes.ok) {
              const idData = (await idRes.json()) as {
                users?: Array<{ email?: unknown; emailVerified?: unknown }>;
              };
              const fbUser = idData.users?.[0];
              if (typeof fbUser?.email === 'string' && fbUser.email.trim()) {
                email = fbUser.email.trim().toLowerCase();
                emailVerified = fbUser.emailVerified === true;
              }
            }
          }
        } catch (fbErr) {
          console.error('[verify-role:firebase]', fbErr instanceof Error ? fbErr.message : String(fbErr));
        }
      }

      if (!email) {
        return res.status(422).json({
          error: 'Could not read verified email address from this Google session.',
        });
      }

      const isAdmin = Boolean(email && emailVerified && getAdminEmails().has(email));
      return res.json({ email, emailVerified, isAdmin, role: isAdmin ? 'admin' : 'member' });
    } catch (err) {
      console.error('[verify-role]', err instanceof Error ? err.message : String(err));
      return res.status(502).json({ error: 'Could not verify account role with Google.' });
    }
  });

  app.post('/api/extract-friends', async (req, res) => {
    try {
      const caller = await verifyFirebaseIdToken(readBearerToken(req));
      if (!caller) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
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
      const caller = await verifyFirebaseIdToken(readBearerToken(req));
      if (!caller) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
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
        : lang === 'mr'
          ? 'Transcribe this spoken Marathi audio accurately into clean Devanagari Marathi script. Use proper Marathi spelling, grammar, natural punctuation (commas, periods/पूर्णविराम, question marks), and clear sentence structure. Return only the transcribed Marathi text with no explanations, quotes, or extra labels.'
          : `Transcribe this spoken audio accurately in ${langName} with proper spelling and punctuation. Return only the spoken text with no explanations, quotes, or extra labels.`;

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

  // Phonetic Roman-to-Devanagari Marathi transliteration helper (Gemini polished)
  app.post('/api/transliterate', async (req, res) => {
    try {
      const caller = await verifyFirebaseIdToken(readBearerToken(req));
      if (!caller) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({ error: 'API key is not configured.' });
      }
      const body = req.body as { text?: unknown };
      const text = cleanStr(body?.text, 800);
      if (!text) return res.json({ text: '' });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You transliterate Romanized Marathi (typed in English letters like "Namaskar", "Sagar Desai", "Lagna samarambh") into accurate pure Devanagari Marathi script. Keep numbers, punctuation, phone digits, and existing Devanagari text untouched. Do NOT translate meaning; preserve Marathi words accurately. Output ONLY the converted Marathi text with no quotes or notes.',
        input: text,
        generation_config: { thinking_level: 'minimal' },
      });
      const result = cleanStr(interaction.output_text ?? text, 1000) || text;
      return res.json({ text: result });
    } catch (err) {
      console.error('[transliterate]', err instanceof Error ? err.message : String(err));
      return res.status(500).json({ error: 'Transliteration failed.' });
    }
  });

  // Extract guest/invitee rows from PDF documents or photos (OCR) in Marathi/Hindi/English
  app.post('/api/extract-invitees', async (req, res) => {
    try {
      const caller = await verifyFirebaseIdToken(readBearerToken(req));
      if (!caller) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({
          error: 'API key is not configured. Please check Settings > Secrets.',
        });
      }

      const body = req.body as { fileBase64?: unknown; mimeType?: unknown };
      const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : '';
      const rawBase64 = typeof body?.fileBase64 === 'string' ? body.fileBase64.trim() : '';

      const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
      if (!ALLOWED_INVITEE_MIMES.has(normalizedMime)) {
        return res.status(400).json({
          error: 'Unsupported format. Please upload a PDF, JPG, PNG, or WebP file.',
        });
      }

      if (!rawBase64 || rawBase64.length > MAX_DOC_BASE64_LENGTH) {
        return res.status(400).json({
          error: 'File is missing or too large (max 10 MB).',
        });
      }

      const cleanBase64 = rawBase64.includes(',')
        ? rawBase64.slice(rawBase64.indexOf(',') + 1)
        : rawBase64;

      if (!/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
        return res.status(400).json({ error: 'Invalid file data.' });
      }

      const isPdf = normalizedMime === 'application/pdf';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You extract event guest/invitee lists (निमंत्रितांची यादी) from PDFs, scanned documents, printed tables, handwritten lists, or photos in Marathi, Hindi, or English. Preserve original Devanagari/English script accurately. Never invent data.',
        input: [
          isPdf
            ? {
                type: 'document',
                mime_type: 'application/pdf',
                data: cleanBase64.replace(/\s+/g, ''),
              }
            : {
                type: 'image',
                mime_type: normalizedMime,
                data: cleanBase64.replace(/\s+/g, ''),
              },
          {
            type: 'text',
            text: 'Extract every invitee/guest row into JSON with fields: name (निमंत्रित व्यक्तीचे नाव), phone (मोबाईल नंबर, digits only), village (गाव), address (पत्ता), and familyCount (कुटुंबातील सदस्यांची संख्या, integer default 1 if absent). Keep missing text fields as empty strings.',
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
                address: { type: 'string' },
                familyCount: { type: 'integer' },
              },
              required: ['name', 'phone', 'village', 'address', 'familyCount'],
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
          error: 'Could not read guest list clearly from this file. Please try a clearer scan or Excel/CSV.',
        });
      }

      if (!Array.isArray(parsed)) {
        return res.status(502).json({ error: 'Unexpected response format from OCR service.' });
      }

      const invitees = parsed
        .slice(0, MAX_EXTRACTED_INVITEES)
        .map((row: Record<string, unknown>) => {
          const countRaw = Number(row?.familyCount);
          const familyCount =
            Number.isFinite(countRaw) && countRaw >= 1 ? Math.min(100, Math.round(countRaw)) : 1;
          return {
            name: cleanStr(row?.name, 120),
            phone: cleanPhone(row?.phone),
            village: cleanStr(row?.village, 100),
            address: cleanStr(row?.address, 300),
            familyCount,
          };
        })
        .filter((item) => item.name.length > 0 || item.phone.length > 0);

      return res.json({ invitees });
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
            : 'Failed to read guest list from the file. Please try again.';
      console.error('[extract-invitees]', err instanceof Error ? err.message : String(err));
      return res.status(status >= 400 && status < 600 ? status : 500).json({ error: msg });
    }
  });

  // Detect clockwise rotation (0 | 90 | 180 | 270) needed to display a sideways photo upright
  app.post('/api/detect-orientation', async (req, res) => {
    try {
      const caller = await verifyFirebaseIdToken(readBearerToken(req));
      if (!caller) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(503).json({ error: 'API key is not configured.' });
      }

      const body = req.body as {
        imageBase64?: unknown;
        mimeType?: unknown;
        imageUrl?: unknown;
      };

      let imageBase64 = '';
      let mimeType = 'image/jpeg';

      if (typeof body?.imageBase64 === 'string' && body.imageBase64.trim()) {
        const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.toLowerCase().trim() : 'image/jpeg';
        const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
        if (!ALLOWED_OCR_MIMES.has(normalizedMime)) {
          return res.status(400).json({ error: 'Unsupported image format.' });
        }
        const rawB64 = body.imageBase64.trim();
        if (rawB64.length > MAX_IMAGE_BASE64_LENGTH) {
          return res.status(400).json({ error: 'Image too large.' });
        }
        imageBase64 = (rawB64.includes(',') ? rawB64.slice(rawB64.indexOf(',') + 1) : rawB64).replace(/\s+/g, '');
        if (!/^[A-Za-z0-9+/=]+$/.test(imageBase64)) {
          return res.status(400).json({ error: 'Invalid image data.' });
        }
        mimeType = normalizedMime;
      } else if (typeof body?.imageUrl === 'string' && body.imageUrl.trim()) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(body.imageUrl.trim());
        } catch {
          return res.status(400).json({ error: 'Invalid image URL.' });
        }
        const host = parsedUrl.hostname.toLowerCase();
        const isAllowedDriveHost =
          parsedUrl.protocol === 'https:' &&
          (host === 'drive.google.com' ||
            host === 'lh3.googleusercontent.com' ||
            host.endsWith('.googleusercontent.com'));
        if (!isAllowedDriveHost) {
          return res.status(400).json({ error: 'Only Google Drive image URLs are allowed.' });
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const imgRes = await fetch(parsedUrl.toString(), {
            signal: controller.signal,
            redirect: 'follow',
            headers: { 'User-Agent': 'MagicMoment/1.0' },
          });
          if (!imgRes.ok) {
            return res.status(502).json({ error: 'Could not fetch Drive image thumbnail.' });
          }
          const ct = (imgRes.headers.get('content-type') || 'image/jpeg').split(';')[0].trim().toLowerCase();
          if (!ct.startsWith('image/')) {
            return res.status(422).json({ error: 'Fetched resource is not an image.' });
          }
          const buf = Buffer.from(await imgRes.arrayBuffer());
          if (buf.length === 0 || buf.length > 4 * 1024 * 1024) {
            return res.status(422).json({ error: 'Image size out of range.' });
          }
          mimeType = ALLOWED_OCR_MIMES.has(ct === 'image/jpg' ? 'image/jpeg' : ct)
            ? (ct === 'image/jpg' ? 'image/jpeg' : ct)
            : 'image/jpeg';
          imageBase64 = buf.toString('base64');
        } finally {
          clearTimeout(timer);
        }
      } else {
        return res.status(400).json({ error: 'Missing image data or URL.' });
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction:
          'You determine the exact clockwise rotation angle needed to display a photograph upright. Look carefully at human faces, heads, shoulders, bodies, buildings, trees, horizon, sky, ground, and any readable text. Return JSON {"rotation": N} where N is strictly one of 0, 90, 180, 270: 0 = already upright; 90 = top of people/sky is pointing to the LEFT edge (needs 90 deg clockwise turn); 180 = upside down; 270 = top of people/sky is pointing to the RIGHT edge (needs 270 deg clockwise / 90 deg counter-clockwise turn). If uncertain, return 0.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: imageBase64,
          },
          {
            type: 'text',
            text: 'What clockwise rotation (0, 90, 180, or 270 degrees) makes this photo appear upright?',
          },
        ],
        generation_config: { thinking_level: 'minimal' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              rotation: { type: 'integer' },
            },
            required: ['rotation'],
          },
        },
      });

      const rawJson = (interaction.output_text || '{}').trim();
      let rotation = 0;
      try {
        const parsed = JSON.parse(rawJson) as { rotation?: unknown };
        const n = Number(parsed.rotation);
        if (n === 90 || n === 180 || n === 270) rotation = n;
      } catch {
        rotation = 0;
      }

      return res.json({ rotation });
    } catch (err) {
      console.error('[detect-orientation]', err instanceof Error ? err.message : String(err));
      return res.status(500).json({ error: 'Orientation check failed.' });
    }
  });

  // ===== Web Push Notifications (works even when app is closed) =====
  app.get('/api/push/public-key', (_req, res) => {
    return res.json({ publicKey: getPublicVapidKey() });
  });

  app.get('/api/push/status', async (req, res) => {
    const user = await verifyFirebaseIdToken(readBearerToken(req));
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const stats = getSubscriptionStats();
    const todayBirthdays = getTodaysBirthdayNames();
    return res.json({
      subscriberCount: user.isAdmin ? stats.subscriberCount : undefined,
      birthdayCount: stats.birthdayCount,
      todayBirthdayCount: todayBirthdays.length,
    });
  });

  app.post('/api/push/subscribe', async (req, res) => {
    const user = await verifyFirebaseIdToken(readBearerToken(req));
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const body = req.body as {
      subscription?: {
        endpoint?: unknown;
        keys?: { p256dh?: unknown; auth?: unknown };
      };
    };
    const endpoint = typeof body?.subscription?.endpoint === 'string' ? body.subscription.endpoint.trim() : '';
    const p256dh = typeof body?.subscription?.keys?.p256dh === 'string' ? body.subscription.keys.p256dh.trim() : '';
    const authKey = typeof body?.subscription?.keys?.auth === 'string' ? body.subscription.keys.auth.trim() : '';

    if (!isValidPushEndpoint(endpoint) || !p256dh || !authKey || p256dh.length > 512 || authKey.length > 256) {
      return res.status(400).json({ error: 'Invalid push subscription.' });
    }

    const count = upsertSubscription({
      endpoint,
      keys: { p256dh, auth: authKey },
      uid: user.uid,
      displayName: user.displayName || user.email || 'Member',
      updatedAt: Date.now(),
    });
    return res.json({ ok: true, subscriberCount: user.isAdmin ? count : undefined });
  });

  app.post('/api/push/unsubscribe', async (req, res) => {
    const user = await verifyFirebaseIdToken(readBearerToken(req));
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const body = req.body as { endpoint?: unknown };
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Invalid endpoint.' });
    }
    const ownerUid = getSubscriptionOwner(endpoint);
    if (ownerUid && ownerUid !== user.uid && !user.isAdmin) {
      return res.status(403).json({ error: 'Not allowed to remove another member subscription.' });
    }
    removeSubscription(endpoint);
    return res.json({ ok: true });
  });

  app.post('/api/push/sync-birthdays', async (req, res) => {
    const user = await verifyFirebaseIdToken(readBearerToken(req));
    if (!user || !user.isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const body = req.body as {
      birthdays?: unknown;
      events?: unknown;
    };
    const birthdays = Array.isArray(body?.birthdays) ? (body.birthdays as BirthdaySnapshot[]) : [];
    const events = Array.isArray(body?.events) ? (body.events as EventSnapshot[]) : undefined;
    const summary = syncBirthdaySnapshots(birthdays, events);
    return res.json({ ok: true, ...summary });
  });

  app.post('/api/push/send-test', async (req, res) => {
    const user = await verifyFirebaseIdToken(readBearerToken(req));
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const body = req.body as { endpoint?: unknown };
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    if (!isValidPushEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Invalid push endpoint.' });
    }
    const ownerUid = getSubscriptionOwner(endpoint);
    if (!ownerUid || (ownerUid !== user.uid && !user.isAdmin)) {
      return res.status(403).json({ error: 'Subscription does not belong to this account.' });
    }
    const result = await sendPushToEndpoint(endpoint, {
      title: 'Magic Moment 🎂 टेस्ट नोटिफिकेशन',
      body: 'अभिनंदन! आता अ‍ॅप बंद असतानाही मित्रांचे वाढदिवस आणि कार्यक्रमांच्या सूचना तुम्हाला वेळेवर मिळतील.',
      url: '/#friends',
      tag: 'magic-moment-test',
    });
    if (!result.ok) {
      return res.status(404).json({ error: result.error || 'Subscription not active.' });
    }
    return res.json({ ok: true });
  });

  app.post('/api/push/send-birthday-now', async (req, res) => {
    const user = await verifyFirebaseIdToken(readBearerToken(req));
    if (!user || !user.isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const body = req.body as { friendName?: unknown };
    const friendName = cleanStr(body?.friendName, 100);

    if (friendName) {
      const result = await broadcastPush({
        title: `🎂 आज ${friendName} यांचा वाढदिवस आहे!`,
        body: `${friendName} यांना Magic Moment तर्फे वाढदिवसाच्या मनःपूर्वक शुभेच्छा द्या!`,
        url: '/#friends',
        tag: `bday-manual-${Date.now()}`,
      });
      return res.json({ ok: true, ...result });
    }

    const todays = getTodaysBirthdayNames();
    if (todays.length === 0) {
      return res.status(400).json({ error: 'आज कोणत्याही मित्राचा वाढदिवस नाही.' });
    }
    const names = todays.map((b) => b.name).join(', ');
    const title =
      todays.length === 1
        ? `🎂 आज ${todays[0].name} यांचा वाढदिवस आहे!`
        : `🎂 आज ${todays.length} मित्रांचा वाढदिवस आहे!`;
    const result = await broadcastPush({
      title,
      body: `${names} यांना Magic Moment तर्फे वाढदिवसाच्या मनःपूर्वक शुभेच्छा द्या!`,
      url: '/#friends',
      tag: `bday-manual-${Date.now()}`,
    });
    return res.json({ ok: true, ...result });
  });

  app.post('/api/push/trigger-daily', async (req, res) => {
    const configuredSecret = (process.env.CRON_SECRET || '').trim();
    const suppliedSecret = String(req.headers['x-cron-secret'] || '').trim();
    const secretOk = safeSecretEqual(configuredSecret, suppliedSecret);
    if (!secretOk) {
      const user = await verifyFirebaseIdToken(readBearerToken(req));
      if (!user || !user.isAdmin) {
        return res.status(403).json({ error: 'Forbidden.' });
      }
    }
    const result = await checkAndSendDailyReminders();
    return res.json(result);
  });

  // Always serve service worker with no-cache so push handler updates apply immediately
  app.get('/sw.js', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Service-Worker-Allowed', '/');
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    const swPath =
      process.env.NODE_ENV === 'production'
        ? path.resolve(__dirname, 'dist', 'sw.js')
        : path.resolve(__dirname, 'public', 'sw.js');
    res.sendFile(swPath);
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
    startPushScheduler();
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
