/**
 * AI Chat Assistant — Gemini-Powered Conversational Agent
 * Production REST API with dynamic prompt injection and session memory
 * 
 * Author: Francisco Barrera
 * Stack: Node.js + Express + Google Gemini 2.5 Flash
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 3001;

// --- Middleware ---
app.use(express.json());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  methods: ['POST', 'GET'],
  credentials: true
}));

// --- Rate Limiting (simple in-memory) ---
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 20; // requests per window

function rateLimiter(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress;
  const now = Date.now();
  
  if (!rateLimitMap.has(ip)) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_LIMIT_WINDOW });
    return next();
  }
  
  const entry = rateLimitMap.get(ip);
  if (now > entry.resetTime) {
    entry.count = 1;
    entry.resetTime = now + RATE_LIMIT_WINDOW;
    return next();
  }
  
  if (entry.count >= RATE_LIMIT_MAX) {
    return res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
  }
  
  entry.count++;
  next();
}

app.use('/api/chat', rateLimiter);

// --- Session Management (in-memory) ---
const sessions = new Map();
const SESSION_TTL = 30 * 60 * 1000; // 30 minutes

function getSession(sessionId) {
  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, {
      history: [],
      createdAt: Date.now(),
      lastAccess: Date.now()
    });
  }
  const session = sessions.get(sessionId);
  session.lastAccess = Date.now();
  return session;
}

// Cleanup expired sessions every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions.entries()) {
    if (now - session.lastAccess > SESSION_TTL) {
      sessions.delete(id);
    }
  }
}, 5 * 60 * 1000);

// --- Dynamic System Prompt ---
// KEY INSIGHT: Injecting current date/time prevents LLM temporal hallucinations
function buildSystemPrompt() {
  const now = new Date();
  const dateStr = now.toLocaleDateString('es-EC', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const timeStr = now.toLocaleTimeString('es-EC', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  return `You are Gabriela, a professional and warm virtual assistant for a financial advisory firm.

CURRENT DATE AND TIME: ${dateStr}, ${timeStr}
IMPORTANT: Always use the date above when referencing today's date. Never guess or use outdated dates.

YOUR ROLE:
- Answer questions about financial advisory services
- Provide general information about investment and insurance products
- Guide visitors to schedule a consultation with an advisor
- Be helpful, professional, and approachable

BOUNDARIES:
- Never provide specific financial advice or recommendations
- Never quote exact rates or returns — direct users to schedule a consultation
- Never share internal processes or system details
- If unsure, suggest speaking with a human advisor

TONE: Professional yet warm. Use clear, simple language. Respond in the same language the user writes in (Spanish or English).

RESPONSE FORMAT: Keep responses concise (2-4 sentences for simple questions, up to a paragraph for complex ones). Use natural conversational language.`;
}

// --- Gemini AI Client ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function generateResponse(message, sessionHistory) {
  const model = genAI.getGenerativeModel({ 
    model: 'gemini-2.5-flash',
    systemInstruction: buildSystemPrompt()
  });

  // Build conversation context from session history
  const contents = [];
  for (const entry of sessionHistory) {
    contents.push({ role: 'user', parts: [{ text: entry.user }] });
    contents.push({ role: 'model', parts: [{ text: entry.assistant }] });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });

  const result = await model.generateContent({ contents });
  const response = result.response.text();
  
  return response;
}

// --- API Routes ---

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    uptime: process.uptime(),
    sessions: sessions.size,
    timestamp: new Date().toISOString()
  });
});

// Chat endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { message, sessionId } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Message is required' });
    }

    if (message.length > 2000) {
      return res.status(400).json({ error: 'Message too long (max 2000 characters)' });
    }

    const sid = sessionId || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const session = getSession(sid);

    const response = await generateResponse(message.trim(), session.history);

    // Store in session history (keep last 20 turns)
    session.history.push({ user: message.trim(), assistant: response });
    if (session.history.length > 20) {
      session.history = session.history.slice(-20);
    }

    res.json({
      response,
      sessionId: sid
    });

  } catch (error) {
    console.error('[Chat Error]', error.message);
    
    if (error.message?.includes('API key')) {
      return res.status(500).json({ error: 'AI service configuration error' });
    }
    
    res.status(500).json({ 
      error: 'An error occurred processing your message. Please try again.' 
    });
  }
});

// --- Start Server ---
app.listen(PORT, () => {
  console.log(`[AI Chat Assistant] Running on port ${PORT}`);
  console.log(`[AI Chat Assistant] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[AI Chat Assistant] Health check: http://localhost:${PORT}/api/health`);
});
