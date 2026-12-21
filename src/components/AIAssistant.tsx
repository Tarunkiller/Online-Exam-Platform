import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

const roleDetails = {
  student: {
    title: 'Study & Practice Assistant',
    description: 'Practice concepts, get explanations, and build revision plans outside active exams.',
    suggestions: ['Explain a difficult concept', 'Create a practice quiz', 'Help me make a revision plan'],
  },
  instructor: {
    title: 'Instructor Assistant',
    description: 'Draft practice questions, rubrics, lesson materials, and clear exam instructions.',
    suggestions: ['Draft a practice question', 'Improve a grading rubric', 'Create lesson objectives'],
  },
  super_admin: {
    title: 'Platform Admin Assistant',
    description: 'Get guidance on platform workflows, troubleshooting, policies, and communications.',
    suggestions: ['Explain the account approval flow', 'Help troubleshoot an email issue', 'Draft a user announcement'],
  },
};

export const AIAssistant: React.FC = () => {
  const { role } = useAuth();
  const details = role ? roleDetails[role] : roleDetails.student;
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conversationRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    conversationRef.current?.scrollTo({
      top: conversationRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const sendMessage = async (event?: FormEvent, prompt = input) => {
    event?.preventDefault();
    const text = prompt.trim();
    if (!text || loading) return;

    const previousMessages = messages;
    const nextMessages: ChatMessage[] = [
      ...previousMessages,
      { role: 'user' as const, content: text },
    ].slice(-12);
    setMessages(nextMessages);
    setInput('');
    setError(null);
    setLoading(true);
    try {
      const response = await api.chatWithAssistant(nextMessages);
      setMessages([
        ...nextMessages,
        { role: 'assistant' as const, content: response.reply },
      ].slice(-12));
    } catch (requestError) {
      setMessages(previousMessages);
      setInput(text);
      setError(requestError instanceof Error ? requestError.message : 'The assistant could not respond.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 sm:bottom-7 sm:right-7">
      {isOpen && (
        <section
          aria-label="AI assistant chat"
          className="mb-4 flex flex-col overflow-hidden rounded-3xl border border-indigo-300/20 bg-slate-950/95 shadow-2xl shadow-indigo-950/50 backdrop-blur-xl animate-fadeIn"
          style={{
            width: 'min(24rem, calc(100vw - 2rem))',
            height: 'min(42rem, calc(100dvh - 7rem))',
          }}
        >
          <header className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-indigo-600/20 to-violet-500/10 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10 text-2xl">
                🤖
                <Sparkles className="absolute -right-1 -top-1 h-4 w-4 text-amber-300" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-white">{details.title}</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Awake and ready to help
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close AI assistant"
              className="ml-2 rounded-xl p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div
            ref={conversationRef}
            aria-live="polite"
            className="flex-1 space-y-3 overflow-y-auto p-4"
          >
            {messages.length === 0 ? (
              <div className="flex min-h-full flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-3xl">
                  🤖
                </div>
                <h3 className="text-base font-semibold text-white">Hey, I’m ready!</h3>
                <p className="mb-5 mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                  {details.description}
                </p>
                <div className="flex flex-col gap-2">
                  {details.suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void sendMessage(undefined, suggestion)}
                      disabled={loading}
                      className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-left text-xs font-medium text-slate-200 transition hover:border-indigo-400/50 hover:bg-slate-800 disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex gap-2 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {message.role === 'assistant' && (
                    <div className="mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-xs leading-relaxed ${
                      message.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-700 bg-slate-900 text-slate-100'
                    }`}
                  >
                    {message.content}
                  </div>
                  {message.role === 'user' && (
                    <div className="mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
                      <UserRound className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Bot className="h-4 w-4 animate-pulse text-indigo-300" />
                Getting ready with an answer…
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="mx-3 mb-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </p>
          )}

          <form onSubmit={(event) => void sendMessage(event)} className="border-t border-slate-800 p-3">
            <p className={`mb-2 text-[10px] leading-relaxed ${role === 'student' ? 'text-amber-300' : 'text-slate-400'}`}>
              {role === 'student'
                ? 'For practice outside exams. Avoid sharing passwords or sensitive information.'
                : 'Avoid sharing passwords or sensitive student information.'}
            </p>
            <div className="flex items-end gap-2 rounded-2xl border border-slate-700 bg-slate-900 p-2 focus-within:border-indigo-500/60">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                maxLength={4000}
                rows={1}
                placeholder="Ask me anything…"
                aria-label="Message the AI assistant"
                className="max-h-28 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-sm text-white outline-none placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="rounded-xl bg-indigo-600 p-2.5 text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-1.5 flex justify-between text-[10px] text-slate-500">
              <span>Chat stays in this page only</span>
              <span>{input.length}/4000</span>
            </div>
          </form>
        </section>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? 'Close AI assistant' : 'Wake AI assistant'}
        aria-expanded={isOpen}
        className={`group relative ml-auto flex h-16 w-16 items-center justify-center rounded-full border shadow-xl transition duration-300 hover:-translate-y-1 hover:scale-105 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-400/40 ${
          isOpen
            ? 'border-indigo-300/30 bg-indigo-600 text-white shadow-indigo-950/40'
            : 'border-indigo-300/30 bg-gradient-to-br from-indigo-500 to-violet-700 text-white shadow-indigo-950/50'
        }`}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <span className="text-3xl leading-none" aria-hidden="true">😴</span>
            <span className="absolute -right-1 -top-1 rounded-full border border-slate-900 bg-slate-800 px-1.5 py-0.5 text-[9px] font-bold text-indigo-200">
              zZ
            </span>
            <span className="pointer-events-none absolute bottom-1 right-[3.1rem] whitespace-nowrap rounded-full border border-slate-700 bg-slate-900/95 px-3 py-1.5 text-[11px] font-semibold text-slate-200 opacity-0 shadow-lg transition group-hover:opacity-100 group-focus-visible:opacity-100">
              Tap to wake me
            </span>
          </>
        )}
      </button>
    </div>
  );
};
