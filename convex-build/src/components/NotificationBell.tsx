import { useState, useRef, useEffect } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Bell, Briefcase, FileText, Users, RefreshCw, AlertCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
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

export function NotificationBell() {
  const { user } = useAuth();
  const orgId = user?.organizationId as Id<"organizations"> | undefined;
  const role  = (user as any)?.role ?? "technician";

  const rawFeed = (useQuery(api.activityFeed.list, { organizationId: orgId, limit: 50 }) ?? []) as any[];
  const allowed = ROLE_VISIBLE_TYPES[role] ?? ["schedule", "alert"];
  const feed = rawFeed.filter((item) => allowed.includes(item.type));

  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<number>(() => {
    const stored = localStorage.getItem(SEEN_KEY);
    return stored ? parseInt(stored, 10) : 0;
  });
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
        <div className="absolute right-0 top-10 z-50 w-80 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-xl">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-800">
            <span className="text-sm font-semibold text-gray-900 dark:text-white">Activity Feed</span>
            <span className="text-xs text-gray-500 dark:text-gray-400">{feed.length} recent</span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-800">
            {feed.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-gray-400 dark:text-gray-500">
                <Bell className="size-8 mb-2 opacity-40" />
                <p className="text-sm">No recent activity</p>
              </div>
            ) : (
              feed.map((item) => (
                <div
                  key={item._id}
                  className={cn(
                    "flex items-start gap-3 px-4 py-3 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors",
                    item.createdAt > seenAt && "bg-blue-50/60 dark:bg-blue-900/10"
                  )}
                >
                  <div className="mt-0.5 flex-shrink-0 size-6 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                    {TYPE_ICON[item.type] ?? <Bell className="size-3.5 text-gray-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-gray-800 dark:text-gray-200 leading-snug">{item.description}</p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{timeAgo(item.createdAt)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
