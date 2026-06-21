<<<<<<< HEAD
# ⚡ ValkeyMind — AI Chat with Semantic Memory

> Hackathon project built for the **Valkey for AI** challenge.
> Uses **Valkey** (semantic caching via vector search), **Breeth** (intent-aware long-term memory), and **OpenRouter** (LLM), with a **React** frontend and **FastAPI** backend.

---

## Architecture

```
User
 │
 ▼
React (port 3000)
 │
 ▼
FastAPI (port 8000)
 │
 ├─ 1. Check Valkey Semantic Cache (vector similarity search)
 │       └─ Cache HIT → return instantly ⚡
 │
 ├─ 2. Search Breeth Memory (intent-aware graph: the WHY behind past facts)
 │
 ├─ 3. Call OpenRouter LLM (with memory context injected)
 │
 ├─ 4. Save answer to Valkey Cache (HNSW vector index, TTL-based)
 │
 └─ 5. Save Q&A episode to Breeth (with extract_intent: true)
```

---

## Prerequisites

- Docker (Valkey running)
- Python 3.11+
- Node.js 18+
- OpenRouter API key
- Breeth API key (Pro)

---

## Quick Start

### 1. Start Valkey with vector module

```bash
docker run -d --name valkey \
  -p 6379:6379 \
  valkey/valkey:latest \
  valkey-server --loadmodule /usr/lib/valkey/modules/valkey-search.so
```

> If your Docker container is already running without the search module, stop it and restart with the command above. The `valkey-search` module is needed for `FT.CREATE` (vector index).

### 2. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# Edit .env with your keys
```

`.env`:
```
VALKEY_HOST=localhost
VALKEY_PORT=6379
OPENROUTER_API_KEY=sk-or-v1-your-key-here
OPENROUTER_MODEL=openai/gpt-4o-mini
BREETH_API_KEY=ck_live_your-key-here
CACHE_TTL=3600
SIM_THRESHOLD=0.92
```

```bash
uvicorn main:app --reload --port 8000
```

### 3. Frontend setup

```bash
cd frontend
npm install
npm start
```

Open **http://localhost:3000** 🎉

---

## Features

| Feature | Tech | Description |
|---------|------|-------------|
| Semantic Cache | Valkey HNSW vector index | Similar questions reuse cached answers |
| Intent Memory | Breeth `/v1/episodes` + `/v1/search` | Stores WHY behind every conversation |
| Smart LLM calls | OpenRouter | Only called on cache miss |
| Real-time stats | Valkey + React | Cache hits, LLM calls, entries |
| Memory search | Breeth hybrid search | BM25 + vector + graph traversal |

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Check all service connections |
| `/chat` | POST | Main chat endpoint |
| `/cache/stats` | GET | Valkey cache statistics |
| `/cache/clear` | DELETE | Clear all cached entries |
| `/memory/search` | GET | Direct Breeth memory search |

---

## How Valkey Semantic Caching Works

1. User asks a question
2. FastAPI embeds the question using OpenRouter (text-embedding-ada-002)
3. Valkey's HNSW index searches for the nearest cached question (KNN=1)
4. If cosine similarity ≥ 0.92, return the cached answer **instantly**
5. On cache miss: call LLM, save answer + embedding to Valkey with TTL

This means:
- "What is Valkey?" and "Can you explain Valkey to me?" → **same cache hit**
- LLM costs dramatically reduced
- Sub-10ms responses for cached questions

## How Breeth Memory Works

1. Every Q&A pair is saved as a Breeth **episode** with `extract_intent: true`
2. Breeth extracts entities, edges, cognitive patterns, and reasoning (the WHY)
3. Before every LLM call, we search Breeth for relevant past facts
4. Retrieved facts are injected into the LLM system prompt
5. The LLM gives personalized, context-aware answers based on user history

---

## Project Structure

```
valkeymind/
├── backend/
│   ├── main.py              # FastAPI app
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── public/index.html
    ├── package.json
    └── src/
        ├── index.js
        ├── index.css
        ├── App.js           # Main React component
        └── App.css
```
=======
# valkey-for-ai
Valkey for ai
>>>>>>> ec3aada13deffc96364ba80d5158aa844b468f29
