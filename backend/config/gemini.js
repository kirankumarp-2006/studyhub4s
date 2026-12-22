import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || '';

// Verified active models for Google Gemini API (overrideable via GEMINI_MODEL)
export const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
export const FALLBACK_MODELS = [PRIMARY_MODEL, 'gemini-3.6-flash', 'gemini-3.7-flash'].filter(
  (v, i, a) => Boolean(v) && a.indexOf(v) === i
);

let geminiInstance = null;

export const isGeminiConfigured = Boolean(
  apiKey && apiKey !== 'your_gemini_api_key_here'
);

if (isGeminiConfigured) {
  try {
    geminiInstance = new GoogleGenerativeAI(apiKey);
    console.log(`⚡ Gemini AI initialized (primary: ${PRIMARY_MODEL}, fallbacks: ${FALLBACK_MODELS.join(', ')}).`);
  } catch (err) {
    console.warn('⚠️ Could not initialize Gemini AI client:', err.message);
  }
} else {
  console.log('ℹ️ GEMINI_API_KEY not set in backend/.env — AI endpoints will return 503 when called.');
}

/**
 * Get a Gemini generative model configured with optional systemInstruction.
 */
export const getGeminiModel = (options = {}) => {
  if (!geminiInstance) return null;
  const { model = PRIMARY_MODEL, systemInstruction, generationConfig } = options;
  try {
    return geminiInstance.getGenerativeModel({
      model,
      ...(systemInstruction ? { systemInstruction } : {}),
      generationConfig: {
        temperature: 0.35,
        topP: 0.9,
        maxOutputTokens: 2048,
        ...(generationConfig || {})
      }
    });
  } catch (e) {
    console.warn('getGeminiModel error:', e.message);
    return null;
  }
};

function withTimeout(promise, ms = 25000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('AI request timed out. Please try again.');
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Normalize multi-turn history so it satisfies Gemini's strict contract:
 *  - First message MUST have role 'user'
 *  - Roles must strictly alternate user -> model -> user -> model
 *  - No empty text parts
 */
export function normalizeGeminiHistory(rawHistory = []) {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned = [];

  for (const h of rawHistory.slice(-16)) {
    const role = h?.role === 'user' ? 'user' : 'model';
    const text = String(h?.text || h?.content || '').trim();
    if (!text) continue;

    // Skip leading model messages (e.g. UI welcome message)
    if (cleaned.length === 0 && role !== 'user') continue;

    // Merge consecutive same-role messages
    const prev = cleaned[cleaned.length - 1];
    if (prev && prev.role === role) {
      prev.parts[0].text += `\n\n${text}`;
    } else {
      cleaned.push({ role, parts: [{ text }] });
    }
  }

  // History passed to startChat must end on a 'model' turn because sendMessage adds the next 'user' turn
  if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === 'user') {
    cleaned.pop();
  }
  return cleaned;
}

/**
 * Execute a Gemini prompt or chat turn with automatic model fallback,
 * timeout protection, and honest structured error codes (no fake replies).
 */
export async function generateWithFallback({
  prompt,
  systemInstruction,
  history = [],
  temperature = 0.35,
  maxOutputTokens = 2048,
  timeoutMs = 25000
}) {
  if (!geminiInstance) {
    const err = new Error('GEMINI_API_KEY is not configured on the backend server.');
    err.code = 'AI_NOT_CONFIGURED';
    err.status = 503;
    throw err;
  }

  const normalizedHistory = normalizeGeminiHistory(history);
  let lastError = null;

  for (const modelName of FALLBACK_MODELS) {
    try {
      const model = getGeminiModel({
        model: modelName,
        systemInstruction,
        generationConfig: { temperature, maxOutputTokens }
      });
      if (!model) continue;

      let result;
      if (normalizedHistory.length > 0) {
        const chat = model.startChat({ history: normalizedHistory });
        result = await withTimeout(chat.sendMessage(prompt), timeoutMs);
      } else {
        result = await withTimeout(model.generateContent(prompt), timeoutMs);
      }

      const text = result?.response?.text?.()?.trim() || '';
      if (!text) {
        throw new Error('Empty response received from AI model.');
      }

      return { text, modelUsed: modelName };
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || '');
      // Safety blocks should not retry across models
      if (msg.includes('SAFETY') || msg.includes('PROHIBITED_CONTENT')) {
        const safetyErr = new Error('This request could not be answered due to safety guidelines. Please rephrase your study question.');
        safetyErr.code = 'AI_SAFETY';
        safetyErr.status = 400;
        throw safetyErr;
      }
      console.warn(`⚠️ Gemini model "${modelName}" failed:`, msg.slice(0, 180));
    }
  }

  const msg = String(lastError?.message || '');
  if (/\b429\b|RESOURCE_EXHAUSTED|rate[\s_-]?limit|quota\s+exceeded/i.test(msg)) {
    const quotaErr = new Error('AI rate limit or quota reached. Please wait a moment and retry.');
    quotaErr.code = 'AI_RATE_LIMIT';
    quotaErr.status = 429;
    throw quotaErr;
  }
  if (lastError?.code === 'AI_TIMEOUT') {
    const tErr = new Error('AI took too long to respond. Please try a shorter question.');
    tErr.code = 'AI_TIMEOUT';
    tErr.status = 504;
    throw tErr;
  }

  const finalErr = new Error(lastError?.message || 'AI service is temporarily unavailable.');
  finalErr.code = 'AI_ERROR';
  finalErr.status = 502;
  throw finalErr;
}

export default geminiInstance;
