import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Bell, Briefcase, FileText, Users, RefreshCw, AlertCircle, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

const SEEN_KEY = "tfpro_feed_seen_at";

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "just now";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

const TYPE_ICON: Record<string, React.ReactNode> = {
  job:       <Briefcase className="size-3.5 text-blue-500" />,
  invoice:   <FileText className="size-3.5 text-emerald-500" />,
  employee:  <Users className="size-3.5 text-purple-500" />,
  schedule:  <RefreshCw className="size-3.5 text-amber-500" />,
  alert:     <AlertCircle className="size-3.5 text-red-500" />,
};

const ROLE_VISIBLE_TYPES: Record<string, string[]> = {
  manager:    ["job", "invoice", "employee", "schedule", "alert"],
  admin:      ["job", "invoice", "employee", "schedule", "alert"],
  supervisor: ["job", "schedule", "alert"],
  technician: ["schedule", "alert"],
  customer:   ["invoice"],
};

function getNavPath(entityType?: string, entityId?: string): string | null {
  if (!entityId) return null;
  if (entityType === "job") return `/jobs/${entityId}`;
  if (entityType === "invoice") return `/invoices`;
  if (entityType === "employee") return `/employees`;
  return null;
}

export function NotificationBell() {
  const { user } = useAuth();
  const orgId = user?.organizationId as Id<"organizations"> | undefined;
  const role  = (user as any)?.role ?? "technician";
  const navigate = useNavigate();

  const rawFeed = (useQuery(api.activityFeed.list, { organizationId: orgId, limit: 50 }) ?? []) as any[];
  const clearAllMutation = useMutation(api.activityFeed.clearAll);
  const allowed = ROLE_VISIBLE_TYPES[role] ?? ["schedule", "alert"];
  const feed = rawFeed.filter((item) => allowed.includes(item.type));

  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<number>(() => {
    const stored = localStorage.getItem(SEEN_KEY);
    return stored ? parseInt(stored, 10) : 0;
  });
  const [clearing, setClearing] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const unread = feed.filter((item) => item.createdAt > seenAt).length;

  function handleOpen() {
    setOpen((v) => !v);
    if (!open) {
      const now = Date.now();
      setSeenAt(now);
      localStorage.setItem(SEEN_KEY, String(now));
    }
  }

  async function handleClearAll() {
    setClearing(true);
    try {
      await clearAllMutation({ organizationId: orgId });
      setSeenAt(Date.now());
      localStorage.setItem(SEEN_KEY, String(Date.now()));
    } finally {
      setClearing(false);
    }
  }

  function handleItemClick(item: any) {
    const path = getNavPath(item.entityType, item.entityId);
    if (path) {
      setOpen(false);
      navigate(path);
    }
  }

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={handleOpen}
        className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        aria-label="Notifications"
      >
        <Bell className="size-5 text-gray-600 dark:text-gray-300" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-[1002] w-80 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
            <span className="text-sm font-semibold text-gray-900 dark:text-white">Activity Feed</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">{feed.length} recent</span>
              {feed.length > 0 && (
                <button
                  onClick={handleClearAll}
                  disabled={clearing}
                  title="Clear all notifications"
                  className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                  {clearing ? "Clearing…" : "Clear all"}
                </button>
              )}
            </div>
          </div>

          {/* Feed items */}
          <div className="max-h-80 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
            {feed.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-gray-400 dark:text-gray-500">
                <Bell className="size-8 mb-2 opacity-40" />
                <p className="text-sm">No recent activity</p>
              </div>
            ) : (
              feed.map((item) => {
                const path = getNavPath(item.entityType, item.entityId);
                const isClickable = !!path;
                return (
                  <div
                    key={item._id}
                    onClick={() => handleItemClick(item)}
                    className={cn(
                      "flex items-start gap-3 px-4 py-3 text-sm transition-colors",
                      item.createdAt > seenAt && "bg-blue-50/60 dark:bg-blue-900/10",
                      isClickable
                        ? "cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800"
                        : "hover:bg-gray-50/50 dark:hover:bg-gray-800/50"
                    )}
                  >
                    <div className="mt-0.5 flex-shrink-0 size-6 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                      {TYPE_ICON[item.type] ?? <Bell className="size-3.5 text-gray-400" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={cn(
                        "leading-snug",
                        isClickable ? "text-gray-800 dark:text-gray-200" : "text-gray-600 dark:text-gray-400"
                      )}>
                        {item.description}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 flex items-center gap-1">
                        {timeAgo(item.createdAt)}
                        {isClickable && <span className="text-blue-400 dark:text-blue-500">· tap to open →</span>}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
