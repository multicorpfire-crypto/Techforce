import { useState, useEffect } from "react";
import { useAuth, type Role } from "@/contexts/AuthContext";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { useAction, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Flame, Shield, Users, FileText, MapPin, ArrowRight, Lock, Mail, Eye, EyeOff } from "lucide-react";

const QUICK_ROLES: { value: Role; label: string; desc: string }[] = [
  { value: "manager",    label: "Manager / Admin", desc: "Full access — scheduling, invoicing, reports" },
  { value: "supervisor", label: "Supervisor",       desc: "Schedule management and job status updates" },
  { value: "technician", label: "Technician",       desc: "Personal schedule and time-off requests" },
  { value: "customer",   label: "Customer",         desc: "Upcoming visits and invoice portal" },
];

const FEATURES = [
  { icon: MapPin,   text: "Live GPS fleet tracking" },
  { icon: Users,    text: "Real-time team operations dashboard" },
  { icon: FileText, text: "Automated invoicing & profit reporting" },
  { icon: Shield,   text: "Multi-role access & time-off management" },
];

export function LoginPage() {
  const { login }    = useAuth();
  const navigate     = useNavigate();
  const location     = useLocation();
  const loginAction  = useAction(api.usersNode.login);
  const settings     = useQuery(api.siteSettings.get, {});

  const urlDemoToken = new URLSearchParams(location.search).get("demo");
  // In production builds, the global demoMode toggle is ignored — Quick Demo only
  // appears when reached via a private URL token (generated in Admin → Demo Mode).
  const showDemo = !!(
    (settings?.demoMode && import.meta.env.DEV) ||
    (urlDemoToken && settings?.demoToken && urlDemoToken === settings.demoToken)
  );

  const [mode,      setMode]      = useState<"account" | "demo">("account");

  // If demo becomes unavailable, fall back to account mode
  useEffect(() => {
    if (mode === "demo" && settings !== undefined && !showDemo) setMode("account");
  }, [showDemo, settings, mode]);
  const [email,     setEmail]     = useState("");
  const [password,  setPassword]  = useState("");
  const [showPwd,   setShowPwd]   = useState(false);
  const [error,     setError]     = useState("");
  const [loading,   setLoading]   = useState(false);

  // Demo mode state
  const [demoRole, setDemoRole]   = useState<Role>("manager");
  const [demoName, setDemoName]   = useState("Admin");

  async function handleAccountLogin() {
    if (!email.trim() || !password) { setError("Please enter your email and password."); return; }
    setError(""); setLoading(true);
    try {
      const result = await loginAction({ email: email.trim(), password });
      if (!result || !result.success) {
        setError(result?.error ?? "Login failed. Please check your credentials.");
      } else {
        login({ role: result.user!.role as Role, name: result.user!.name, id: result.user!.id, email: result.user!.email, organizationId: result.user!.organizationId });
        navigate(result.user!.role === "superadmin" ? "/admin" : "/dashboard");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleDemoLogin() {
    if (!demoName.trim()) return;
    login({ role: demoRole, name: demoName.trim(), id: demoRole });
    navigate("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* ── Left branding panel ── */}
      <div className="relative lg:w-[55%] bg-gradient-to-br from-gray-950 via-gray-900 to-red-950 flex flex-col justify-between p-8 lg:p-14 overflow-hidden">
        <div className="absolute -top-32 -right-32 size-96 rounded-full bg-red-700/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-20 size-80 rounded-full bg-red-800/10 blur-2xl pointer-events-none" />

        <div className="flex items-center gap-3 relative z-10">
          <div className="size-11 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-900/60">
            <Flame className="size-6 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-lg leading-tight">TechForce Pro</div>
            <div className="text-white/50 text-xs">Multicorp Fire Protection Services</div>
          </div>
        </div>

        <div className="relative z-10 py-10 lg:py-0">
          <h1 className="text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-4">
            Fire Protection<br />
            <span className="text-red-400">Workforce Platform</span>
          </h1>
          <p className="text-white/60 text-base max-w-sm leading-relaxed">
            Real-time scheduling, GPS tracking, invoicing, and team management — all in one platform built for fire protection professionals.
          </p>
        </div>

        <div className="relative z-10 hidden lg:grid grid-cols-1 gap-3">
          {FEATURES.map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center gap-3 text-white/70 text-sm">
              <div className="size-8 rounded-lg bg-white/8 flex items-center justify-center shrink-0 border border-white/8">
                <Icon className="size-4 text-red-400" />
              </div>
              {text}
            </div>
          ))}
        </div>

        <p className="relative z-10 text-white/25 text-[11px] mt-8 lg:mt-0">
          © 2026 Multicorp Fire Protection Services · 9693 Gerwig Lane, Columbia MD 21046
        </p>
      </div>

      {/* ── Right form panel ── */}
      <div className="lg:w-[45%] flex items-center justify-center p-6 sm:p-10 bg-gray-50 dark:bg-gray-950">
        <div className="w-full max-w-sm">
          {/* Mode toggle */}
          <div className="flex rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden mb-7 bg-white dark:bg-gray-900">
            <button
              onClick={() => { setMode("account"); setError(""); }}
              className={`flex-1 py-2.5 text-xs font-semibold transition-all ${mode === "account" ? "bg-red-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"}`}
            >
              Account Login
            </button>
            {showDemo && (
              <button
                onClick={() => { setMode("demo"); setError(""); }}
                className={`flex-1 py-2.5 text-xs font-semibold transition-all ${mode === "demo" ? "bg-red-600 text-white" : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"}`}
              >
                Quick Demo
              </button>
            )}
          </div>

          {/* ── Account login ── */}
          {mode === "account" && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Sign in</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Use your TechForce Pro account credentials
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
                  <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
                </div>
              )}

              <div className="space-y-4 mb-6">
                <div>
                  <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleAccountLogin()}
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400"
                      placeholder="you@multicorp.com"
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                    <input
                      type={showPwd ? "text" : "password"}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      onKeyDown={e => e.key === "Enter" && handleAccountLogin()}
                      className="w-full pl-10 pr-10 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400"
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd(v => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                onClick={handleAccountLogin}
                disabled={loading || !email || !password}
                className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-3.5 text-sm font-semibold disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-red-600/20"
              >
                {loading ? (
                  <><div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Signing in…</>
                ) : (
                  <>Sign In <ArrowRight className="size-4" /></>
                )}
              </button>

              <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-5">
                Don't have an account?{" "}
                <Link to="/signup" className="text-red-500 hover:text-red-600 font-medium">Create one</Link>
              </p>
            </>
          )}

          {/* ── Demo / quick access ── */}
          {mode === "demo" && (
            <>
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Quick Demo Access</h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Explore the platform without an account
                </p>
              </div>

              <div className="space-y-2.5 mb-6">
                {QUICK_ROLES.map(r => (
                  <button
                    key={r.value}
                    onClick={() => { setDemoRole(r.value); setDemoName(r.label.split(" / ")[0]); }}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border-2 transition-all duration-150 ${
                      demoRole === r.value
                        ? "border-red-600 bg-red-50 dark:bg-red-950/30"
                        : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-900"
                    }`}
                  >
                    <p className={`text-sm font-semibold ${demoRole === r.value ? "text-red-700 dark:text-red-400" : "text-gray-800 dark:text-gray-200"}`}>
                      {r.label}
                    </p>
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{r.desc}</p>
                  </button>
                ))}
              </div>

              <div className="mb-5">
                <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Display Name</label>
                <input
                  value={demoName}
                  onChange={e => setDemoName(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleDemoLogin()}
                  className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400"
                  placeholder="Your name"
                />
              </div>

              <button
                onClick={handleDemoLogin}
                disabled={!demoName.trim()}
                className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-3.5 text-sm font-semibold disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-red-600/20"
              >
                Continue as {QUICK_ROLES.find(r => r.value === demoRole)?.label}
                <ArrowRight className="size-4" />
              </button>

              <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-5">
                Demo mode · No password required · Powered by Convex
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
