import { useState } from "react";
import { useListThreads, useListMessages, useSendMessage } from "@workspace/api-client-react";
import { useSession } from "@/lib/session";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Send } from "lucide-react";
import { format } from "date-fns";

export function ManagerMessages() {
  const session = useSession();
  const { data: threads, isLoading: loadingThreads } = useListThreads();
  const [activeThreadId, setActiveThreadId] = useState<number | null>(null);
  const [message, setMessage] = useState("");

  const { data: messages, isLoading: loadingMessages } = useListMessages(
    activeThreadId ? { threadId: activeThreadId } : undefined,
    { query: { enabled: !!activeThreadId, queryKey: ["messages", activeThreadId] } }
  );

  const sendMessage = useSendMessage();

  const handleSend = () => {
    if (!message.trim() || !activeThreadId) return;
    
    // Need recipientId, would typically be from the thread details
    const thread = threads?.find(t => t.id === activeThreadId);
    if (!thread) return;

    sendMessage.mutate({
      data: {
        body: message,
        recipientId: thread.participantId,
        threadId: activeThreadId
      }
    }, {
      onSuccess: () => {
        setMessage("");
        // Invalidate queries would happen here via queryKey helpers
      }
    });
  };

  return (
    <div className="space-y-6 h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-mono font-bold tracking-tight text-primary uppercase">Comms Link</h1>
      </div>

      <Card className="flex-1 overflow-hidden grid grid-cols-1 md:grid-cols-3 border-border shadow-sm">
        <div className="border-r border-border flex flex-col bg-muted/20">
          <div className="p-4 border-b border-border bg-card">
            <h2 className="font-mono font-semibold uppercase tracking-wider text-sm">Active Channels</h2>
          </div>
          <ScrollArea className="flex-1">
            {loadingThreads ? (
              <div className="flex h-32 items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
            ) : (
              <div className="divide-y divide-border/50">
                {threads?.map(thread => (
                  <div 
                    key={thread.id} 
                    className={`p-4 cursor-pointer hover:bg-muted/50 transition-colors ${activeThreadId === thread.id ? 'bg-primary/5 border-l-2 border-l-primary' : 'border-l-2 border-l-transparent'}`}
                    onClick={() => setActiveThreadId(thread.id)}
                  >
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-medium text-sm">{thread.participantName}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">{format(new Date(thread.lastMessageAt), 'MMM d, h:mm a')}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-muted-foreground truncate max-w-[180px]">{thread.lastMessage}</span>
                      {thread.unreadCount > 0 && (
                        <span className="bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {thread.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {!threads?.length && (
                  <div className="p-8 text-center text-muted-foreground text-sm font-mono">No active channels.</div>
                )}
              </div>
            )}
          </ScrollArea>
        </div>

        <div className="col-span-2 flex flex-col bg-card">
          {activeThreadId ? (
            <>
              <div className="p-4 border-b border-border bg-card/50 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary/10 text-primary font-mono text-xs">
                      {threads?.find(t => t.id === activeThreadId)?.participantName.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-medium text-sm">{threads?.find(t => t.id === activeThreadId)?.participantName}</h3>
                    <p className="text-xs text-muted-foreground capitalize">{threads?.find(t => t.id === activeThreadId)?.participantRole}</p>
                  </div>
                </div>
              </div>
              
              <ScrollArea className="flex-1 p-4">
                {loadingMessages ? (
                  <div className="flex h-full items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                ) : (
                  <div className="space-y-4">
                    {messages?.map(msg => {
                      const isMe = msg.senderId === session?.userId;
                      return (
                        <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                          <div className="flex items-end gap-2 mb-1">
                            {!isMe && <span className="text-[10px] text-muted-foreground ml-1">{msg.senderName}</span>}
                          </div>
                          <div className={`px-4 py-2 rounded-lg max-w-[70%] text-sm ${isMe ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-muted rounded-bl-none'}`}>
                            {msg.body}
                          </div>
                          <span className="text-[10px] text-muted-foreground mt-1 opacity-70">
                            {format(new Date(msg.createdAt), 'h:mm a')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>

              <div className="p-4 border-t border-border bg-card/50">
                <div className="flex gap-2">
                  <Input 
                    placeholder="Transmit message..." 
                    className="flex-1 font-mono text-sm"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                  />
                  <Button onClick={handleSend} disabled={!message.trim() || sendMessage.isPending}>
                    {sendMessage.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
              <Send className="w-12 h-12 mb-4 opacity-20" />
              <p className="font-mono text-sm uppercase tracking-wider">Select a channel to begin transmission</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
