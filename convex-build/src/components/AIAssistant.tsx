import { useState, useRef, useEffect } from "react";
import {
  Bot, Send, X, Minimize2, Maximize2, Sparkles, RotateCcw,
  Zap, ChevronDown,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useAuth } from "@/contexts/AuthContext";

// ─── Quick prompts per role ───────────────────────────────────────────────────

const QUICK_PROMPTS_BY_ROLE: Record<string, string[]> = {
  manager: [
    "What jobs are scheduled this week?",
    "Show all pending time-off requests",
    "List customers with overdue jobs",
    "What's our total revenue this month?",
    "Create a job for Harbor View today",
    "Which techs are available right now?",
    "Show high-priority jobs needing attention",
    "List all open service requests",
  ],
  admin: [
    "What jobs are scheduled this week?",
    "Show all pending time-off requests",
    "List customers with overdue jobs",
    "Create a job for Harbor View today",
    "Which techs are available right now?",
    "Show high-priority jobs needing attention",
    "List all open service requests",
    "What's our total revenue this month?",
  ],
  supervisor: [
    "Show today's job schedule",
    "Which techs are on jobs right now?",
    "List all in-progress jobs",
    "Show pending service requests",
    "Are there any overdue jobs?",
    "List all jobs scheduled this week",
  ],
  technician: [
    "Show my jobs for today",
    "Show my upcoming schedule",
    "Request a shop day for tomorrow",
    "Mark my current job as complete",
    "What jobs do I have this week?",
    "Request vacation time",
  ],
  customer: [
    "When is my next inspection?",
    "Show my open invoices",
    "Request an extinguisher inspection",
    "What jobs have been completed?",
    "Submit a service request",
    "Check my service request status",
  ],
};

const DEFAULT_PROMPTS = [
  "What can you help me with?",
  "Show me today's schedule",
  "List available services",
];

// ─── Types ────────────────────────────────────────────────────────────────────

interface Message {
  role: "user" | "assistant";
  content: string;
  id: string;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ThinkingIndicator() {
  const [frame, setFrame] = useState(0);
  const frames = ["Thinking", "Thinking.", "Thinking..", "Thinking..."];
  useEffect(() => {
    const t = setInterval(() => setFrame(f => (f + 1) % frames.length), 450);
    return () => clearInterval(t);
  }, [frames.length]);
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground italic px-1 py-0.5">
      <Sparkles className="size-3 text-primary animate-pulse shrink-0" />
      <span>{frames[frame]}</span>
    </div>
  );
}

function MsgBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-3`}>
      {!isUser && (
        <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center mr-2 shrink-0 mt-0.5">
          <Bot className="size-4 text-primary" />
        </div>
      )}
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words
          ${isUser
            ? "bg-primary text-primary-foreground rounded-tr-sm"
            : "bg-muted rounded-tl-sm text-foreground"
          }`}
      >
        {msg.content}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function AIAssistant() {
  const { user } = useAuth();
  const [open, setOpen]               = useState(false);
  const [minimized, setMinimized]     = useState(false);
  const [messages, setMessages]       = useState<Message[]>([]);
  const [input, setInput]             = useState("");
  const [loading, setLoading]         = useState(false);
  const [showQuickPrompts, setShowQuickPrompts] = useState(true);
  const [conversationId, setConversationId]     = useState<Id<"conversations"> | null>(() => {
    try { return (localStorage.getItem("tfp-ai-conv-id") as Id<"conversations"> | null); } catch { return null; }
  });

  const bottomRef    = useRef<HTMLDivElement>(null);
  const inputRef     = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const createConversation = useMutation(api.ai.createConversation);
  const chatAction         = useAction(api.ai.chat);

  const role      = user?.role ?? "technician";
  const firstName = user?.name ? user.name.split(" ")[0] : null;

  // Load persisted messages from Convex when there's a saved conversation
  const convexMessages = useQuery(
    api.ai.getMessages,
    conversationId ? { conversationId } : "skip",
  );

  // Repopulate local message list from Convex whenever the widget opens
  // and the local list is empty but history exists in the DB
  useEffect(() => {
    if (!open || !convexMessages || messages.length > 0) return;
    const hydrated: Message[] = convexMessages.map((m: any) => ({
      role:    m.role as "user" | "assistant",
      content: m.content,
      id:      m._id,
    }));
    if (hydrated.length > 0) {
      setMessages(hydrated);
      setShowQuickPrompts(false);
    }
  }, [open, convexMessages]);

  // Auto-scroll on new messages or while loading
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Focus input when opened
  useEffect(() => {
    if (open && !minimized) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [open, minimized]);

  // Close on outside click — desktop only
  useEffect(() => {
    if (!open) return;
    function onMouseDown(e: MouseEvent) {
      if (window.innerWidth < 640) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, [open]);

  // Lock body scroll on mobile when open
  useEffect(() => {
    if (open && window.innerWidth < 640) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  async function sendMessage(text: string) {
    if (!text.trim() || loading) return;

    const userMsg: Message = { role: "user", content: text.trim(), id: crypto.randomUUID() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setShowQuickPrompts(false);

    try {
      // Lazily create conversation on first message
      let convId = conversationId;
      if (!convId) {
        convId = await createConversation({
          title: text.trim().slice(0, 60),
          ownerRole: role,
        });
        setConversationId(convId);
        try { if (convId) localStorage.setItem("tfp-ai-conv-id", String(convId)); } catch {}
      }

      // Call the full agentic Convex action (GPT-4o + tools + history)
      const orgId = (user as any)?.organizationId ?? undefined;
      const response = await chatAction({
        conversationId: convId,
        userMessage:    text.trim(),
        userRole:       role,
        userId:         user?.id ?? "",
        userName:       user?.name ?? "User",
        organizationId: orgId,
      });

      setMessages(prev => [
        ...prev,
        {
          role:    "assistant",
          content: response || "I couldn't generate a response — please try again.",
          id:      crypto.randomUUID(),
        },
      ]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setMessages(prev => [
        ...prev,
        { role: "assistant", content: `⚠️ ${errMsg}`, id: crypto.randomUUID() },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function resetConversation() {
    setMessages([]);
    setConversationId(null);
    setShowQuickPrompts(true);
    try { localStorage.removeItem("tfp-ai-conv-id"); } catch {}
  }

  const quickPrompts = QUICK_PROMPTS_BY_ROLE[role] ?? DEFAULT_PROMPTS;

  // ── Closed: floating FAB ──────────────────────────────────────────────────
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-50 size-14 rounded-full bg-primary text-primary-foreground shadow-xl hover:shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center justify-center"
        title="Open TechForce AI"
        aria-label="Open AI Assistant"
      >
        <Sparkles className="size-6" />
        <span className="absolute -top-1 -right-1 size-4 bg-emerald-500 rounded-full border-2 border-background animate-pulse" />
      </button>
    );
  }

  // ── Open: responsive panel ────────────────────────────────────────────────
  // Mobile  (<640px): full-width bottom sheet, 85dvh tall, slides up
  // Desktop (≥640px): floating panel anchored bottom-right
  return (
    <>
      {/* Mobile dim backdrop */}
      <div
        className="fixed inset-0 bg-black/50 z-40 sm:hidden backdrop-blur-sm"
        onClick={() => setOpen(false)}
        aria-hidden
      />

      <div
        ref={containerRef}
        className={`
          fixed z-50 flex flex-col bg-card border border-border shadow-2xl
          transition-all duration-300 ease-out
          /* Mobile: anchored to bottom, full width */
          inset-x-0 bottom-0 rounded-t-2xl
          /* Desktop: floating panel */
          sm:inset-x-auto sm:bottom-5 sm:right-5 sm:rounded-2xl
          /* Height */
          ${minimized
            ? "h-[56px] sm:w-72"
            : "h-[85dvh] sm:h-auto sm:max-h-[min(680px,calc(100vh-80px))] sm:w-[440px]"
          }
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b rounded-t-2xl bg-primary text-primary-foreground shrink-0">
          {/* Drag handle — mobile only */}
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-10 h-1 rounded-full bg-primary-foreground/30 sm:hidden" />

          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-full bg-primary-foreground/20 flex items-center justify-center shrink-0">
              <Bot className="size-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm leading-tight">TechForce AI</div>
              {!minimized && (
                <div className="text-[10px] opacity-75 truncate">
                  {firstName ? `Hi ${firstName}` : "Assistant"} · GPT-4o · Full memory
                </div>
              )}
            </div>
            <Badge className="bg-emerald-500 text-[9px] px-1.5 py-0.5 ml-1 shrink-0">LIVE</Badge>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!minimized && messages.length > 0 && (
              <button
                onClick={resetConversation}
                className="p-1.5 rounded-lg hover:bg-primary-foreground/15 transition-colors"
                title="New conversation"
                aria-label="Start new conversation"
              >
                <RotateCcw className="size-3.5" />
              </button>
            )}
            {/* Minimize — desktop only */}
            <button
              onClick={() => setMinimized(v => !v)}
              className="p-1.5 rounded-lg hover:bg-primary-foreground/15 transition-colors hidden sm:block"
              title={minimized ? "Expand" : "Minimize"}
            >
              {minimized ? <Maximize2 className="size-3.5" /> : <Minimize2 className="size-3.5" />}
            </button>
            {/* Close */}
            <button
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-primary-foreground/15 transition-colors"
              title="Close"
              aria-label="Close AI Assistant"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Body — hidden when minimized */}
        {!minimized && (
          <>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 min-h-0 overscroll-contain">
              {messages.length === 0 && showQuickPrompts && (
                <div className="space-y-3">
                  {/* Greeting */}
                  <div className="flex items-start gap-2 mb-4">
                    <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center mr-1 shrink-0 mt-0.5">
                      <Bot className="size-4 text-primary" />
                    </div>
                    <div className="bg-muted rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-sm leading-relaxed">
                      Hi{firstName ? ` ${firstName}` : ""}! I'm TechForce AI — your intelligent operations assistant.
                      I can schedule jobs, look up customers, approve requests, create invoices, and more.
                      I remember everything you tell me in our conversation.
                    </div>
                  </div>

                  {/* Capability chips */}
                  <div className="flex flex-wrap gap-1.5 px-0.5 mb-3">
                    {[
                      { icon: <Zap className="size-3" />, label: "Agentic Actions" },
                      { icon: <Bot className="size-3" />, label: "Full Memory" },
                      { icon: <Sparkles className="size-3" />, label: "GPT-4o" },
                    ].map(chip => (
                      <span
                        key={chip.label}
                        className="inline-flex items-center gap-1 text-[10px] font-medium bg-primary/8 text-primary border border-primary/20 rounded-full px-2 py-0.5"
                      >
                        {chip.icon} {chip.label}
                      </span>
                    ))}
                  </div>

                  {/* Quick prompts */}
                  <p className="text-[10px] text-muted-foreground font-semibold uppercase tracking-wide px-1">
                    Quick prompts
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {quickPrompts.map(p => (
                      <button
                        key={p}
                        onClick={() => sendMessage(p)}
                        className="text-left text-xs px-3 py-2.5 rounded-xl border border-border hover:bg-muted hover:border-primary/30 transition-colors text-foreground/80 hover:text-foreground active:scale-[0.99]"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map(msg => <MsgBubble key={msg.id} msg={msg} />)}

              {/* Loading / thinking state */}
              {loading && (
                <div className="flex justify-start mb-3">
                  <div className="size-7 rounded-full bg-primary/10 flex items-center justify-center mr-2 shrink-0 mt-0.5">
                    <Bot className="size-4 text-primary" />
                  </div>
                  <div className="bg-muted rounded-2xl rounded-tl-sm px-3.5 py-3">
                    <ThinkingIndicator />
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>

            {/* Input bar */}
            <div className="p-3 border-t shrink-0 bg-card">
              <div className="flex gap-2 items-center">
                <Input
                  ref={inputRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage(input);
                    }
                  }}
                  placeholder="Ask anything or give a command…"
                  className="flex-1 text-sm h-10 rounded-xl bg-muted/50 border-muted-foreground/20 focus-visible:ring-primary/40"
                  disabled={loading}
                  autoComplete="off"
                />
                <Button
                  size="sm"
                  className="h-10 w-10 p-0 rounded-xl shrink-0"
                  onClick={() => sendMessage(input)}
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                >
                  <Send className="size-3.5" />
                </Button>
              </div>
              <p className="text-[10px] text-muted-foreground/60 text-center mt-1.5">
                GPT-4o · Persistent memory · Agentic tool use
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
}
