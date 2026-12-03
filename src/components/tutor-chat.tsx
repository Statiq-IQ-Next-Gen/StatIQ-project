"use client";

import React, { useState, useEffect, useRef } from "react";
import { Send, Book, Sparkles, MessageSquare, Plus, Trash2, Check, Copy } from "lucide-react";
import { useTranslation } from "@/components/language/language-provider";
import katex from "katex";

type Message = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  sources?: any[];
  engineLabel?: string;
  provider?: string;
  failoverOccurred?: boolean;
  failoverReason?: string;
  grounded?: boolean;
  sourceStatus?: "general" | "grounded" | "retrieved_unverified";
  completionStatus?: "complete" | "incomplete" | "unknown";
  continuationDepth?: number;
  isContinuation?: boolean;
};

type Conversation = {
  id: string;
  title: string;
  updatedAt: string;
};

// KaTeX Math Renderer for formulas
const renderMathFormula = (math: string, displayMode: boolean = false, key?: string | number) => {
  try {
    let cleanMath = math.trim();
    if (cleanMath.startsWith('\\[') && cleanMath.endsWith('\\]')) {
      cleanMath = cleanMath.slice(2, -2).trim();
    } else if (cleanMath.startsWith('$$') && cleanMath.endsWith('$$')) {
      cleanMath = cleanMath.slice(2, -2).trim();
    } else if (cleanMath.startsWith('\\(') && cleanMath.endsWith('\\)')) {
      cleanMath = cleanMath.slice(2, -2).trim();
    } else if (cleanMath.startsWith('$') && cleanMath.endsWith('$') && cleanMath.length > 2) {
      cleanMath = cleanMath.slice(1, -1).trim();
    }

    const html = katex.renderToString(cleanMath, {
      displayMode,
      throwOnError: false,
      output: "htmlAndMathml",
    });

    if (displayMode) {
      return (
        <div
          key={key}
          className="my-4 overflow-x-auto max-w-full py-4 px-6 rounded-2xl bg-surface-container-high/60 border border-primary-container/30 text-center shadow-md backdrop-blur-sm"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }

    return (
      <span
        key={key}
        className="inline-block px-1 text-on-surface align-middle"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  } catch {
    return <code key={key} className="font-mono text-xs text-primary">{math}</code>;
  }
};

// Inline markdown formatter (math, bold, code, links, italics)
const renderInline = (text: string): React.ReactNode => {
  const mathParts = text.split(/(\\\([\s\S]*?\\\)|(?<!\$)\$(?!\$)[\s\S]+?(?<!\$)\$(?!\$))/g);

  return mathParts.map((mPart, mIdx) => {
    if (
      (mPart.startsWith('\\(') && mPart.endsWith('\\)')) ||
      (mPart.startsWith('$') && mPart.endsWith('$') && mPart.length > 2)
    ) {
      return renderMathFormula(mPart, false, `math-${mIdx}`);
    }

    const codeParts = mPart.split(/(`[^`]+`)/g);

    return codeParts.map((part, i) => {
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code
            key={`${mIdx}-${i}`}
            className="font-mono text-xs px-1.5 py-0.5 rounded-md bg-primary-container/15 text-primary border border-primary-container/30 font-semibold"
          >
            {part.slice(1, -1)}
          </code>
        );
      }

      const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
      return boldParts.map((bPart, j) => {
        if (bPart.startsWith('**') && bPart.endsWith('**')) {
          return (
            <strong key={`${mIdx}-${i}-${j}`} className="font-bold text-on-surface">
              {bPart.slice(2, -2)}
            </strong>
          );
        }

        const italicParts = bPart.split(/(\*[^*]+\*)/g);
        return italicParts.map((iPart, k) => {
          if (iPart.startsWith('*') && iPart.endsWith('*') && iPart.length > 2) {
            return (
              <em key={`${mIdx}-${i}-${j}-${k}`} className="italic text-on-surface-variant">
                {iPart.slice(1, -1)}
              </em>
            );
          }
          return <span key={`${mIdx}-${i}-${j}-${k}`}>{iPart}</span>;
        });
      });
    });
  });
};

// Markdown Table Parser
const parseTable = (lines: string[], keyPrefix: string | number) => {
  const tableRows = lines
    .map((l) => l.trim())
    .filter((l) => l.startsWith('|') && l.endsWith('|'))
    .map((l) =>
      l
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim())
    );

  if (tableRows.length < 2) return null;

  const isDivider = (row: string[]) => row.every((c) => /^:?-+:?$/.test(c));
  const header = tableRows[0];
  const rows = tableRows.slice(1).filter((row) => !isDivider(row));

  return (
    <div key={keyPrefix} className="my-4 overflow-hidden rounded-2xl border border-outline-variant/30 bg-surface-container-high/40 shadow-sm w-full">
      <div className="overflow-x-auto max-w-full">
        <table className="w-full text-left text-xs border-collapse min-w-full">
          <thead className="bg-surface-container-highest/90 border-b border-outline-variant/30">
            <tr>
              {header.map((h, hIdx) => (
                <th key={hIdx} className="py-3 px-4 font-bold text-on-surface uppercase font-label-caps text-[11px] tracking-wider whitespace-nowrap">
                  {renderInline(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/15 text-on-surface-variant">
            {rows.map((r, rIdx) => (
              <tr key={rIdx} className="hover:bg-surface-container-high/60 transition-colors">
                {r.map((cell, cIdx) => (
                  <td key={cIdx} className="py-3 px-4 leading-relaxed font-sans">
                    {renderInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Full Rich Markdown & Math Parser
const renderMarkdown = (content: string) => {
  const blockMathRegex = /(\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/g;
  const mathBlockParts = content.split(blockMathRegex);

  return mathBlockParts.map((section, sIdx) => {
    if (
      (section.startsWith('\\[') && section.endsWith('\\]')) ||
      (section.startsWith('$$') && section.endsWith('$$'))
    ) {
      return renderMathFormula(section, true, `block-math-${sIdx}`);
    }

    const codeBlockRegex = /(```[\s\S]*?```)/g;
    const parts = section.split(codeBlockRegex);

    return parts.map((part, index) => {
      if (part.startsWith('```')) {
        const firstLineEnd = part.indexOf('\n');
        const lang = part.slice(3, firstLineEnd).trim();
        const code = part.slice(firstLineEnd + 1, -3).trim();

        return (
          <div key={`code-${sIdx}-${index}`} className="my-4 rounded-2xl overflow-hidden border border-outline-variant/30 bg-[#12141a] text-slate-200 shadow-md w-full" dir="ltr">
            {lang && (
              <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-white/5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                <span>{lang}</span>
              </div>
            )}
            <pre className="p-4 overflow-x-auto max-w-full text-xs font-mono leading-relaxed selection:bg-primary/30">
              <code>{code}</code>
            </pre>
          </div>
        );
      }

      const blocks = part.split(/\n\n+/);

      return (
        <div key={`text-${sIdx}-${index}`} className="space-y-3.5 w-full">
          {blocks.map((block, bIdx) => {
            const rawLines = block.split('\n').map((l) => l.trimEnd());
            const trimmedBlock = block.trim();

            if (!trimmedBlock) return null;

            const isTable = rawLines.length >= 2 && rawLines.every((l) => l.trim().startsWith('|') && l.trim().endsWith('|'));
            if (isTable) {
              const parsed = parseTable(rawLines, `${sIdx}-${index}-${bIdx}`);
              if (parsed) return parsed;
            }

            if (/^(\*\*\*|---|___|• ---)$/.test(trimmedBlock)) {
              return <hr key={bIdx} className="my-4 border-t border-outline-variant/30" />;
            }

            if (trimmedBlock.startsWith('#### ')) {
              return (
                <h4 key={bIdx} className="font-display font-bold text-sm text-on-surface mt-3 mb-1 text-primary-container">
                  {renderInline(trimmedBlock.replace(/^####\s+/, ''))}
                </h4>
              );
            }
            if (trimmedBlock.startsWith('### ')) {
              return (
                <h3 key={bIdx} className="font-display font-bold text-base md:text-lg text-on-surface mt-4 mb-1.5 flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-primary-container rounded-full shrink-0" />
                  {renderInline(trimmedBlock.replace(/^###\s+/, ''))}
                </h3>
              );
            }
            if (trimmedBlock.startsWith('## ')) {
              return (
                <div key={bIdx} className="mt-5 mb-2 pb-1.5 border-b border-outline-variant/30">
                  <h2 className="font-display font-bold text-lg md:text-xl text-on-surface flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary-container shrink-0" />
                    {renderInline(trimmedBlock.replace(/^##\s+/, ''))}
                  </h2>
                </div>
              );
            }
            if (trimmedBlock.startsWith('# ')) {
              return (
                <h1 key={bIdx} className="font-display font-bold text-xl md:text-2xl text-on-surface mt-5 mb-2 pb-2 border-b border-primary/20">
                  {renderInline(trimmedBlock.replace(/^#\s+/, ''))}
                </h1>
              );
            }

            if (rawLines.every((l) => l.trim().startsWith('>'))) {
              return (
                <blockquote key={bIdx} className="border-l-4 border-primary-container/80 pl-4 py-2 my-2 bg-primary-container/5 rounded-r-xl text-sm italic text-on-surface-variant">
                  {rawLines.map((l, lIdx) => (
                    <p key={lIdx}>{renderInline(l.replace(/^>\s*/, ''))}</p>
                  ))}
                </blockquote>
              );
            }

            if (rawLines.every((l) => /^\d+\.\s+/.test(l.trim()))) {
              return (
                <ol key={bIdx} className="space-y-2.5 my-3 pl-1">
                  {rawLines.map((l, lIdx) => {
                    const match = l.trim().match(/^(\d+)\.\s+(.*)$/);
                    const num = match ? match[1] : String(lIdx + 1);
                    const itemText = match ? match[2] : l;

                    return (
                      <li key={lIdx} className="flex items-start gap-3 text-sm text-on-surface-variant leading-relaxed">
                        <span className="w-5 h-5 rounded-full bg-primary-container/20 text-primary-container text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 border border-primary-container/30">
                          {num}
                        </span>
                        <div className="flex-1 min-w-0">{renderInline(itemText)}</div>
                      </li>
                    );
                  })}
                </ol>
              );
            }

            if (rawLines.every((l) => /^[-*•]\s+/.test(l.trim()))) {
              return (
                <ul key={bIdx} className="space-y-2 my-3 pl-1">
                  {rawLines.map((l, lIdx) => {
                    const itemText = l.trim().replace(/^[-*•]\s+/, '');
                    return (
                      <li key={lIdx} className="flex items-start gap-2.5 text-sm text-on-surface-variant leading-relaxed">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary-container shrink-0 mt-2 shadow-[0_0_8px_rgba(57,255,20,0.4)]" />
                        <div className="flex-1 min-w-0">{renderInline(itemText)}</div>
                      </li>
                    );
                  })}
                </ul>
              );
            }

            return (
              <p key={bIdx} className="text-sm md:text-[15px] leading-relaxed text-on-surface-variant break-words">
                {renderInline(trimmedBlock)}
              </p>
            );
          })}
        </div>
      );
    });
  });
};

export function TutorChat() {
  const { t, currentLanguage, translateDynamic } = useTranslation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const bottomRef = useRef<HTMLDivElement>(null);

  const LS_CONV_KEY = "statiq_ai_tutor_convs_v2";
  const LS_ACTIVE_KEY = "statiq_ai_tutor_active_id_v2";

  useEffect(() => {
    // 1. Instant load from localStorage
    try {
      const savedConvs = localStorage.getItem(LS_CONV_KEY);
      const savedActive = localStorage.getItem(LS_ACTIVE_KEY);
      if (savedConvs) {
        const parsed = JSON.parse(savedConvs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setConversations(parsed);
          const activeToLoad = savedActive || parsed[0].id;
          setActiveConvId(activeToLoad);
          const savedMsgs = localStorage.getItem(`statiq_msgs_${activeToLoad}`);
          if (savedMsgs) {
            setMessages(JSON.parse(savedMsgs));
          }
        }
      }
    } catch (e) {}

    // 2. Sync with server
    fetchConversations();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  async function fetchConversations() {
    try {
      const res = await fetch("/api/ai/tutor/conversations");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.conversations)) {
          setConversations(data.conversations);
          try {
            localStorage.setItem(LS_CONV_KEY, JSON.stringify(data.conversations));
          } catch {}
        }
      }
    } catch (e) {}
  }

  async function loadConversation(id: string) {
    setActiveConvId(id);
    try {
      localStorage.setItem(LS_ACTIVE_KEY, id);
      const localMsgs = localStorage.getItem(`statiq_msgs_${id}`);
      if (localMsgs) {
        setMessages(JSON.parse(localMsgs));
      }
    } catch {}

    try {
      const res = await fetch(`/api/ai/tutor/conversations/${id}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
          try {
            localStorage.setItem(`statiq_msgs_${id}`, JSON.stringify(data.messages));
          } catch {}
        }
      }
    } catch (e) {}
  }

  async function deleteConversation(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    try {
      await fetch(`/api/ai/tutor/conversations/${id}`, { method: "DELETE" });
    } catch (e) {}

    const updated = conversations.filter(c => c.id !== id);
    setConversations(updated);
    try {
      localStorage.setItem(LS_CONV_KEY, JSON.stringify(updated));
      localStorage.removeItem(`statiq_msgs_${id}`);
    } catch {}

    if (activeConvId === id) {
      if (updated.length > 0) {
        loadConversation(updated[0].id);
      } else {
        startNewChat();
      }
    }
  }

  async function clearAllChats() {
    try {
      await fetch("/api/ai/tutor/conversations", { method: "DELETE" });
    } catch (e) {}

    setConversations([]);
    setMessages([]);
    setActiveConvId(null);
    setInput("");

    try {
      localStorage.removeItem(LS_CONV_KEY);
      localStorage.removeItem(LS_ACTIVE_KEY);
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith("statiq_msgs_") || k.startsWith("statiq_ai_tutor_"))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }

  function startNewChat() {
    const newId = `conv-${Date.now()}`;
    setActiveConvId(newId);
    setMessages([]);
    setInput("");
    try {
      localStorage.setItem(LS_ACTIVE_KEY, newId);
    } catch {}
  }

  async function ask(e?: React.FormEvent, presetQuestion?: string, continueResponse = false) {
    if (e) e.preventDefault();
    const q = continueResponse ? "Continue the previous response" : (presetQuestion || input);
    if (!continueResponse && !q.trim()) return;

    const tempUserMsg: Message = { id: `usr-${Date.now()}`, role: "user", content: q };
    const currentMsgs = continueResponse ? messages : [...messages, tempUserMsg];
    setMessages(currentMsgs);
    setInput("");
    setPending(true);

    const currentConvId = activeConvId || `conv-${Date.now()}`;
    if (!activeConvId) {
      setActiveConvId(currentConvId);
      try {
        localStorage.setItem(LS_ACTIVE_KEY, currentConvId);
      } catch {}
    }

    try {
      const historyPayload = messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/ai/tutor/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          conversationId: currentConvId, 
          message: q,
          continueResponse,
          history: historyPayload
        }),
      });
      const data = await res.json();
      
      if (data.message) {
        let aiContent = data.message.content;
        if (currentLanguage.code !== "en") {
          aiContent = await translateDynamic(aiContent, currentLanguage.code);
        }
        
        const assistantMsg: Message = { 
          ...data.message, 
          content: aiContent,
          engineLabel: data.message.engineLabel,
          provider: data.message.provider,
          failoverOccurred: data.message.failoverOccurred,
          failoverReason: data.message.failoverReason,
        };
        const finalMessages = [...messages, ...(continueResponse ? [] : [tempUserMsg]), assistantMsg];
        setMessages(finalMessages);

        // Update localStorage
        try {
          localStorage.setItem(`statiq_msgs_${currentConvId}`, JSON.stringify(finalMessages));
          
          // Update conversation list title
          const newTitle = q.length > 35 ? q.slice(0, 32) + "..." : q;
          setConversations(prev => {
            const exists = prev.some(c => c.id === currentConvId);
            let updatedList: Conversation[];
            if (exists) {
              updatedList = prev.map(c => c.id === currentConvId ? { ...c, title: newTitle, updatedAt: new Date().toISOString() } : c);
            } else {
              updatedList = [{ id: currentConvId, title: newTitle, updatedAt: new Date().toISOString() }, ...prev];
            }
            localStorage.setItem(LS_CONV_KEY, JSON.stringify(updatedList));
            return updatedList;
          });
        } catch {}
      } else if (data.error) {
        setMessages((prev) => [
          ...prev,
          { id: `err-${Date.now()}`, role: "assistant", content: `**Notice:** ${data.error}` },
        ]);
      }
      fetchConversations();
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { id: `err-${Date.now()}`, role: "assistant", content: "**Notice:** The AI Tutor is temporarily unavailable. Please try again shortly." },
      ]);
    } finally {
      setPending(false);
    }
  }

  function copyText(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const suggestedQuestions = [
    "What is the best course for me to start learning MoSPI statistics?",
    "How is Wholesale Price Index (WPI) calculated with Laspeyres formula?",
    "Explain PLFS sampling design, FSUs, and multiplier weights.",
    "How do Laspeyres and Paasche index formulas differ in national accounts?",
    "How to load and filter survey microdata using Python & Pandas?",
  ];

  return (
    <div className="flex flex-col md:flex-row w-full h-[78vh] min-h-[650px] border border-outline-variant/30 rounded-3xl overflow-hidden shadow-sm glass-panel">
      
      {/* Sidebar */}
      <div className="w-full md:w-64 lg:w-72 border-b md:border-b-0 md:border-r border-outline-variant/30 flex flex-col bg-surface-container-lowest/50 shrink-0">
        <div className="p-4 border-b border-outline-variant/30 space-y-2">
          <p role="status" className="px-2 text-[11px] text-on-surface-variant">
            Self-hosted Qwen: {pending ? "starting or generating…" : "starts only when you send a message"}
          </p>
          <button
            onClick={startNewChat}
            className="w-full py-3 px-4 rounded-2xl bg-primary-container/20 hover:bg-primary-container/30 border border-primary-container/50 text-primary-container flex items-center justify-center gap-2.5 font-bold font-label-caps text-xs tracking-wider transition-all shadow-[0_0_15px_rgba(57,255,20,0.12)] hover:shadow-[0_0_25px_rgba(57,255,20,0.22)] group"
          >
            <Plus className="w-4 h-4 transition-transform group-hover:rotate-90 duration-200" />
            {t("tutor.newChat", "New Chat")}
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-3 space-y-1 custom-scrollbar">
          <div className="flex items-center justify-between px-2 py-2">
            <p className="text-xs font-label-caps text-on-surface-variant/50">
              {t("learner.recentActivity", "Recent Conversations")}
            </p>
            {conversations.length > 0 && (
              <button
                onClick={clearAllChats}
                className="text-[10px] font-label-caps text-on-surface-variant/70 hover:text-red-400 flex items-center gap-1 transition-colors px-1.5 py-0.5 rounded hover:bg-surface-container"
                title="Clear all conversations"
              >
                <Trash2 className="w-3 h-3" />
                Clear All
              </button>
            )}
          </div>

          {conversations.length === 0 ? (
            <p className="text-sm text-on-surface-variant px-2 italic">{t("common.noData", "No previous chats.")}</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => loadConversation(conv.id)}
                className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors ${
                  activeConvId === conv.id ? "bg-surface-container border-l-2 border-primary-container" : "hover:bg-surface-container-low"
                }`}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <MessageSquare className={`w-4 h-4 flex-shrink-0 ${activeConvId === conv.id ? "text-primary-container" : "text-on-surface-variant"}`} />
                  <span className={`text-sm truncate ${activeConvId === conv.id ? "text-on-surface font-medium" : "text-on-surface-variant"}`}>
                    {conv.title}
                  </span>
                </div>
                <button
                  onClick={(e) => deleteConversation(conv.id, e)}
                  className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity p-1 rounded-md hover:bg-surface-container-high"
                  title="Delete"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface-container-lowest/30 overflow-hidden">
        
        {/* Dual AI Engine Top Status Bar */}
        <div className="px-6 py-2.5 bg-surface-container-high/80 border-b border-outline-variant/30 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-label-caps font-bold text-on-surface text-[11px]">
              {t("nav.aiTutor", "AI TUTOR")}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[10px] font-label-caps text-on-surface-variant">
            <button
              onClick={startNewChat}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-primary-container hover:bg-primary-container/10 transition-colors font-bold"
            >
              <Plus className="w-3 h-3" />
              {t("tutor.newChat", "New Chat")}
            </button>

            {messages.length > 0 && (
              <button
                onClick={clearAllChats}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/30 text-on-surface-variant hover:text-red-400 transition-colors"
                title="Clear all conversations"
              >
                <Trash2 className="w-3 h-3" />
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6 overflow-x-hidden custom-scrollbar">
          {messages.length === 0 && !pending && (
            <div className="flex flex-col items-center justify-center h-full max-w-2xl mx-auto text-center animate-fade-up py-8 px-4">
              <div className="w-16 h-16 rounded-2xl bg-primary-container/10 flex items-center justify-center mb-6 border border-primary-container/30 shadow-[0_0_25px_rgba(57,255,20,0.15)]">
                <Sparkles className="w-8 h-8 text-primary-container" />
              </div>
              <h2 className="text-2xl md:text-3xl font-display font-bold text-on-surface mb-2">
                {t("tutor.title", "StatIQ AI Statistical Tutor")}
              </h2>
              <p className="text-on-surface-variant mb-8 leading-relaxed text-sm md:text-base">
                {t("tutor.subtitle", "Grounded in official MoSPI methodologies, Sunbird Courses, National Accounts, and Sampling Theory.")}
              </p>
              
              <div className="w-full grid gap-3 sm:grid-cols-2">
                {suggestedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => ask(undefined, q)}
                    className="text-left p-4 rounded-2xl bg-surface-container-high/40 border border-outline-variant/30 hover:border-primary-container/50 hover:bg-surface-container transition-all text-xs md:text-sm text-on-surface group shadow-sm"
                  >
                    <span className="block text-primary-container mb-1.5 opacity-70 group-hover:opacity-100 transition-opacity">
                      <MessageSquare className="w-4 h-4" />
                    </span>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, idx) => (
            <div key={msg.id || idx} className={`flex w-full animate-fade-up ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "user" ? (
                <div className="max-w-[85%] sm:max-w-[75%] md:max-w-[65%] bg-surface-container-high border border-primary-container/30 text-on-surface p-4 sm:p-5 rounded-3xl rounded-tr-sm shadow-sm break-words">
                  <div className="flex items-center gap-1.5 mb-1.5 opacity-80">
                    <span className="w-4 h-4 rounded-full bg-primary-container/20 text-primary-container flex items-center justify-center text-[9px] font-bold">
                      U
                    </span>
                    <span className="text-[10px] font-label-caps uppercase font-bold text-primary-container tracking-wider">
                      You
                    </span>
                  </div>
                  <p className="text-sm md:text-[15px] text-on-surface leading-relaxed whitespace-pre-wrap font-sans">
                    {msg.content}
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-full rounded-3xl bg-surface-container-low/90 border border-outline-variant/40 p-5 sm:p-6 md:p-8 rounded-tl-sm text-on-surface shadow-md break-words overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4 border-b border-outline-variant/25 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="w-6 h-6 rounded-lg bg-primary-container/20 text-primary-container flex items-center justify-center border border-primary-container/30 shrink-0">
                        <Sparkles className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-xs font-label-caps text-primary-container font-bold tracking-wider">
                        STATIQ AI LOCAL TUTOR
                      </span>

                      {/* Engine Label Badge */}
                      {msg.engineLabel && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-container-high border border-outline-variant/30 text-on-surface-variant flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          {msg.engineLabel}
                        </span>
                      )}
                      {msg.sourceStatus && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-outline-variant/30 bg-surface-container-high text-on-surface-variant">
                          {msg.sourceStatus === "grounded" ? "Grounded in retrieved documents" : msg.sourceStatus === "retrieved_unverified" ? "Retrieved context not verified" : "General educational guidance"}
                        </span>
                      )}
                      {msg.completionStatus === "unknown" && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-on-surface-variant">
                          Completion status not verified
                        </span>
                      )}
                      {msg.isContinuation && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full border border-outline-variant/30 bg-surface-container-high text-on-surface-variant">Continuation</span>
                      )}
                    </div>

                    <button
                      onClick={() => copyText(msg.content, msg.id)}
                      className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-lg transition-colors border border-outline-variant/30 bg-surface-container-high flex items-center gap-1.5 px-2.5 text-[10px] font-label-caps shrink-0"
                      title="Copy response"
                    >
                      {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === msg.id ? "COPIED" : "COPY"}
                    </button>
                  </div>
                  
                  <div className="font-sans leading-relaxed text-on-surface w-full">
                    {renderMarkdown(msg.content)}
                  </div>

                  {msg.completionStatus === "incomplete" && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-on-surface">
                      <span role="status">This answer reached the generation limit and may be incomplete.</span>
                      {(msg.continuationDepth ?? 0) < 2 && (
                        <button type="button" disabled={pending} onClick={() => ask(undefined, undefined, true)} className="rounded-lg border border-amber-500/50 px-3 py-1.5 font-semibold hover:bg-amber-500/10 disabled:opacity-50">
                          Continue generating
                        </button>
                      )}
                    </div>
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-outline-variant/20 space-y-2">
                      <p className="text-[10px] font-label-caps font-bold text-on-surface-variant flex items-center gap-1.5 tracking-wider uppercase">
                        <Book className="w-3.5 h-3.5 text-primary-container" />
                        VERIFIED STATISTICAL SOURCES
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {msg.sources.map((s: any, i: number) => (
                          <div key={i} className="px-3 py-1 bg-surface-container-high rounded-lg border border-outline-variant/30 text-[11px] font-medium text-on-surface-variant" title={s.excerpt}>
                            {s.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {pending && (
            <div className="flex justify-start animate-fade-up w-full">
              <div className="bg-surface-container-low rounded-3xl rounded-tl-sm p-5 border border-outline-variant/30 shadow-sm flex items-center gap-3">
                 <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-primary-container animate-bounce" style={{ animationDelay: "0ms" }}></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-primary-container animate-bounce" style={{ animationDelay: "150ms" }}></span>
                    <span className="w-2.5 h-2.5 rounded-full bg-primary-container animate-bounce" style={{ animationDelay: "300ms" }}></span>
                 </div>
                 <span className="text-sm font-medium text-on-surface-variant">
                   {t("tutor.typing", "StatIQ AI is synthesizing official statistical data...")}
                 </span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Area */}
        <div className="p-4 md:p-6 bg-surface-container-lowest/80 backdrop-blur-md border-t border-outline-variant/30 shrink-0">
          <form onSubmit={ask} className="relative flex items-end gap-3 max-w-5xl mx-auto w-full">
            <textarea
              className="flex-1 bg-surface-container-high/60 border border-outline-variant/40 rounded-2xl resize-none py-3.5 px-5 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/15 transition-all min-h-[52px] max-h-[200px] font-sans"
              value={input}
              rows={input.split('\n').length > 1 ? Math.min(input.split('\n').length, 6) : 1}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t("tutor.placeholder", "Ask anything about statistical surveys, CPI, GDP calculation, or sampling methodology...")}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  ask(e);
                }
              }}
            />
            <button 
              type="submit"
              disabled={pending || !input.trim()}
              className="w-12 h-[52px] shrink-0 rounded-xl glow-button text-black flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg mb-0 border border-primary/20" 
            >
              <Send className="w-5 h-5" />
            </button>
          </form>
          <div className="text-center mt-3">
            <span className="text-[10px] text-on-surface-variant/70 font-label-caps">
              {t("tutor.aiDisclaimer", "StatIQ AI provides guidance grounded in official Indian statistical standards.")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
