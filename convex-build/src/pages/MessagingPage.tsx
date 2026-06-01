import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Bot, Send, Plus, MessageSquare, Loader2, User, ChevronRight,
  Sparkles, ArrowLeft, Search, Check, CheckCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import type { ConvexConversation, ConvexEmployee, ConvexCustomer } from "@/lib/convex-types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatDate(ts: number) {
  const d = new Date(ts);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return formatTime(ts);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function initials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();
}

const ROLE_COLORS: Record<string, string> = {
  manager: "bg-red-500",
  admin: "bg-red-500",
  supervisor: "bg-blue-500",
  technician: "bg-green-600",
  customer: "bg-purple-500",
};

function Avatar({ name, role }: { name: string; role: string }) {
  const color = ROLE_COLORS[role] ?? "bg-gray-400";
  return (
    <div className={`size-9 rounded-full ${color} flex items-center justify-center text-white text-xs font-bold shrink-0`}>
      {initials(name)}
    </div>
  );
}

// ── Role-based recipient filtering ────────────────────────────────────────────
interface Recipient {
  name: string;
  role: string;
  label: string;
}

function buildAllowedRecipients(
  myName: string,
  myRole: string,
  employees: ConvexEmployee[],
  customers: ConvexCustomer[],
): Recipient[] {
  const results: Recipient[] = [];

  const canReceiveFromOthers = (role: string) => {
    // Employees always visible to managers/supervisors
    return true;
  };

  if (myRole === "manager" || myRole === "admin" || myRole === "supervisor") {
    // Can message everyone
    for (const emp of employees) {
      if (emp.name === myName) continue;
      results.push({ name: emp.name, role: emp.role, label: emp.name });
    }
    for (const cust of customers) {
      results.push({ name: cust.name, role: "customer", label: cust.name });
    }
  } else if (myRole === "technician") {
    // Can only message manager/admin/supervisor
    for (const emp of employees) {
      if (emp.name === myName) continue;
      if (emp.role === "manager" || emp.role === "admin" || emp.role === "supervisor") {
        results.push({ name: emp.name, role: emp.role, label: emp.name });
      }
    }
  } else if (myRole === "customer") {
    // Can only message manager/admin/supervisor
    for (const emp of employees) {
      if (emp.role === "manager" || emp.role === "admin" || emp.role === "supervisor") {
        results.push({ name: emp.name, role: emp.role, label: emp.name });
      }
    }
  }

  return results;
}

// ── Direct message bubble ─────────────────────────────────────────────────────
function DmBubble({ msg, myName }: { msg: any; myName: string }) {
  const isMe = msg.fromName === myName;
  return (
    <div className={cn("flex gap-2 max-w-[82%]", isMe ? "ml-auto flex-row-reverse" : "")}>
      <div className={cn(
        "size-7 rounded-full flex items-center justify-center text-[10px] font-bold mt-1 shrink-0",
        ROLE_COLORS[isMe ? msg.fromRole : msg.fromRole] ?? "bg-gray-400",
        "text-white",
      )}>
        {initials(isMe ? msg.fromName : msg.fromName)}
      </div>
      <div className={cn(
        "rounded-2xl px-3.5 py-2 text-sm leading-relaxed",
        isMe
          ? "bg-red-600 text-white rounded-br-sm"
          : "bg-white border text-gray-800 rounded-bl-sm dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200",
      )}>
        <p style={{ whiteSpace: "pre-wrap" }}>{msg.content}</p>
        <div className={cn("flex items-center gap-1 mt-1 text-[10px]", isMe ? "justify-end text-red-200" : "text-gray-400")}>
          {formatTime(msg._creationTime)}
          {isMe && (msg.readByReceiver
            ? <CheckCheck className="size-3" />
            : <Check className="size-3 opacity-60" />
          )}
        </div>
      </div>
    </div>
  );
}

// ── AI message bubble ─────────────────────────────────────────────────────────
function AiBubble({ role, content, ts }: { role: string; content: string; ts?: number }) {
  const isUser = role === "user";
  return (
    <div className={cn("flex gap-3 max-w-[85%]", isUser ? "ml-auto flex-row-reverse" : "")}>
      <div className={cn(
        "flex-shrink-0 size-8 rounded-full flex items-center justify-center text-xs font-bold mt-1",
        isUser ? "bg-red-600 text-white" : "bg-gray-100 border dark:bg-gray-800 dark:border-gray-700",
      )}>
        {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
      </div>
      <div className={cn(
        "rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
        isUser
          ? "bg-red-600 text-white rounded-br-sm"
          : "bg-gray-100 text-gray-800 rounded-bl-sm border dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700",
      )}>
        <p style={{ whiteSpace: "pre-wrap" }}>{content}</p>
        {ts && <p className={cn("text-[10px] mt-1 opacity-60", isUser ? "text-right" : "")}>{formatTime(ts)}</p>}
      </div>
    </div>
  );
}

// ── New message compose panel ─────────────────────────────────────────────────
function ComposePanel({
  recipients,
  onSelect,
  onClose,
}: {
  recipients: Recipient[];
  onSelect: (r: Recipient) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = recipients.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    r.role.toLowerCase().includes(search.toLowerCase()),
  );

  const roleOrder = ["manager", "admin", "supervisor", "technician", "customer"];
  const sorted = [...filtered].sort(
    (a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role),
  );

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b dark:border-gray-800 flex items-center gap-2">
        <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800">
          <ArrowLeft className="size-4" />
        </button>
        <span className="font-semibold text-sm">New Message</span>
      </div>
      <div className="p-3 border-b dark:border-gray-800">
        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-800 rounded-lg px-3 py-2">
          <Search className="size-3.5 text-gray-400" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recipients…"
            className="bg-transparent text-sm flex-1 outline-none"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {sorted.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-8">No recipients available</p>
        )}
        {sorted.map((r) => (
          <button
            key={r.name}
            onClick={() => onSelect(r)}
            className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800/50 text-left"
          >
            <Avatar name={r.name} role={r.role} />
            <div>
              <p className="text-sm font-medium">{r.name}</p>
              <p className="text-xs text-gray-400 capitalize">{r.role}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Thread list ───────────────────────────────────────────────────────────────
function ThreadList({
  threads,
  myName,
  activeThreadId,
  onSelect,
  onNew,
}: {
  threads: any[];
  myName: string;
  activeThreadId: string | null;
  onSelect: (threadId: string, other: { name: string; role: string }) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex flex-col h-full border-r bg-gray-50/50 dark:border-gray-800 dark:bg-gray-900/50">
      <div className="p-3 border-b dark:border-gray-800">
        <button
          onClick={onNew}
          className="w-full flex items-center gap-2 text-sm font-medium rounded-lg px-3 py-2 bg-red-600 text-white hover:bg-red-700"
        >
          <Plus className="size-4" /> New Message
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {threads.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-8 px-4">
            No messages yet. Start a conversation!
          </p>
        )}
        {threads.map((t) => {
          const otherName = t.fromName === myName ? t.toName : t.fromName;
          const otherRole = t.fromName === myName ? t.toRole : t.fromRole;
          const isUnread = t.toName === myName && !t.readByReceiver;
          return (
            <button
              key={t.threadId}
              onClick={() => onSelect(t.threadId, { name: otherName, role: otherRole })}
              className={cn(
                "w-full text-left px-3 py-3 flex items-center gap-3 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors",
                activeThreadId === t.threadId ? "bg-red-50 dark:bg-red-900/20 border-r-2 border-red-600" : "",
              )}
            >
              <Avatar name={otherName} role={otherRole} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <p className={cn("text-sm truncate", isUnread ? "font-bold" : "font-medium")}>{otherName}</p>
                  <p className="text-[10px] text-gray-400 shrink-0">{formatDate(t._creationTime)}</p>
                </div>
                <p className={cn("text-xs truncate", isUnread ? "text-gray-800 dark:text-gray-200 font-medium" : "text-gray-500 dark:text-gray-400")}>
                  {t.fromName === myName ? "You: " : ""}{t.content}
                </p>
              </div>
              {isUnread && (
                <div className="size-2 rounded-full bg-red-600 shrink-0" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── AI sidebar ────────────────────────────────────────────────────────────────
function AiConversationList({
  conversations,
  activeId,
  onSelect,
  onNew,
}: {
  conversations: ConvexConversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex flex-col h-full border-r bg-gray-50/50 dark:border-gray-800 dark:bg-gray-900/50">
      <div className="p-3 border-b dark:border-gray-800">
        <button
          onClick={onNew}
          className="w-full flex items-center gap-2 text-sm font-medium rounded-lg px-3 py-2 bg-red-600 text-white hover:bg-red-700"
        >
          <Plus className="size-4" /> New Chat
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {conversations.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-8 px-4">No conversations yet.</p>
        )}
        {conversations.map((conv) => (
          <button
            key={conv._id}
            onClick={() => onSelect(conv._id)}
            className={cn(
              "w-full text-left px-3 py-2.5 text-sm flex items-center gap-2 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors",
              activeId === conv._id ? "bg-red-50 dark:bg-red-900/20 border-r-2 border-red-600 font-medium" : "",
            )}
          >
            <MessageSquare className="size-3.5 text-gray-400 shrink-0" />
            <span className="truncate">{conv.title || "New conversation"}</span>
            <ChevronRight className="size-3 text-gray-400 ml-auto shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export function MessagingPage() {
  const { user } = useAuth();
  const myName = user?.name ?? "Unknown";
  const myRole = user?.role ?? "technician";

  const [mainTab, setMainTab] = useState<"direct" | "ai">("direct");

  // ── Direct messaging state ──
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [activeOther, setActiveOther] = useState<{ name: string; role: string } | null>(null);
  const [composing, setComposing] = useState(false);
  const [dmInput, setDmInput] = useState("");
  const [dmSending, setDmSending] = useState(false);
  const dmEndRef = useRef<HTMLDivElement>(null);

  // ── AI state ──
  const [activeConvId, setActiveConvId] = useState<Id<"conversations"> | null>(null);
  const [aiInput, setAiInput] = useState("");
  const [aiSending, setAiSending] = useState(false);
  const aiEndRef = useRef<HTMLDivElement>(null);
  const aiInputRef = useRef<HTMLTextAreaElement>(null);

  // ── Data queries ──
  const orgId = user?.organizationId as any;
  const employees = (useQuery(api.employees.list, { organizationId: orgId }) ?? []) as ConvexEmployee[];
  const customers = (useQuery(api.customers.list, { organizationId: orgId }) ?? []) as ConvexCustomer[];
  const threads = (useQuery(api.directMessages.listThreads, { myName }) ?? []) as any[];
  const threadMessages = (useQuery(
    api.directMessages.getThread,
    activeThreadId ? { threadId: activeThreadId } : "skip",
  ) ?? []) as any[];

  const conversations = (useQuery(api.ai.listConversations, { ownerRole: myRole }) ?? []) as ConvexConversation[];
  const aiMessages = (useQuery(
    api.ai.getMessages,
    activeConvId ? { conversationId: activeConvId } : "skip",
  ) ?? []) as Array<{ _id: string; role: string; content: string; _creationTime: number }>;

  // ── Mutations/actions ──
  const sendDm = useMutation(api.directMessages.send);
  const markRead = useMutation(api.directMessages.markRead);
  const createConversation = useMutation(api.ai.createConversation);
  const aiChat = useAction(api.ai.chat);

  // ── Recipients list ──
  const allowedRecipients = buildAllowedRecipients(myName, myRole, employees, customers);

  // ── Auto-scroll ──
  useEffect(() => {
    dmEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages]);
  useEffect(() => {
    aiEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [aiMessages, aiSending]);

  // ── Mark read when thread is opened ──
  useEffect(() => {
    if (activeThreadId && myName) {
      markRead({ threadId: activeThreadId, myName }).catch(() => {});
    }
  }, [activeThreadId, myName]);

  // ── DM handlers ──
  async function handleSelectThread(threadId: string, other: { name: string; role: string }) {
    setComposing(false);
    setActiveThreadId(threadId);
    setActiveOther(other);
  }

  function handleNewDm(recipient: Recipient) {
    const names = [myName, recipient.name].sort();
    const threadId = names.join("|");
    setComposing(false);
    setActiveThreadId(threadId);
    setActiveOther({ name: recipient.name, role: recipient.role });
  }

  async function handleSendDm() {
    if (!dmInput.trim() || !activeOther || dmSending) return;
    const content = dmInput.trim();
    setDmInput("");
    setDmSending(true);
    try {
      await sendDm({
        fromName: myName,
        fromRole: myRole,
        toName: activeOther.name,
        toRole: activeOther.role,
        content,
      });
    } catch (e) {
      toast.error(String(e));
    } finally {
      setDmSending(false);
    }
  }

  function handleDmKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendDm();
    }
  }

  // ── AI handlers ──
  async function handleNewAiConv() {
    const id = await createConversation({ title: "New conversation", ownerRole: myRole });
    setActiveConvId(id as Id<"conversations">);
    setAiInput("");
  }

  async function handleSendAi() {
    if (!aiInput.trim() || !activeConvId || aiSending) return;
    const text = aiInput.trim();
    setAiInput("");
    setAiSending(true);
    try {
      await aiChat({ conversationId: activeConvId, userMessage: text, userRole: myRole, userId: user?.id, userName: user?.name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI error — try again");
    } finally {
      setAiSending(false);
      aiInputRef.current?.focus();
    }
  }

  function handleAiKey(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendAi();
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] -m-6 overflow-hidden">
      {/* Top tab bar */}
      <div className="flex border-b dark:border-gray-800 bg-white dark:bg-gray-950 shrink-0">
        <button
          onClick={() => setMainTab("direct")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors",
            mainTab === "direct"
              ? "text-red-600 border-b-2 border-red-600"
              : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200",
          )}
        >
          <MessageSquare className="size-4" /> Messages
        </button>
        <button
          onClick={() => setMainTab("ai")}
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium transition-colors",
            mainTab === "ai"
              ? "text-red-600 border-b-2 border-red-600"
              : "text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200",
          )}
        >
          <Sparkles className="size-4" /> AI Assistant
        </button>
      </div>

      {/* ── DIRECT MESSAGES PANEL ── */}
      {mainTab === "direct" && (
        <div className="flex flex-1 min-h-0">
          {/* Sidebar */}
          <div className="w-64 shrink-0">
            {composing ? (
              <ComposePanel
                recipients={allowedRecipients}
                onSelect={handleNewDm}
                onClose={() => setComposing(false)}
              />
            ) : (
              <ThreadList
                threads={threads}
                myName={myName}
                activeThreadId={activeThreadId}
                onSelect={handleSelectThread}
                onNew={() => setComposing(true)}
              />
            )}
          </div>

          {/* Main DM area */}
          <div className="flex-1 flex flex-col min-w-0">
            {!activeOther ? (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-8">
                <div className="size-14 rounded-full bg-red-50 flex items-center justify-center">
                  <MessageSquare className="size-7 text-red-500" />
                </div>
                <div>
                  <p className="font-semibold">Select a conversation</p>
                  <p className="text-sm text-gray-400 mt-1">
                    {myRole === "technician" || myRole === "customer"
                      ? "You can message managers and supervisors"
                      : "Choose someone from the left or start a new message"}
                  </p>
                </div>
                <button
                  onClick={() => setComposing(true)}
                  className="flex items-center gap-1.5 text-sm bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 font-medium"
                >
                  <Plus className="size-4" /> New Message
                </button>
              </div>
            ) : (
              <>
                {/* Thread header */}
                <div className="px-4 py-3 border-b dark:border-gray-800 bg-white dark:bg-gray-950 flex items-center gap-3">
                  <Avatar name={activeOther.name} role={activeOther.role} />
                  <div>
                    <p className="font-semibold text-sm">{activeOther.name}</p>
                    <p className="text-xs text-gray-400 capitalize">{activeOther.role}</p>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gray-50/30 dark:bg-gray-900/30">
                  {threadMessages.length === 0 && (
                    <div className="flex items-center justify-center h-full">
                      <p className="text-sm text-gray-400">
                        Say hi to {activeOther.name}!
                      </p>
                    </div>
                  )}
                  {threadMessages.map((msg: any) => (
                    <DmBubble key={msg._id} msg={msg} myName={myName} />
                  ))}
                  <div ref={dmEndRef} />
                </div>

                {/* Input */}
                <div className="px-4 py-3 border-t dark:border-gray-800 bg-white dark:bg-gray-950">
                  <div className="flex gap-2 items-end">
                    <textarea
                      rows={1}
                      value={dmInput}
                      onChange={(e) => {
                        setDmInput(e.target.value);
                        e.target.style.height = "auto";
                        e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
                      }}
                      onKeyDown={handleDmKey}
                      disabled={dmSending}
                      placeholder={`Message ${activeOther.name}…`}
                      className="flex-1 resize-none rounded-xl border dark:border-gray-800 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/50 disabled:opacity-50 max-h-[120px] overflow-y-auto"
                    />
                    <button
                      onClick={handleSendDm}
                      disabled={!dmInput.trim() || dmSending}
                      className="size-10 rounded-xl bg-red-600 text-white flex items-center justify-center hover:bg-red-700 disabled:opacity-40 transition-colors shrink-0"
                    >
                      {dmSending
                        ? <Loader2 className="size-4 animate-spin" />
                        : <Send className="size-4" />
                      }
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── AI ASSISTANT PANEL ── */}
      {mainTab === "ai" && (
        <div className="flex flex-1 min-h-0">
          {/* AI sidebar */}
          <div className="w-64 shrink-0">
            <AiConversationList
              conversations={conversations}
              activeId={activeConvId}
              onSelect={(id) => setActiveConvId(id as Id<"conversations">)}
              onNew={handleNewAiConv}
            />
          </div>

          {/* AI chat area */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="px-5 py-3 border-b dark:border-gray-800 bg-white dark:bg-gray-950 flex items-center gap-3">
              <div className="size-8 rounded-full bg-red-50 dark:bg-red-900/30 flex items-center justify-center">
                <Sparkles className="size-4 text-red-500" />
              </div>
              <div>
                <p className="text-sm font-semibold">TechForce AI</p>
                <p className="text-[11px] text-gray-400">
                {myRole === "manager" || myRole === "admin"
                  ? "Multicorp Fire Protection Services assistant"
                  : myRole === "customer"
                    ? "Customer service assistant"
                    : "Operations assistant — scheduling & procedures"}
              </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {!activeConvId && (
                <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
                  <div className="size-16 rounded-full bg-red-50 flex items-center justify-center">
                    <Bot className="size-8 text-red-500" />
                  </div>
                  <div>
                    <p className="font-semibold text-lg">TechForce AI Assistant</p>
                    <p className="text-sm text-gray-400 mt-1 max-w-xs">
                      {myRole === "manager" || myRole === "admin"
                        ? "Schedule appointments, look up customers, create jobs, manage invoices, and more."
                        : myRole === "customer"
                          ? "Check your upcoming visits, service history, and invoices."
                          : "Look up the job schedule, check assignments, and get service procedure guidance."}
                    </p>
                  </div>
                  <button
                    onClick={handleNewAiConv}
                    className="flex items-center gap-2 text-sm font-medium rounded-lg px-4 py-2 bg-red-600 text-white hover:bg-red-700"
                  >
                    <Plus className="size-4" /> Start a conversation
                  </button>
                  <div className="grid grid-cols-2 gap-2 w-full max-w-md text-left mt-2">
                    {(myRole === "manager" || myRole === "admin" ? [
                      "Schedule a site visit for Harbor View next Monday at 9am",
                      "Create an extinguisher inspection job for Riverside School",
                      "Who are our active technicians?",
                      "List all pending jobs this week",
                    ] : myRole === "customer" ? [
                      "What are my upcoming service visits?",
                      "Do I have any outstanding invoices?",
                      "What services does Multicorp provide?",
                      "How do I prepare for a sprinkler inspection?",
                    ] : [
                      "What jobs are scheduled for this week?",
                      "What are the steps for a hood suppression inspection?",
                      "What are my upcoming appointments?",
                      "What certifications are needed for sprinkler work?",
                    ]).map((prompt) => (
                      <button
                        key={prompt}
                        onClick={async () => {
                          const id = await createConversation({ title: prompt.slice(0, 40) });
                          setActiveConvId(id as Id<"conversations">);
                          setAiSending(true);
                          try {
                            await aiChat({ conversationId: id as Id<"conversations">, userMessage: prompt, userRole: myRole });
                          } catch { toast.error("AI error"); }
                          finally { setAiSending(false); }
                        }}
                        className="text-left text-xs rounded-lg border dark:border-gray-700 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-700 px-3 py-2 transition-colors leading-relaxed"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {activeConvId && aiMessages.length === 0 && !aiSending && (
                <div className="flex items-center justify-center h-full">
                  <p className="text-sm text-gray-400">Send a message to get started</p>
                </div>
              )}

              {aiMessages.map((msg) => (
                <AiBubble key={msg._id} role={msg.role} content={msg.content} ts={msg._creationTime} />
              ))}

              {aiSending && (
                <div className="flex gap-3 max-w-[85%]">
                  <div className="size-8 rounded-full bg-gray-100 dark:bg-gray-800 border dark:border-gray-700 flex items-center justify-center shrink-0 mt-1">
                    <Bot className="size-4" />
                  </div>
                  <div className="bg-gray-100 dark:bg-gray-800 border dark:border-gray-700 rounded-2xl rounded-bl-sm px-4 py-3 flex items-center gap-2">
                    <Loader2 className="size-4 animate-spin text-gray-400" />
                    <span className="text-xs text-gray-400">Thinking…</span>
                  </div>
                </div>
              )}
              <div ref={aiEndRef} />
            </div>

            {activeConvId && (
              <div className="px-5 py-3 border-t dark:border-gray-800 bg-white dark:bg-gray-950">
                <div className="flex gap-2 items-end">
                  <textarea
                    ref={aiInputRef}
                    rows={1}
                    value={aiInput}
                    onChange={(e) => {
                      setAiInput(e.target.value);
                      e.target.style.height = "auto";
                      e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
                    }}
                    onKeyDown={handleAiKey}
                    disabled={aiSending}
                    placeholder="Ask TechForce AI anything… (Enter to send)"
                    className="flex-1 resize-none rounded-xl border dark:border-gray-800 bg-gray-50 dark:bg-gray-900 px-4 py-2.5 text-sm placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-red-500/50 disabled:opacity-50 max-h-[120px] overflow-y-auto"
                  />
                  <button
                    onClick={handleSendAi}
                    disabled={!aiInput.trim() || aiSending}
                    className="size-10 rounded-xl bg-red-600 text-white flex items-center justify-center hover:bg-red-700 disabled:opacity-40 transition-colors shrink-0"
                  >
                    {aiSending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

