import { useState, useEffect } from "react";
import {
  ArrowRight, Building2, CalendarDays, Check, ChevronRight, DollarSign, AlertTriangle,
  Edit3, Flame, LayoutDashboard, Shield, Smartphone, TrendingUp, Users, Wrench, X, Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const FEATURE_ICONS = [CalendarDays, DollarSign, AlertTriangle, Users, TrendingUp, Shield];
const STORAGE_KEY   = "tfpro_landing_content";

type Content = {
  heroLine1: string;
  heroLine2: string;
  heroSub:   string;
  ctaBtn:    string;
  stats:     { value: string; label: string }[];
  features:  { title: string; desc: string }[];
  ctaTitle:  string;
  ctaSub:    string;
};

const DEFAULT: Content = {
  heroLine1: "Fire Protection",
  heroLine2: "Workforce Intelligence",
  heroSub:
    "Real-time scheduling, profit tracking, and team management — purpose-built for Multicorp Fire Protection Services.",
  ctaBtn: "Get Started",
  stats: [
    { value: "6+",   label: "Active Technicians" },
    { value: "180+", label: "Service Locations" },
    { value: "89%",  label: "Team Utilization" },
    { value: "$582K",label: "Revenue YTD" },
  ],
  features: [
    { title: "AI-Powered Scheduling",    desc: "Auto-assign the right tech to the right job based on certs, proximity, and profit potential." },
    { title: "Profit-Per-Tech Tracking", desc: "See real-time ROI for every technician: revenue, shop day costs, and utilization rates." },
    { title: "Profit Leak Alerts",       desc: "Automatic warnings when shop days exceed thresholds or utilization drops below targets." },
    { title: "Cert-Based Workforce",     desc: "Manage suppression, sprinkler, extinguisher, and exit light certifications per tech." },
    { title: "Customer Pricing Engine",  desc: "Per-customer, per-service pricing that auto-populates on every invoice." },
    { title: "Compliance Tracking",      desc: "Service history ensures every location stays up to code with zero missed inspections." },
  ],
  ctaTitle: "Ready to Maximize Your Crew's Output?",
  ctaSub:   "Stop losing revenue to unnecessary shop days. See exactly where your money goes.",
};

function loadContent(): Content {
  try {
    const s = localStorage.getItem(STORAGE_KEY);
    if (s) return { ...DEFAULT, ...(JSON.parse(s) as Partial<Content>) };
  } catch {}
  return DEFAULT;
}
function saveContent(c: Content) { localStorage.setItem(STORAGE_KEY, JSON.stringify(c)); }

type Field = string | null;

function EditInput({ value, onSave, onCancel, multiline = false, className = "" }: {
  value: string; onSave: (v: string) => void; onCancel: () => void;
  multiline?: boolean; className?: string;
}) {
  const [v, setV] = useState(value);
  if (multiline) {
    return (
      <div>
        <textarea autoFocus rows={3} value={v} onChange={e => setV(e.target.value)}
          className={`${className} w-full border border-primary rounded px-2 py-1 bg-background resize-none focus:outline-none`} />
        <div className="flex gap-1.5 mt-1.5">
          <button onClick={() => onSave(v)} className="flex items-center gap-1 px-2 py-0.5 bg-emerald-600 text-white rounded text-xs font-medium">
            <Check className="size-3" /> Save
          </button>
          <button onClick={onCancel} className="flex items-center gap-1 px-2 py-0.5 bg-muted border rounded text-xs">
            <X className="size-3" /> Cancel
          </button>
        </div>
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5">
      <input autoFocus value={v} onChange={e => setV(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter") onSave(v); if (e.key === "Escape") onCancel(); }}
        className={`${className} border border-primary rounded px-2 py-0.5 bg-background focus:outline-none min-w-[120px]`} />
      <button onClick={() => onSave(v)} className="p-1 bg-emerald-600 text-white rounded"><Check className="size-3" /></button>
      <button onClick={onCancel} className="p-1 bg-muted border rounded"><X className="size-3" /></button>
    </span>
  );
}

function Editable({ field, text, editing, isManager, onStartEdit, onSave, onCancel, multiline = false, className = "", wrapperClassName = "" }: {
  field: string; text: string; editing: Field; isManager: boolean;
  onStartEdit: (f: string, v: string) => void; onSave: (f: string, v: string) => void; onCancel: () => void;
  multiline?: boolean; className?: string; wrapperClassName?: string;
}) {
  if (editing === field) {
    return <EditInput value={text} onSave={v => onSave(field, v)} onCancel={onCancel} multiline={multiline} className={className} />;
  }
  return (
    <span
      onClick={() => isManager && onStartEdit(field, text)}
      className={`${wrapperClassName} ${isManager ? "cursor-pointer group/edit relative hover:outline hover:outline-1 hover:outline-primary/30 hover:outline-offset-2 rounded" : ""}`}>
      <span className={className}>{text}</span>
      {isManager && <Edit3 className="size-3 text-primary opacity-0 group-hover/edit:opacity-60 absolute -top-0.5 -right-4 pointer-events-none" />}
    </span>
  );
}

const PORTALS = [
  {
    role: "manager",
    label: "Manager Portal",
    desc: "Command center, KPI dashboard, profit tracking & invoicing",
    icon: LayoutDashboard,
    href: "/dashboard",
    accent:  "text-red-600 dark:text-red-400",
    iconBg:  "bg-red-100 dark:bg-red-900/40",
    border:  "border-red-200 dark:border-red-800/50",
    cardBg:  "bg-red-50/60 dark:bg-red-950/20 hover:bg-red-50 dark:hover:bg-red-950/30",
  },
  {
    role: "supervisor",
    label: "Supervisor Portal",
    desc: "Live team tracking, my jobs, daily schedule & ops oversight",
    icon: Shield,
    href: "/supervisor",
    accent:  "text-orange-600 dark:text-orange-400",
    iconBg:  "bg-orange-100 dark:bg-orange-900/40",
    border:  "border-orange-200 dark:border-orange-800/50",
    cardBg:  "bg-orange-50/60 dark:bg-orange-950/20 hover:bg-orange-50 dark:hover:bg-orange-950/30",
  },
  {
    role: "technician",
    label: "Technician Portal",
    desc: "My schedule, clock in/out, shop day tracker & time-off requests",
    icon: Wrench,
    href: "/tech-portal",
    accent:  "text-blue-600 dark:text-blue-400",
    iconBg:  "bg-blue-100 dark:bg-blue-900/40",
    border:  "border-blue-200 dark:border-blue-800/50",
    cardBg:  "bg-blue-50/60 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/30",
  },
  {
    role: "customer",
    label: "Customer Portal",
    desc: "Upcoming visits, invoices, compliance history & documents",
    icon: Building2,
    href: "/customer-portal",
    accent:  "text-emerald-600 dark:text-emerald-400",
    iconBg:  "bg-emerald-100 dark:bg-emerald-900/40",
    border:  "border-emerald-200 dark:border-emerald-800/50",
    cardBg:  "bg-emerald-50/60 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/30",
  },
] as const;

export function LandingPage() {
  const { user } = useAuth();
  const isManager = user?.role === "manager";
  const [content,  setContent]  = useState<Content>(loadContent);
  const [editing,  setEditing]  = useState<Field>(null);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalled,   setIsInstalled]   = useState(false);

  useEffect(() => {
    const onPrompt    = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    const onInstalled = () => { setIsInstalled(true); setInstallPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled",        onInstalled);
    if (window.matchMedia("(display-mode: standalone)").matches) setIsInstalled(true);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled",        onInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") setInstallPrompt(null);
  }

  function startEdit(field: string, _val: string) { setEditing(field); }
  function handleSave(field: string, val: string) {
    const parts = field.split(".");
    const next = { ...content };
    if (parts[0] === "stats" && parts.length === 3) {
      const i = Number(parts[1]); const k = parts[2] as "value" | "label";
      next.stats = next.stats.map((s, j) => (j === i ? { ...s, [k]: val } : s));
    } else if (parts[0] === "features" && parts.length === 3) {
      const i = Number(parts[1]); const k = parts[2] as "title" | "desc";
      next.features = next.features.map((f, j) => (j === i ? { ...f, [k]: val } : f));
    } else {
      (next as unknown as Record<string, string>)[field] = val;
    }
    setContent(next); saveContent(next); setEditing(null);
  }
  function handleCancel() { setEditing(null); }
  const ep = { editing, isManager, onStartEdit: startEdit, onSave: handleSave, onCancel: handleCancel };

  return (
    <div className="bg-background">

      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-gray-950 via-red-950/30 to-gray-900 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_60%_-10%,rgba(220,38,38,0.18),transparent)]" />
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: "repeating-linear-gradient(0deg,transparent,transparent 39px,rgba(255,255,255,1) 39px,rgba(255,255,255,1) 40px),repeating-linear-gradient(90deg,transparent,transparent 39px,rgba(255,255,255,1) 39px,rgba(255,255,255,1) 40px)" }} />

        <div className="container relative py-20 lg:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 border border-red-800/50 bg-red-950/40 text-red-300 text-xs font-semibold rounded-full px-4 py-1.5 mb-7 backdrop-blur-sm">
              <Zap className="size-3.5" /> Multicorp Fire Protection Services
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05] mb-2">
              <Editable field="heroLine1" text={content.heroLine1} {...ep}
                className="text-white text-4xl sm:text-5xl lg:text-6xl font-extrabold" />
            </h1>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.05] mb-7 bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent">
              <Editable field="heroLine2" text={content.heroLine2} {...ep}
                className="text-4xl sm:text-5xl lg:text-6xl font-extrabold bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent" />
            </h1>

            <div className="mb-9 max-w-xl">
              <Editable field="heroSub" text={content.heroSub} {...ep} multiline
                className="text-base lg:text-lg text-gray-300 leading-relaxed"
                wrapperClassName="block" />
            </div>

            <div className="flex flex-wrap gap-3 items-center">
              <Button size="lg" className="gap-2 bg-red-600 hover:bg-red-700 shadow-lg shadow-red-900/30" asChild>
                <Link to="/login">
                  Sign In <ArrowRight className="size-4" />
                </Link>
              </Button>

              {!isInstalled && installPrompt && (
                <Button size="lg" variant="outline"
                  className="gap-2 border-gray-600 text-white hover:bg-white/10 hover:text-white hover:border-gray-500"
                  onClick={handleInstall}>
                  <Smartphone className="size-4" /> Install App
                </Button>
              )}

              {isInstalled && (
                <div className="flex items-center gap-2 text-sm text-emerald-400 border border-emerald-800/40 rounded-lg px-4 py-2.5 bg-emerald-950/20">
                  <Check className="size-4" /> App Installed
                </div>
              )}

              <Button size="lg" variant="ghost"
                className="text-gray-400 hover:text-white hover:bg-white/10" asChild>
                <Link to="/signup">Create Account</Link>
              </Button>
            </div>
          </div>
        </div>

        {/* bottom fade */}
        <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-background to-transparent" />
      </section>

      {/* ── Portal Access Cards ────────────────────────────────────────── */}
      <section className="py-12 md:py-16">
        <div className="container">
          <div className="text-center mb-8">
            <h2 className="text-xl md:text-2xl font-bold mb-1.5">Access Your Portal</h2>
            <p className="text-sm text-muted-foreground">Each role has its own dedicated workspace</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {PORTALS.map(p => (
              <Link
                key={p.role}
                to={p.href}
                className={`group block rounded-2xl border p-5 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 ${p.cardBg} ${p.border}`}>
                <div className={`size-11 rounded-xl ${p.iconBg} flex items-center justify-center mb-4`}>
                  <p.icon className={`size-5 ${p.accent}`} />
                </div>
                <h3 className="font-bold text-sm mb-1.5">{p.label}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{p.desc}</p>
                <div className={`flex items-center gap-1 mt-4 text-xs font-semibold ${p.accent} opacity-0 group-hover:opacity-100 transition-opacity`}>
                  Open <ChevronRight className="size-3" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Stats ─────────────────────────────────────────────────────── */}
      <section className="py-10 bg-muted/30 border-y">
        <div className="container">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {content.stats.map((stat, i) => (
              <div key={i}>
                <div className="text-3xl md:text-4xl font-extrabold text-primary">
                  <Editable field={`stats.${i}.value`} text={stat.value} {...ep}
                    className="text-3xl md:text-4xl font-extrabold text-primary" />
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  <Editable field={`stats.${i}.label`} text={stat.label} {...ep}
                    className="text-sm text-muted-foreground" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Features ──────────────────────────────────────────────────── */}
      <section className="py-16 md:py-24">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-2xl md:text-3xl font-bold mb-3">
              Everything You Need to Run a Profitable Operation
            </h2>
            <p className="text-muted-foreground max-w-xl mx-auto text-sm">
              Purpose-built for fire protection — not a generic field service tool.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {content.features.map((feature, i) => {
              const Icon = FEATURE_ICONS[i] ?? Shield;
              return (
                <div key={i} className="rounded-2xl border bg-card p-5 hover:shadow-md transition-shadow group">
                  <div className="size-10 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:bg-primary/15 transition-colors">
                    <Icon className="size-5 text-primary" />
                  </div>
                  <h3 className="font-semibold text-sm mb-2">
                    <Editable field={`features.${i}.title`} text={feature.title} {...ep}
                      className="font-semibold text-sm" />
                  </h3>
                  <div className="text-xs text-muted-foreground leading-relaxed">
                    <Editable field={`features.${i}.desc`} text={feature.desc} {...ep} multiline
                      className="text-xs text-muted-foreground leading-relaxed"
                      wrapperClassName="block" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Install App Band ─────────────────────────────────────────── */}
      {!isInstalled && (
        <section className="py-10 bg-gradient-to-r from-gray-950 to-red-950/50 text-white border-y border-gray-800/50">
          <div className="container">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 max-w-3xl mx-auto">
              <div className="flex items-center gap-4">
                <div className="size-14 rounded-2xl bg-red-600/20 border border-red-700/30 flex items-center justify-center shrink-0">
                  <Smartphone className="size-7 text-red-400" />
                </div>
                <div>
                  <h3 className="font-bold text-base mb-0.5">Install TechForce Pro</h3>
                  <p className="text-sm text-gray-400">
                    Add to your home screen for the full app experience — fast, offline-capable
                  </p>
                </div>
              </div>
              {installPrompt ? (
                <Button
                  onClick={handleInstall}
                  className="bg-red-600 hover:bg-red-700 shrink-0 gap-2 px-6">
                  <Smartphone className="size-4" /> Install App
                </Button>
              ) : (
                <div className="text-xs text-gray-500 shrink-0 text-center sm:text-right leading-relaxed">
                  Open in Chrome or Safari<br />and tap "Add to Home Screen"
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── CTA ──────────────────────────────────────────────────────── */}
      <section className="py-16 border-t bg-primary/5">
        <div className="container text-center max-w-2xl mx-auto">
          <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-5">
            <Flame className="size-6 text-primary" />
          </div>
          <h2 className="text-2xl md:text-3xl font-bold mb-3">
            <Editable field="ctaTitle" text={content.ctaTitle} {...ep}
              className="text-2xl md:text-3xl font-bold" />
          </h2>
          <div className="text-muted-foreground mb-7">
            <Editable field="ctaSub" text={content.ctaSub} {...ep}
              className="text-base text-muted-foreground"
              wrapperClassName="block" />
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button size="lg" className="gap-2" asChild>
              <Link to="/login">
                Sign In <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/signup">Create Account</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* ── Footer ───────────────────────────────────────────────────── */}
      <footer className="py-8 border-t bg-muted/20">
        <div className="container">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="size-8 rounded-lg bg-red-600 flex items-center justify-center shrink-0">
                <Flame className="size-4 text-white" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight">TechForce Pro</div>
                <div className="text-[11px] text-muted-foreground leading-tight">© 2026 Multicorp Fire Protection Services</div>
              </div>
            </div>
            <div className="text-xs text-muted-foreground text-center sm:text-right space-y-0.5">
              <div>9693 Gerwig Lane, Columbia, MD 21046</div>
              <div>(410) 876-5000</div>
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}
