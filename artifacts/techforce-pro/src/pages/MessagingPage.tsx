import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Inbox,
  Mail,
  Paperclip,
  Plus,
  Reply,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import {
  deleteMessage,
  loadMessages,
  markAsRead,
  seedMessagesIfNeeded,
  sendMessage,
  type Attachment,
  type Message,
  type MessageRole,
} from "@/lib/messaging";
import { customers, employees } from "@/lib/mockData";
import { useAuth } from "@/contexts/AuthContext";

// ─── Types ────────────────────────────────────────────────────────────────

type Recipient = { id: string; name: string; role: MessageRole; subtitle: string };

// ─── Recipient list ───────────────────────────────────────────────────────

function buildRecipients(userId: string, userRole: string): Recipient[] {
  const toEmpRole = (emp: (typeof employees)[0]): MessageRole => {
    if (emp.id === "4") return "manager";
    if (emp.role.toLowerCase().includes("lead")) return "supervisor";
    return "technician";
  };

  const empList: Recipient[] = employees
    .filter(e => e.id !== userId)
    .map(e => ({ id: e.id, name: e.name, role: toEmpRole(e), subtitle: e.role }));

  const custList: Recipient[] = customers
    .filter(c => c.id !== userId)
    .map(c => ({ id: c.id, name: c.name, role: "customer" as MessageRole, subtitle: `${c.type} · ${c.contact}` }));

  if (userRole === "customer") {
    return empList.filter(r => r.role === "manager" || r.role === "supervisor");
  }
  return [...empList, ...custList];
}

// ─── Helpers ─────────────────────────────────────────────────────────────

function roleBadgeColor(role: MessageRole) {
  if (role === "manager")    return "bg-primary/10 text-primary";
  if (role === "supervisor") return "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300";
  if (role === "technician") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300";
  return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
}

function roleLabel(role: MessageRole) {
  if (role === "manager")    return "Manager";
  if (role === "supervisor") return "Supervisor";
  if (role === "technician") return "Technician";
  return "Customer";
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)   return "Just now";
  if (m < 60)  return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24)  return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function AttachIcon({ type }: { type: Attachment["type"] }) {
  if (type === "image") return <ImageIcon className="size-3.5 text-blue-500 shrink-0" />;
  if (type === "pdf")   return <FileText   className="size-3.5 text-red-500 shrink-0" />;
  return                       <Paperclip  className="size-3.5 text-muted-foreground shrink-0" />;
}

const SIM_SIZES = ["1.2 MB", "380 KB", "540 KB", "2.1 MB", "900 KB"];
const SIM_NAMES: Record<Attachment["type"], string[]> = {
  image:    ["site_photo.jpg", "inspection_img.png", "photo.jpg"],
  document: ["notes.docx", "work_order.docx", "report.docx"],
  pdf:      ["report.pdf", "certificate.pdf", "invoice.pdf"],
};

// ─── Component ────────────────────────────────────────────────────────────

export function MessagingPage() {
  const { user } = useAuth();
  const userId   = user?.id   ?? "";
  const userRole = user?.role ?? "manager";
  const userName = user?.name ?? "User";

  const [tab, setTab]           = useState<"inbox" | "sent">("inbox");
  const [messages, setMessages] = useState<Message[]>([]);
  const [selected, setSelected] = useState<Message | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);

  // Compose state
  const [toId,        setToId]        = useState("");
  const [subject,     setSubject]      = useState("");
  const [body,        setBody]         = useState("");
  const [attachments, setAttachments]  = useState<Attachment[]>([]);
  const [attachType,  setAttachType]   = useState<Attachment["type"]>("pdf");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const recipients = buildRecipients(userId, userRole);

  useEffect(() => {
    seedMessagesIfNeeded();
    setMessages(loadMessages());
  }, []);

  function refresh() { setMessages(loadMessages()); }

  const inbox  = messages.filter(m => m.toId   === userId && !m.deletedByRecipient);
  const sent   = messages.filter(m => m.fromId === userId && !m.deletedBySender);
  const unread = inbox.filter(m => !m.readByRecipient).length;

  // ── Delete permission ─────────────────────────────────────────────────
  // Managers & supervisors: can delete any message they are a party to.
  // Technicians & customers: can only delete messages THEY sent.
  function canDelete(msg: Message): boolean {
    if (userRole === "manager" || userRole === "supervisor") return true;
    return msg.fromId === userId;
  }

  function openMessage(msg: Message) {
    if (msg.toId === userId && !msg.readByRecipient) { markAsRead(msg.id); }
    refresh();
    setSelected(msg);
  }

  function handleDelete(msg: Message) {
    if (!canDelete(msg)) return;
    deleteMessage(msg.id, userId);
    if (selected?.id === msg.id) setSelected(null);
    refresh();
  }

  function handleSend() {
    const r = recipients.find(r => r.id === toId);
    if (!r || !subject.trim() || !body.trim()) return;
    sendMessage({
      fromId: userId, fromName: userName, fromRole: userRole as MessageRole,
      toId: r.id, toName: r.name, toRole: r.role,
      subject: subject.trim(), body: body.trim(), attachments,
    });
    setToId(""); setSubject(""); setBody(""); setAttachments([]);
    setComposeOpen(false);
    setTab("sent");
    refresh();
  }

  function addAttachment() {
    const names = SIM_NAMES[attachType];
    const name  = names[Math.floor(Math.random() * names.length)];
    const size  = SIM_SIZES[Math.floor(Math.random() * SIM_SIZES.length)];
    setAttachments(prev => [...prev, { name, type: attachType, size }]);
  }

  function closeCompose() { setComposeOpen(false); setAttachments([]); }

  const displayList = tab === "inbox" ? inbox : sent;

  // Mobile layout: switch between list view and detail view
  const showList   = !selected;      // on mobile: hide list when detail is open
  const showDetail = !!selected;     // on mobile: hide detail when nothing selected

  return (
    <div className="space-y-4 md:space-y-6">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Mail className="size-6 text-primary shrink-0" />
            Messages
          </h1>
          <p className="text-muted-foreground text-sm mt-1">Communicate with your team and clients</p>
        </div>
        <Button size="sm" className="gap-1.5 self-start sm:self-auto" onClick={() => setComposeOpen(true)}>
          <Plus className="size-3.5" /> Compose
        </Button>
      </div>

      {/* ── Two-panel layout ── */}
      <div className="grid gap-4 lg:grid-cols-5">

        {/* List panel — full width on mobile, hidden when detail open on mobile */}
        <div className={`lg:col-span-2 space-y-3 ${showDetail ? "hidden lg:block" : "block"}`}>
          <div className="flex items-center gap-3">
            <Tabs value={tab} onValueChange={v => { setTab(v as "inbox" | "sent"); setSelected(null); }}>
              <TabsList className="h-8">
                <TabsTrigger value="inbox" className="text-xs gap-1.5 px-3">
                  <Inbox className="size-3.5" />
                  Inbox
                  {unread > 0 && (
                    <Badge className="text-[9px] h-4 min-w-4 px-1 bg-primary ml-1">{unread}</Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="sent" className="text-xs gap-1.5 px-3">
                  <Send className="size-3.5" />
                  Sent ({sent.length})
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          <Card>
            <CardContent className="p-0">
              {displayList.length === 0 ? (
                <div className="py-12 text-center">
                  <Mail className="size-8 text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">
                    {tab === "inbox" ? "Your inbox is empty." : "No sent messages yet."}
                  </p>
                  <Button variant="link" size="sm" className="mt-1 text-xs" onClick={() => setComposeOpen(true)}>
                    Compose a message →
                  </Button>
                </div>
              ) : (
                <div className="divide-y">
                  {displayList.map(msg => {
                    const isUnread   = msg.toId === userId && !msg.readByRecipient;
                    const isSelected = selected?.id === msg.id;
                    const counterpart = tab === "inbox" ? msg.fromName : msg.toName;
                    const counterRole = tab === "inbox" ? msg.fromRole : msg.toRole;
                    const deletable   = canDelete(msg);
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-3 p-3 cursor-pointer hover:bg-muted/20 transition-colors group
                          ${isSelected ? "bg-primary/5 lg:bg-primary/5" : ""}
                          ${isUnread   ? "bg-amber-50/40 dark:bg-amber-950/10" : ""}`}
                        onClick={() => openMessage(msg)}
                      >
                        <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                          {counterpart.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className={`text-xs truncate ${isUnread ? "font-bold" : "font-medium"}`}>
                              {counterpart}
                            </span>
                            <span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(msg.timestamp)}</span>
                          </div>
                          <p className={`text-xs truncate mt-0.5 ${isUnread ? "font-semibold" : "text-muted-foreground"}`}>
                            {msg.subject}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Badge variant="secondary" className={`text-[9px] px-1.5 ${roleBadgeColor(counterRole)}`}>
                              {roleLabel(counterRole)}
                            </Badge>
                            {msg.attachments.length > 0 && (
                              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                <Paperclip className="size-2.5" />{msg.attachments.length}
                              </span>
                            )}
                            {isUnread && <div className="size-2 rounded-full bg-primary ml-auto" />}
                          </div>
                        </div>
                        {/* Only show delete if user has permission */}
                        {deletable && (
                          <button
                            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all shrink-0 mt-1 p-1 rounded"
                            title="Delete"
                            onClick={e => { e.stopPropagation(); handleDelete(msg); }}
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Detail panel — full width on mobile when open, hidden when closed */}
        <div className={`lg:col-span-3 ${showDetail ? "block" : "hidden lg:flex lg:items-start"}`}>
          {selected ? (
            <div className="w-full space-y-3">
              {/* Mobile back button */}
              <Button
                variant="ghost"
                size="sm"
                className="lg:hidden gap-1.5 text-xs -ml-1"
                onClick={() => setSelected(null)}
              >
                <ArrowLeft className="size-3.5" /> Back to {tab === "inbox" ? "inbox" : "sent"}
              </Button>

              <Card>
                <CardHeader className="pb-3 border-b">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-base leading-snug break-words">{selected.subject}</CardTitle>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2">
                        <Badge variant="secondary" className={`text-[9px] ${roleBadgeColor(selected.fromRole)}`}>
                          {roleLabel(selected.fromRole)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          <strong>{selected.fromName}</strong>
                          <span className="mx-1">→</span>
                          <strong>{selected.toName}</strong>
                        </span>
                        <span className="text-[11px] text-muted-foreground">{timeAgo(selected.timestamp)}</span>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button
                        variant="ghost" size="sm"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => {
                          setToId(tab === "inbox" ? selected.fromId : selected.toId);
                          setSubject(`Re: ${selected.subject.startsWith("Re: ") ? selected.subject.slice(4) : selected.subject}`);
                          setBody(""); setComposeOpen(true);
                        }}
                      >
                        <Reply className="size-3.5" />
                        <span className="hidden sm:inline">Reply</span>
                      </Button>
                      {/* Delete in detail only if permitted */}
                      {canDelete(selected) && (
                        <Button
                          variant="ghost" size="sm"
                          className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                          title="Delete message"
                          onClick={() => handleDelete(selected)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-4 sm:p-5">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{selected.body}</p>
                  {selected.attachments.length > 0 && (
                    <div className="mt-5 border-t pt-4">
                      <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">
                        Attachments ({selected.attachments.length})
                      </p>
                      <div className="space-y-2">
                        {selected.attachments.map((att, i) => (
                          <div key={i} className="flex items-center gap-2.5 p-2.5 rounded-lg border bg-muted/30">
                            <AttachIcon type={att.type} />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium truncate">{att.name}</p>
                              <p className="text-[10px] text-muted-foreground">{att.size}</p>
                            </div>
                            <Button variant="outline" size="sm" className="text-[10px] h-7 gap-1 shrink-0">
                              <FileText className="size-3" /> Download
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card className="hidden lg:flex w-full h-64 items-center justify-center">
              <div className="text-center">
                <Mail className="size-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">Select a message to read it</p>
                <Button variant="link" size="sm" className="mt-1 text-xs" onClick={() => setComposeOpen(true)}>
                  Or compose a new message →
                </Button>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* ── Compose Dialog ── */}
      <Dialog open={composeOpen} onOpenChange={open => { if (!open) closeCompose(); else setComposeOpen(true); }}>
        <DialogContent className="w-full max-w-lg mx-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="size-5 text-primary" /> New Message
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">To</Label>
              <Select value={toId} onValueChange={setToId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select recipient..." />
                </SelectTrigger>
                <SelectContent>
                  {recipients.map(r => (
                    <SelectItem key={r.id} value={r.id}>
                      <span className={`text-[9px] px-1 py-0.5 rounded font-medium mr-1.5 ${roleBadgeColor(r.role)}`}>
                        {roleLabel(r.role)}
                      </span>
                      {r.name}
                      <span className="text-muted-foreground text-xs ml-1">· {r.subtitle}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Subject</Label>
              <Input placeholder="Message subject..." value={subject} onChange={e => setSubject(e.target.value)} />
            </div>

            <div>
              <Label className="text-xs">Message</Label>
              <Textarea
                placeholder="Write your message..."
                rows={5}
                className="resize-none"
                value={body}
                onChange={e => setBody(e.target.value)}
              />
            </div>

            {/* Attachments */}
            <div>
              <Label className="text-xs">Attachments</Label>
              <div className="flex flex-wrap gap-2 mt-1">
                <Select value={attachType} onValueChange={v => setAttachType(v as Attachment["type"])}>
                  <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pdf">PDF</SelectItem>
                    <SelectItem value="image">Image</SelectItem>
                    <SelectItem value="document">Document</SelectItem>
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8" onClick={addAttachment}>
                  <Paperclip className="size-3" /> Attach File
                </Button>
                <input ref={fileInputRef} type="file" className="hidden" multiple accept="image/*,.pdf,.doc,.docx" />
              </div>
              {attachments.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {attachments.map((att, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded bg-muted/50">
                      <AttachIcon type={att.type} />
                      <span className="text-xs flex-1 truncate">{att.name}</span>
                      <span className="text-[10px] text-muted-foreground shrink-0">{att.size}</span>
                      <button onClick={() => setAttachments(prev => prev.filter((_, j) => j !== i))}
                        className="text-muted-foreground hover:text-destructive ml-1">
                        <X className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={closeCompose}>Cancel</Button>
              <Button
                className="gap-1.5"
                disabled={!toId || !subject.trim() || !body.trim()}
                onClick={handleSend}
              >
                <Send className="size-3.5" /> Send Message
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
