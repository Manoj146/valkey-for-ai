"""
ValkeyMind — AI Chat with Semantic Caching (Valkey) + Intent Memory (Breeth)
FastAPI backend
"""

import os
import json
import hashlib
import time
from typing import Optional

import httpx
import numpy as np
import valkey
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

# ── Config ──────────────────────────────────────────────────────────────────
VALKEY_HOST = os.getenv("VALKEY_HOST", "localhost")
VALKEY_PORT = int(os.getenv("VALKEY_PORT", 6379))

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.getenv("OPENROUTER_MODEL", "openai/gpt-4o-mini")

BREETH_API_KEY = os.getenv("BREETH_API_KEY", "")
BREETH_BASE = "https://api.thebreeth.com"
BREETH_GROUP = "valkeymind"

EMBED_MODEL = "openai/text-embedding-ada-002"   # via OpenRouter
CACHE_TTL = int(os.getenv("CACHE_TTL", 3600))   # 1 hour
SIM_THRESHOLD = float(os.getenv("SIM_THRESHOLD", 0.92))  # cosine similarity gate
VECTOR_DIM = 1536  # ada-002 dimension

# ── FastAPI ──────────────────────────────────────────────────────────────────
app = FastAPI(title="ValkeyMind API", version="1.0.0")
origins = [
    "http://localhost:3000",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Valkey client ─────────────────────────────────────────────────────────────
vk = valkey.Valkey(host=VALKEY_HOST, port=VALKEY_PORT, decode_responses=True)

# ── Helper: ensure Valkey vector index exists ─────────────────────────────────
def ensure_vector_index():
    try:
        vk.execute_command("FT.INFO", "idx:semantic_cache")
    except Exception:
        try:
            vk.execute_command(
                "FT.CREATE", "idx:semantic_cache",
                "ON", "HASH",
                "PREFIX", "1", "cache:",
                "SCHEMA",
                "question", "TEXT",
                "answer", "TEXT",
                "embedding", "VECTOR", "HNSW", "6",
                "TYPE", "FLOAT32",
                "DIM", str(VECTOR_DIM),
                "DISTANCE_METRIC", "COSINE",
                "timestamp", "NUMERIC", "SORTABLE",
            )
            print("✅ Valkey vector index created")
        except Exception as e:
            print(f"⚠️  Index creation error (may already exist): {e}")

# ── Helper: get embedding via OpenRouter ────────────────────────────────────
async def get_embedding(text: str) -> list[float]:
    async with httpx.AsyncClient(timeout=30) as client:
        r = await client.post(
            "https://openrouter.ai/api/v1/embeddings",
            headers={
                "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                "HTTP-Referer": "https://valkeymind.ai",
                "X-Title": "ValkeyMind",
            },
            json={"model": EMBED_MODEL, "input": text},
        )
        r.raise_for_status()
        return r.json()["data"][0]["embedding"]

# ── Helper: semantic cache lookup ────────────────────────────────────────────
async def cache_lookup(question: str) -> Optional[dict]:
    try:
        embedding = await get_embedding(question)
        vec_bytes = np.array(embedding, dtype=np.float32).tobytes()

        results = vk.execute_command(
            "FT.SEARCH", "idx:semantic_cache",
            f"*=>[KNN 1 @embedding $vec AS score]",
            "PARAMS", "2", "vec", vec_bytes,
            "RETURN", "3", "question", "answer", "score",
            "SORTBY", "score", "ASC",
            "LIMIT", "0", "1",
            "DIALECT", "2",
        )

        if results and results[0] > 0:
            doc = results[2]  # first result fields
            fields = {doc[i]: doc[i + 1] for i in range(0, len(doc), 2)}
            score = float(fields.get("score", 1.0))
            similarity = 1.0 - score  # cosine distance → similarity
            if similarity >= SIM_THRESHOLD:
                return {
                    "answer": fields["answer"],
                    "cached_question": fields["question"],
                    "similarity": round(similarity, 4),
                }
    except Exception as e:
        print(f"Cache lookup error: {e}")
    return None

# ── Helper: save to Valkey semantic cache ─────────────────────────────────────
async def cache_save(question: str, answer: str):
    try:
        embedding = await get_embedding(question)
        vec_bytes = np.array(embedding, dtype=np.float32).tobytes()
        key = f"cache:{hashlib.md5(question.encode()).hexdigest()}"
        vk.hset(key, mapping={
            "question": question,
            "answer": answer,
            "embedding": vec_bytes,
            "timestamp": int(time.time()),
        })
        vk.expire(key, CACHE_TTL)
    except Exception as e:
        print(f"Cache save error: {e}")

# ── Helper: search Breeth memory ──────────────────────────────────────────────
async def breeth_search(query: str, session_id: str) -> list[dict]:
    if not BREETH_API_KEY:
        return []
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(
                f"{BREETH_BASE}/v1/search",
                headers={"Authorization": f"Bearer {BREETH_API_KEY}"},
                json={"query": query, "group_id": session_id, "limit": 5},
            )
            if r.status_code == 200:
                return r.json().get("edges", [])
    except Exception as e:
        print(f"Breeth search error: {e}")
    return []

# ── Helper: save episode to Breeth ────────────────────────────────────────────
async def breeth_save(content: str, session_id: str):
    if not BREETH_API_KEY:
        return
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            await client.post(
                f"{BREETH_BASE}/v1/episodes",
                headers={"Authorization": f"Bearer {BREETH_API_KEY}"},
                json={
                    "content": content,
                    "group_id": session_id,
                    "source_description": "valkeymind-chat",
                    "extract_intent": True,
                },
            )
    except Exception as e:
        print(f"Breeth save error: {e}")

# ── Helper: call OpenRouter LLM ──────────────────────────────────────────────
async def call_llm(messages: list[dict]) -> str:
    async with httpx.AsyncClient(timeout=60) as client:
        r = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                "HTTP-Referer": "https://valkeymind.ai",
                "X-Title": "ValkeyMind",
            },
            json={"model": OPENROUTER_MODEL, "messages": messages, "max_tokens": 800},
        )
        r.raise_for_status()
        return r.json()["choices"][0]["message"]["content"]

# ── Models ────────────────────────────────────────────────────────────────────
class ChatRequest(BaseModel):
    question: str
    session_id: str = "default"

class ChatResponse(BaseModel):
    answer: str
    source: str          # "valkey_cache" | "llm"
    cache_hit: bool
    cached_question: Optional[str] = None
    similarity: Optional[float] = None
    memory_facts: list[dict] = []
    latency_ms: int

# ── Startup ───────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def startup():
    ensure_vector_index()
    print("🚀 ValkeyMind backend ready")

# ── Routes ────────────────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    try:
        vk.ping()
        valkey_ok = True
    except Exception:
        valkey_ok = False
    return {
        "status": "ok",
        "valkey": "connected" if valkey_ok else "disconnected",
        "breeth": "configured" if BREETH_API_KEY else "not_configured",
        "openrouter": "configured" if OPENROUTER_API_KEY else "not_configured",
    }

@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest):
    t0 = time.time()

    if not req.question.strip():
        raise HTTPException(400, "Question cannot be empty")

    # 1. Check Valkey semantic cache
    cached = await cache_lookup(req.question)
    if cached:
        return ChatResponse(
            answer=cached["answer"],
            source="valkey_cache",
            cache_hit=True,
            cached_question=cached["cached_question"],
            similarity=cached["similarity"],
            memory_facts=[],
            latency_ms=int((time.time() - t0) * 1000),
        )

    # 2. Search Breeth for relevant long-term memory
    memory_edges = await breeth_search(req.question, req.session_id)
    memory_context = ""
    if memory_edges:
        facts = [e["fact"] for e in memory_edges if "fact" in e]
        memory_context = "Relevant memory from past conversations:\n" + "\n".join(f"- {f}" for f in facts)

    # 3. Build prompt with memory context
    system_prompt = (
        "You are ValkeyMind, a helpful AI assistant with persistent memory. "
        "You have access to relevant facts from past conversations. "
        "Use them to give personalized, context-aware answers. "
        "Be concise, clear, and insightful."
    )
    messages = [{"role": "system", "content": system_prompt}]
    if memory_context:
        messages.append({"role": "system", "content": memory_context})
    messages.append({"role": "user", "content": req.question})

    # 4. Call LLM via OpenRouter
    answer = await call_llm(messages)

    # 5. Save answer to Valkey semantic cache (fire and forget style)
    await cache_save(req.question, answer)

    # 6. Save Q&A as episode to Breeth with intent extraction
    episode_content = f"User asked: {req.question}\nAssistant answered: {answer}"
    await breeth_save(episode_content, req.session_id)

    return ChatResponse(
        answer=answer,
        source="llm",
        cache_hit=False,
        memory_facts=memory_edges[:3],
        latency_ms=int((time.time() - t0) * 1000),
    )

@app.get("/cache/stats")
async def cache_stats():
    """Return Valkey cache statistics"""
    try:
        info = vk.info("keyspace")
        keys = vk.keys("cache:*")
        return {
            "cached_entries": len(keys),
            "keyspace": info,
        }
    except Exception as e:
        return {"error": str(e)}

@app.delete("/cache/clear")
async def cache_clear():
    """Clear all semantic cache entries"""
    keys = vk.keys("cache:*")
    if keys:
        vk.delete(*keys)
    return {"deleted": len(keys)}

@app.get("/memory/search")
async def memory_search(query: str, session_id: str = "default"):
    """Direct Breeth memory search"""
    edges = await breeth_search(query, session_id)
    return {"edges": edges, "count": len(edges)}
