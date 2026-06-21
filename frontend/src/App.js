import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import './App.css';

const API = 'http://localhost:8000';

// ── Icons ────────────────────────────────────────────────────────────────────
const SendIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
  </svg>
);
const BoltIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/>
  </svg>
);
const BrainIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.46 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 1.98-3A2.5 2.5 0 0 1 9.5 2Z"/>
    <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.46 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-1.98-3A2.5 2.5 0 0 0 14.5 2Z"/>
  </svg>
);
const TrashIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/>
  </svg>
);
const MemoryIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
  </svg>
);

// ── Badge component ───────────────────────────────────────────────────────────
function Badge({ type, children }) {
  const colors = {
    cache: { bg: '#14532d', border: '#16a34a', text: '#86efac', dot: '#22c55e' },
    llm:   { bg: '#1e1b4b', border: '#4338ca', text: '#a5b4fc', dot: '#6366f1' },
    memory:{ bg: '#451a03', border: '#b45309', text: '#fcd34d', dot: '#f59e0b' },
  };
  const c = colors[type] || colors.llm;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      background: c.bg, border: `1px solid ${c.border}`, color: c.text,
      padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 600,
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: c.dot, flexShrink: 0 }} />
      {children}
    </span>
  );
}

// ── Memory fact card ──────────────────────────────────────────────────────────
function MemoryFact({ edge }) {
  return (
    <div style={{
      background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.2)',
      borderRadius: 8, padding: '8px 12px', fontSize: 12, lineHeight: 1.5,
    }}>
      <div style={{ color: '#fcd34d', fontWeight: 600, marginBottom: 3 }}>
        {edge.source_node} → {edge.target_node}
      </div>
      <div style={{ color: '#d1d5db' }}>{edge.fact}</div>
      {edge.intent_meta?.cognitive_pattern && (
        <div style={{ color: '#9ca3af', marginTop: 4, fontStyle: 'italic' }}>
          Pattern: {edge.intent_meta.cognitive_pattern}
        </div>
      )}
    </div>
  );
}

// ── Message bubble ────────────────────────────────────────────────────────────
function Message({ msg }) {
  const isUser = msg.role === 'user';
  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      alignItems: isUser ? 'flex-end' : 'flex-start',
      gap: 6, marginBottom: 20,
    }}>
      {/* Avatar + name */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
          background: isUser ? 'linear-gradient(135deg,#5b6ef5,#818cf8)' : 'linear-gradient(135deg,#1c2030,#2a2f40)',
          border: isUser ? 'none' : '1px solid #2a2f40',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 12, fontWeight: 700, color: isUser ? '#fff' : '#9ca3af',
        }}>
          {isUser ? 'U' : '⚡'}
        </div>
        <span style={{ fontSize: 12, color: '#6b7280', fontWeight: 500 }}>
          {isUser ? 'You' : 'ValkeyMind'}
        </span>
        {msg.latency_ms && (
          <span style={{ fontSize: 11, color: '#374151' }}>{msg.latency_ms}ms</span>
        )}
      </div>

      {/* Bubble */}
      <div style={{
        maxWidth: '80%',
        background: isUser ? 'linear-gradient(135deg,#3730a3,#4338ca)' : 'var(--surface)',
        border: isUser ? 'none' : '1px solid var(--border)',
        borderRadius: isUser ? '18px 18px 4px 18px' : '4px 18px 18px 18px',
        padding: '12px 16px',
        color: isUser ? '#e0e7ff' : 'var(--text)',
        fontSize: 14, lineHeight: 1.6,
      }}>
        {isUser ? (
          <span>{msg.content}</span>
        ) : (
          <div className="md-content">
            <ReactMarkdown>{msg.content}</ReactMarkdown>
          </div>
        )}
      </div>

      {/* Badges & memory facts */}
      {!isUser && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: '80%' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {msg.cache_hit ? (
              <Badge type="cache"><BoltIcon /> Valkey Cache Hit · {(msg.similarity * 100).toFixed(1)}% match</Badge>
            ) : (
              <Badge type="llm"><BrainIcon /> LLM via OpenRouter</Badge>
            )}
            {msg.memory_facts?.length > 0 && (
              <Badge type="memory"><MemoryIcon /> {msg.memory_facts.length} Breeth memory facts</Badge>
            )}
          </div>
          {msg.memory_facts?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 11, color: '#6b7280', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1 }}>
                Retrieved Memory (Breeth)
              </div>
              {msg.memory_facts.map((e, i) => <MemoryFact key={i} edge={e} />)}
            </div>
          )}
          {msg.cache_hit && msg.cached_question && msg.cached_question !== msg.question && (
            <div style={{
              fontSize: 11, color: '#6b7280', fontStyle: 'italic',
              background: 'rgba(34,197,94,0.05)', border: '1px solid rgba(34,197,94,0.15)',
              borderRadius: 6, padding: '4px 10px',
            }}>
              Semantic match to: "{msg.cached_question}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Stats panel ───────────────────────────────────────────────────────────────
function StatsPanel({ stats, onClear }) {
  return (
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius)', padding: '16px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 1 }}>
          Valkey Cache
        </span>
        <button onClick={onClear} style={{
          display: 'flex', alignItems: 'center', gap: 4,
          background: 'transparent', border: '1px solid var(--border)', color: '#ef4444',
          padding: '4px 10px', borderRadius: 6, cursor: 'pointer', fontSize: 12,
        }}>
          <TrashIcon /> Clear
        </button>
      </div>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1, background: 'var(--surface2)', borderRadius: 8, padding: '12px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#22c55e' }}>{stats.cached_entries ?? '–'}</div>
          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>Cached Answers</div>
        </div>
        <div style={{ flex: 1, background: 'var(--surface2)', borderRadius: 8, padding: '12px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#5b6ef5' }}>{stats.cache_hits ?? 0}</div>
          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>Cache Hits</div>
        </div>
        <div style={{ flex: 1, background: 'var(--surface2)', borderRadius: 8, padding: '12px', textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: '#f59e0b' }}>{stats.llm_calls ?? 0}</div>
          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>LLM Calls</div>
        </div>
      </div>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId] = useState(() => `session_${Date.now()}`);
  const [stats, setStats] = useState({ cached_entries: 0, cache_hits: 0, llm_calls: 0 });
  const [health, setHealth] = useState(null);
  const [sidebarTab, setSidebarTab] = useState('stats'); // 'stats' | 'memory'
  const [memoryQuery, setMemoryQuery] = useState('');
  const [memoryResults, setMemoryResults] = useState([]);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  useEffect(() => {
    fetchHealth();
    fetchStats();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  async function fetchHealth() {
    try {
      const { data } = await axios.get(`${API}/health`);
      setHealth(data);
    } catch {}
  }

  async function fetchStats() {
    try {
      const { data } = await axios.get(`${API}/cache/stats`);
      setStats(prev => ({ ...prev, cached_entries: data.cached_entries ?? 0 }));
    } catch {}
  }

  async function clearCache() {
    try {
      await axios.delete(`${API}/cache/clear`);
      setStats(prev => ({ ...prev, cached_entries: 0 }));
    } catch {}
  }

  async function searchMemory() {
    if (!memoryQuery.trim()) return;
    try {
      const { data } = await axios.get(`${API}/memory/search`, {
        params: { query: memoryQuery, session_id: sessionId },
      });
      setMemoryResults(data.edges);
    } catch {}
  }

  async function sendMessage() {
    if (!input.trim() || loading) return;
    const question = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: question }]);
    setLoading(true);

    try {
      const { data } = await axios.post(`${API}/chat`, { question, session_id: sessionId });
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: data.answer,
        cache_hit: data.cache_hit,
        cached_question: data.cached_question,
        similarity: data.similarity,
        memory_facts: data.memory_facts,
        latency_ms: data.latency_ms,
        source: data.source,
      }]);
      setStats(prev => ({
        ...prev,
        cache_hits: prev.cache_hits + (data.cache_hit ? 1 : 0),
        llm_calls: prev.llm_calls + (data.cache_hit ? 0 : 1),
        cached_entries: data.cache_hit ? prev.cached_entries : prev.cached_entries + 1,
      }));
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: "⚠️ Error connecting to the backend. Make sure it's running on port 8000.",
        cache_hit: false, memory_facts: [],
      }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  const SUGGESTIONS = [
    "What is Valkey and how does it differ from Redis?",
    "Explain semantic caching with vector embeddings",
    "How does Breeth store intent-aware memory?",
    "What's the best way to build a RAG pipeline?",
  ];

  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* ── Sidebar ─────────────────────────────────── */}
      <aside style={{
        width: 300, flexShrink: 0,
        background: 'var(--surface)', borderRight: '1px solid var(--border)',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
      }}>
        {/* Logo */}
        <div style={{ padding: '20px 20px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 10,
              background: 'linear-gradient(135deg,#3730a3,#5b6ef5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
            }}>⚡</div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, letterSpacing: -0.3 }}>ValkeyMind</div>
              <div style={{ fontSize: 11, color: '#6b7280' }}>AI with Semantic Memory</div>
            </div>
          </div>

          {/* Health status */}
          {health && (
            <div style={{
              display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 14,
              padding: '10px 12px', background: 'var(--surface2)',
              border: '1px solid var(--border)', borderRadius: 8,
            }}>
              {[
                { label: 'Valkey', status: health.valkey === 'connected' },
                { label: 'Breeth', status: health.breeth === 'configured' },
                { label: 'OpenRouter', status: health.openrouter === 'configured' },
              ].map(({ label, status }) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: status ? '#22c55e' : '#ef4444' }} />
                  <span style={{ color: status ? '#86efac' : '#fca5a5' }}>{label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border)', margin: '16px 0 0' }}>
          {['stats', 'memory'].map(tab => (
            <button key={tab} onClick={() => setSidebarTab(tab)} style={{
              flex: 1, padding: '10px', background: 'transparent',
              border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600,
              color: sidebarTab === tab ? '#5b6ef5' : '#6b7280',
              borderBottom: sidebarTab === tab ? '2px solid #5b6ef5' : '2px solid transparent',
              textTransform: 'capitalize', letterSpacing: 0.5,
            }}>
              {tab === 'stats' ? '⚡ Cache' : '🧠 Memory'}
            </button>
          ))}
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
          {sidebarTab === 'stats' ? (
            <StatsPanel stats={stats} onClear={clearCache} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  value={memoryQuery}
                  onChange={e => setMemoryQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && searchMemory()}
                  placeholder="Search Breeth memory…"
                  style={{
                    flex: 1, background: 'var(--surface2)', border: '1px solid var(--border)',
                    borderRadius: 8, padding: '8px 10px', color: 'var(--text)', fontSize: 13,
                    outline: 'none',
                  }}
                />
                <button onClick={searchMemory} style={{
                  background: 'var(--accent)', border: 'none', borderRadius: 8,
                  padding: '8px 12px', cursor: 'pointer', color: '#fff', fontSize: 12,
                }}>
                  Search
                </button>
              </div>
              {memoryResults.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {memoryResults.map((e, i) => <MemoryFact key={i} edge={e} />)}
                </div>
              )}
              {memoryResults.length === 0 && memoryQuery && (
                <div style={{ color: '#6b7280', fontSize: 13, textAlign: 'center', padding: '20px 0' }}>
                  No memory found
                </div>
              )}
              <div style={{ fontSize: 11, color: '#374151', marginTop: 4 }}>
                Breeth stores the <em style={{ color: '#f59e0b' }}>why</em> behind every conversation — intent, patterns, reasoning.
              </div>
            </div>
          )}
        </div>

        {/* Session info */}
        <div style={{
          padding: '12px 16px', borderTop: '1px solid var(--border)',
          fontSize: 11, color: '#374151', fontFamily: 'var(--mono)',
        }}>
          Session: {sessionId.slice(-12)}
        </div>
      </aside>

      {/* ── Main chat area ──────────────────────────── */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{
          padding: '16px 24px', borderBottom: '1px solid var(--border)',
          background: 'var(--surface)', display: 'flex', alignItems: 'center', gap: 12,
        }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>AI Chat Assistant</div>
            <div style={{ fontSize: 12, color: '#6b7280' }}>
              Valkey Semantic Cache · Breeth Intent Memory · OpenRouter LLM
            </div>
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflow: 'auto', padding: '24px 32px' }}>
          {messages.length === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 60, gap: 32 }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>⚡</div>
                <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Welcome to ValkeyMind</div>
                <div style={{ color: '#6b7280', fontSize: 14, maxWidth: 460, lineHeight: 1.6 }}>
                  Ask anything. Repeated or similar questions are served instantly from Valkey's semantic cache.
                  Your conversation patterns are remembered by Breeth for personalized responses.
                </div>
              </div>

              <div style={{
                display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, maxWidth: 600, width: '100%',
              }}>
                {SUGGESTIONS.map((s, i) => (
                  <button key={i} onClick={() => { setInput(s); inputRef.current?.focus(); }} style={{
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 10, padding: '12px 14px', cursor: 'pointer',
                    color: '#d1d5db', fontSize: 13, textAlign: 'left', lineHeight: 1.4,
                    transition: 'border-color 0.15s',
                  }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = '#5b6ef5'}
                    onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {/* Architecture diagram */}
              <div style={{
                background: 'var(--surface)', border: '1px solid var(--border)',
                borderRadius: 12, padding: '16px 24px', maxWidth: 500, width: '100%',
              }}>
                <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 12, fontWeight: 600 }}>
                  Architecture
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 12, color: '#9ca3af', lineHeight: 2 }}>
                  <span style={{ color: '#e8eaf0' }}>User</span> → <span style={{ color: '#818cf8' }}>React</span> → <span style={{ color: '#60a5fa' }}>FastAPI</span><br />
                  &nbsp;&nbsp;├── <span style={{ color: '#22c55e' }}>Valkey</span> Semantic Cache (vector search)<br />
                  &nbsp;&nbsp;├── <span style={{ color: '#f59e0b' }}>Breeth</span> Intent Memory (graph + why)<br />
                  &nbsp;&nbsp;└── <span style={{ color: '#a78bfa' }}>OpenRouter</span> LLM (if cache miss)
                </div>
              </div>
            </div>
          )}

          {messages.map((msg, i) => <Message key={i} msg={msg} />)}

          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, paddingLeft: 36 }}>
              <div style={{ display: 'flex', gap: 5 }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: 7, height: 7, borderRadius: '50%', background: '#5b6ef5',
                    animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                  }} />
                ))}
              </div>
              <span style={{ fontSize: 13, color: '#6b7280' }}>Checking cache → searching memory → generating…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input area */}
        <div style={{
          padding: '16px 24px', borderTop: '1px solid var(--border)',
          background: 'var(--surface)',
        }}>
          <div style={{
            display: 'flex', gap: 10, alignItems: 'flex-end',
            background: 'var(--surface2)', border: '1px solid var(--border)',
            borderRadius: 14, padding: '10px 14px',
          }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
              }}
              placeholder="Ask anything… (Enter to send, Shift+Enter for newline)"
              rows={1}
              style={{
                flex: 1, background: 'transparent', border: 'none', outline: 'none',
                color: 'var(--text)', fontSize: 14, resize: 'none', fontFamily: 'var(--font)',
                lineHeight: 1.5, maxHeight: 120, overflow: 'auto',
              }}
              onInput={e => {
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
              }}
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              style={{
                background: loading || !input.trim() ? '#1c2030' : 'linear-gradient(135deg,#3730a3,#5b6ef5)',
                border: 'none', borderRadius: 10, padding: '9px 14px',
                color: loading || !input.trim() ? '#374151' : '#fff',
                cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600,
                flexShrink: 0, transition: 'all 0.15s',
              }}
            >
              <SendIcon /> Send
            </button>
          </div>
          <div style={{ textAlign: 'center', fontSize: 11, color: '#374151', marginTop: 8 }}>
            Powered by <span style={{ color: '#22c55e' }}>Valkey</span> · <span style={{ color: '#f59e0b' }}>Breeth</span> · <span style={{ color: '#818cf8' }}>OpenRouter</span>
          </div>
        </div>
      </main>

      <style>{`
        @keyframes pulse {
          0%, 80%, 100% { opacity: 0.2; transform: scale(0.8); }
          40% { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  );
}
