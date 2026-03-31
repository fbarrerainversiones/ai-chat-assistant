# 🤖 AI Chat Assistant — Gemini-Powered Conversational Agent

A production-grade AI chat assistant built with **Node.js** and **Google Gemini 2.5 Flash**, deployed as a REST API with dynamic system prompt injection, conversation memory, and real-time date awareness.

> **Status:** ✅ Live in production since 2024 — serving real users on [barreraglobal.com](https://barreraglobal.com)

---

## Architecture

```
┌──────────────┐     HTTP POST      ┌──────────────────┐
│   Frontend    │ ──────────────────▶│   Node.js API    │
│  Chat Widget  │                    │   (Express)      │
└──────────────┘                    │                  │
                                    │  • Session Mgmt  │
                                    │  • Rate Limiting  │
                                    │  • Prompt Engine  │
                                    └────────┬─────────┘
                                             │
                                    ┌────────▼─────────┐
                                    │  Google Gemini    │
                                    │  2.5 Flash API    │
                                    │                  │
                                    │  • Dynamic system │
                                    │    prompt w/ date │
                                    │  • Context window │
                                    │  • Streaming      │
                                    └──────────────────┘
```

## Key Features

- **Dynamic System Prompt Injection** — Current date/time injected at runtime into the system prompt, preventing LLM temporal hallucinations (a real problem we solved in production)
- **Conversation Memory** — Multi-turn context maintained per session
- **Persona Engine** — AI agent "Gabriela" with defined personality, knowledge boundaries, and response style guidelines
- **Rate Limiting** — Request throttling to prevent abuse
- **Systemd Service** — Runs as a managed Linux service with auto-restart
- **CORS Configuration** — Production-ready cross-origin setup

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js 18+ |
| Framework | Express.js |
| LLM | Google Gemini 2.5 Flash |
| Process Manager | systemd |
| Reverse Proxy | Nginx |
| SSL | Let's Encrypt (Certbot) |
| Server | Ubuntu 24.04 VPS |

## Project Structure

```
ai-chat-assistant/
├── server.js              # Main Express API server
├── config/
│   └── prompts.js         # System prompt templates with dynamic injection
├── middleware/
│   └── rateLimiter.js     # Request throttling
├── services/
│   └── gemini.js          # Gemini API client wrapper
├── .env.example           # Environment variables template
├── package.json
└── README.md
```

## How to Run

### Prerequisites
- Node.js 18+
- Google Cloud API key with Gemini API enabled

### Setup

```bash
# Clone the repo
git clone https://github.com/fbarrerainversiones/ai-chat-assistant.git
cd ai-chat-assistant

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your API key and settings

# Start the server
node server.js
```

### Environment Variables

```env
PORT=3001
GEMINI_API_KEY=your_gemini_api_key
ALLOWED_ORIGINS=https://yourdomain.com
NODE_ENV=production
```

### Deploy as systemd Service

```bash
sudo cp chat-api.service /etc/systemd/system/
sudo systemctl enable chat-api
sudo systemctl start chat-api
```

## Production Lessons Learned

1. **LLM Date Hallucination** — Without injecting the current date into the system prompt, the model consistently returned outdated dates. Solved with runtime injection on every request.
2. **Session Management** — In-memory sessions work for moderate traffic. For horizontal scaling, move to Redis-backed sessions.
3. **Prompt Boundaries** — Defining what the AI should NOT answer is as important as defining what it should. Our prompt includes explicit scope limitations.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat` | Send message, receive AI response |
| GET | `/api/health` | Service health check |

### Request Example

```json
POST /api/chat
{
  "message": "¿Qué servicios ofrecen?",
  "sessionId": "abc-123"
}
```

### Response Example

```json
{
  "response": "¡Hola! Te cuento sobre nuestros servicios...",
  "sessionId": "abc-123"
}
```

## License

MIT

---

**Built by [Francisco Barrera](https://linkedin.com/in/franciscobarrera-ai)** — LLM Engineer & AI Systems Architect
