import { useState, useEffect, useRef } from "react";
import { MessageSquare, X, Send, ChevronDown } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Badge } from "./ui/badge";

interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  text: string;
  timestamp: string;
  isAdmin: boolean;
}

const STORAGE_KEY = "tfpro_chat_messages";

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ChatMessage[]) : [];
  } catch {
    return [];
  }
}

function saveMessages(msgs: ChatMessage[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs));
}

export function ChatWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [unread, setUnread] = useState(0);
  const bottomRef = useRef<HTMLDivElement>(null);

  const isManager = user?.role === "manager";

  useEffect(() => {
    const all = loadMessages();
    if (isManager) {
      setMessages(all);
    } else {
      setMessages(all.filter(m => m.senderId === user?.id || m.isAdmin));
    }
  }, [open, isManager, user?.id]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages]);

  useEffect(() => {
    const interval = setInterval(() => {
      const all = loadMessages();
      const mine = isManager ? all : all.filter(m => m.senderId === user?.id || m.isAdmin);
      setMessages(mine);
      if (!open) {
        const newAdminReplies = all.filter(m => m.isAdmin && m.senderId !== user?.id).length;
        setUnread(prev => {
          const stored = prev;
          return newAdminReplies > stored ? newAdminReplies : stored;
        });
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [open, isManager, user?.id]);

  function send() {
    if (!input.trim() || !user) return;
    const msg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: user.id,
      senderName: user.name,
      senderRole: user.role,
      text: input.trim(),
      timestamp: new Date().toISOString(),
      isAdmin: isManager,
    };
    const all = loadMessages();
    const updated = [...all, msg];
    saveMessages(updated);
    const mine = isManager ? updated : updated.filter(m => m.senderId === user.id || m.isAdmin);
    setMessages(mine);
    setInput("");
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  }

  if (!user) return null;

  return (
    <>
      {/* Floating button */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
        {open && (
          <div className="w-80 bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden mb-2" style={{ maxHeight: 440 }}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-primary text-primary-foreground">
              <div>
                <div className="font-semibold text-sm">
                  {isManager ? "Enquiries — All Conversations" : "Message Admin"}
                </div>
                <div className="text-xs text-primary-foreground/70">
                  {isManager ? "Responding as Admin" : "Multicorp Fire Protection"}
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="hover:bg-primary-foreground/20 rounded p-1 transition-colors">
                <ChevronDown className="size-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0" style={{ maxHeight: 300 }}>
              {messages.length === 0 && (
                <div className="text-center text-muted-foreground text-xs py-8">
                  {isManager ? "No messages yet." : "Send a message — we typically respond within the hour."}
                </div>
              )}
              {messages.map(msg => {
                const isMine = (!isManager && msg.senderId === user.id && !msg.isAdmin) || (isManager && msg.isAdmin);
                return (
                  <div key={msg.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[70%] rounded-2xl px-3 py-2 text-xs ${isMine ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                      {isManager && !msg.isAdmin && (
                        <div className="font-semibold text-[10px] mb-0.5 opacity-70">{msg.senderName} ({msg.senderRole})</div>
                      )}
                      <div>{msg.text}</div>
                      <div className="text-[10px] opacity-60 mt-0.5">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            {/* Input */}
            <div className="p-3 border-t border-border flex gap-2">
              <Input
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && send()}
                placeholder={isManager ? "Reply to enquiry…" : "Type a message…"}
                className="text-xs h-8"
              />
              <Button size="sm" onClick={send} disabled={!input.trim()} className="h-8 px-3">
                <Send className="size-3" />
              </Button>
            </div>
          </div>
        )}

        <button
          onClick={() => setOpen(v => !v)}
          className="size-13 w-13 h-13 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:bg-primary/90 transition-all relative"
          style={{ width: 52, height: 52 }}
        >
          {open ? <X className="size-5" /> : <MessageSquare className="size-5" />}
          {!open && unread > 0 && (
            <Badge className="absolute -top-1 -right-1 size-5 rounded-full p-0 flex items-center justify-center text-[10px] bg-destructive text-destructive-foreground">
              {unread}
            </Badge>
          )}
        </button>
      </div>
    </>
  );
}
