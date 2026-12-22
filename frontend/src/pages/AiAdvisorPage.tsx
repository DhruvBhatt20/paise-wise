import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { aiApi } from '../services/api';
import { AiChat, ChatMessage } from '../types';
import { Send, BrainCircuit, Plus, Trash2, FileText, Sparkles, User } from 'lucide-react';
import toast from 'react-hot-toast';

const QUICK_PROMPTS = [
  'Analyze my spending this month',
  'How can I save more money?',
  'Which category am I overspending on?',
  'Generate a monthly financial report',
  'What are my top expenses?',
  'Am I on track with my savings goals?',
];

export const AiAdvisorPage: React.FC = () => {
  const qc = useQueryClient();
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const API_URL = process.env.REACT_APP_API_URL || '/api';

  const { data: chats = [] } = useQuery<AiChat[]>({
    queryKey: ['ai-chats'],
    queryFn: () => aiApi.getChats().then(r => r.data),
  });

  const deleteChatMutation = useMutation({
    mutationFn: aiApi.deleteChat,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['ai-chats'] }); if (activeChatId) { setActiveChatId(null); setMessages([]); } },
  });

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const loadChat = async (id: string) => {
    try {
      const res = await aiApi.getChatById(id);
      setActiveChatId(id);
      setMessages(res.data.messages as ChatMessage[]);
      setReport(null);
    } catch { toast.error('Failed to load chat'); }
  };

  const sendMessage = async (content: string) => {
    if (!content.trim() || isStreaming) return;
    setInput('');
    setReport(null);
    const userMsg: ChatMessage = { role: 'user', content };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setIsStreaming(true);

    const assistantMsg: ChatMessage = { role: 'assistant', content: '' };
    setMessages([...updatedMessages, assistantMsg]);

    try {
      const token = localStorage.getItem('accessToken');
      const res = await fetch(`${API_URL}/ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: content,
          chatId: activeChatId,
          history: messages.slice(-10),
        }),
      });

      if (!res.ok) throw new Error('Stream failed');
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';
      let newChatId = activeChatId;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const parsed = JSON.parse(data);
            if (parsed.text) {
              fullText += parsed.text;
              setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { role: 'assistant', content: fullText };
                return updated;
              });
            }
            if (parsed.chatId) {
              newChatId = parsed.chatId;
              setActiveChatId(parsed.chatId);
            }
          } catch { /* ignore parse errors */ }
        }
      }

      if (newChatId !== activeChatId) qc.invalidateQueries({ queryKey: ['ai-chats'] });
    } catch { toast.error('AI response failed. Please try again.'); }
    finally { setIsStreaming(false); }
  };

  const generateReport = async () => {
    setGenerating(true);
    setReport(null);
    setMessages([]);
    setActiveChatId(null);
    try {
      const res = await aiApi.generateReport();
      setReport(res.data.report);
    } catch { toast.error('Failed to generate report'); }
    finally { setGenerating(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
  };

  const newChat = () => { setActiveChatId(null); setMessages([]); setReport(null); setInput(''); };

  const formatMessage = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('**') && line.endsWith('**')) {
        return <div key={i} style={{ fontWeight: 700, marginTop: 8, marginBottom: 4, color: 'var(--accent)' }}>{line.slice(2, -2)}</div>;
      }
      if (line.startsWith('- ') || line.startsWith('• ')) {
        return <div key={i} style={{ paddingLeft: 16, marginTop: 2 }}>• {line.slice(2)}</div>;
      }
      if (line.match(/^\d+\./)) {
        return <div key={i} style={{ paddingLeft: 16, marginTop: 2 }}>{line}</div>;
      }
      if (line === '') return <div key={i} style={{ height: 8 }} />;
      return <div key={i}>{line}</div>;
    });
  };

  return (
    <div className="fade-in" style={{ display: 'flex', gap: 20, height: 'calc(100vh - 128px)' }}>
      {/* Sidebar - chat history */}
      <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={newChat}><Plus size={14} /> New Chat</button>
          <button className="btn btn-secondary btn-sm" onClick={generateReport} disabled={generating} title="Generate monthly report">
            <FileText size={14} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {chats.length === 0 && (
            <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
              No conversations yet
            </div>
          )}
          {chats.map((chat: AiChat) => (
            <div key={chat.id} onClick={() => loadChat(chat.id)}
              style={{
                padding: '10px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 13,
                background: activeChatId === chat.id ? 'var(--accent-glow)' : 'transparent',
                border: `1px solid ${activeChatId === chat.id ? 'rgba(59,130,246,0.3)' : 'transparent'}`,
                color: activeChatId === chat.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8,
                transition: 'all 0.15s',
              }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                {chat.title}
              </span>
              <button onClick={e => { e.stopPropagation(); deleteChatMutation.mutate(chat.id); }}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', flexShrink: 0, padding: 2 }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main chat area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #3b82f6, #8b5cf6)', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <BrainCircuit size={18} color="white" />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>PaiseWise AI Advisor</div>
            <div style={{ fontSize: 12, color: 'var(--green)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 6, height: 6, background: 'var(--green)', borderRadius: '50%' }} /> Online
            </div>
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
          {report && (
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: 10, padding: 20, marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, color: 'var(--accent)' }}>
                <FileText size={16} /> <strong>Monthly Financial Report</strong>
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text-secondary)' }}>
                {formatMessage(report)}
              </div>
            </div>
          )}

          {messages.length === 0 && !report && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 20 }}>
              <div style={{ textAlign: 'center' }}>
                <Sparkles size={40} color="var(--accent)" style={{ marginBottom: 12 }} />
                <h3 style={{ fontFamily: 'Syne', fontSize: 20, marginBottom: 8 }}>Your AI Financial Advisor</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, maxWidth: 360 }}>
                  Ask me anything about your finances. I have full context of your transactions, budgets, and spending patterns.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', maxWidth: 500 }}>
                {QUICK_PROMPTS.map(p => (
                  <button key={p} onClick={() => sendMessage(p)} className="btn btn-secondary btn-sm" style={{ borderRadius: 20, fontSize: 13 }}>
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <div key={i} style={{ marginBottom: 20, display: 'flex', gap: 12, alignItems: 'flex-start', flexDirection: msg.role === 'user' ? 'row-reverse' : 'row' }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', flexShrink: 0,
                background: msg.role === 'user' ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : 'var(--bg-secondary)',
                border: '1px solid var(--border)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                {msg.role === 'user' ? <User size={16} color="white" /> : <BrainCircuit size={16} color="var(--accent)" />}
              </div>
              <div style={{
                maxWidth: '75%',
                background: msg.role === 'user' ? 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(139,92,246,0.15))' : 'var(--bg-secondary)',
                border: `1px solid ${msg.role === 'user' ? 'rgba(59,130,246,0.3)' : 'var(--border)'}`,
                borderRadius: msg.role === 'user' ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                padding: '12px 16px',
                fontSize: 14, lineHeight: 1.7,
              }}>
                {msg.content ? formatMessage(msg.content) : (
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '4px 0' }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)', animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite` }} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border)' }}>
          {generating && (
            <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', fontSize: 13 }}>
              <div className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              Generating your financial report...
            </div>
          )}
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
            <textarea ref={textareaRef} className="form-input" rows={1}
              style={{ flex: 1, resize: 'none', maxHeight: 120, overflowY: 'auto', lineHeight: 1.5 }}
              placeholder="Ask about your finances... (Enter to send, Shift+Enter for new line)"
              value={input}
              onChange={e => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
              }}
              onKeyDown={handleKeyDown}
              disabled={isStreaming || generating}
            />
            <button className="btn btn-primary" onClick={() => sendMessage(input)}
              disabled={!input.trim() || isStreaming || generating}
              style={{ flexShrink: 0, padding: '10px 14px' }}>
              <Send size={16} />
            </button>
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
            AI has context of your real financial data. Responses are personalized to you.
          </p>
        </div>
      </div>

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 0.3; transform: scale(0.8); } 50% { opacity: 1; transform: scale(1); } }
      `}</style>
    </div>
  );
};
