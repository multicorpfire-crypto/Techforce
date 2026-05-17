import { useState } from "react";
import { useAuth, type Role } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Flame, Shield, Users, FileText, MapPin, ArrowRight } from "lucide-react";

const ROLES: { value: Role; label: string; desc: string }[] = [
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
  const { login } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<Role>("manager");
  const [name, setName] = useState("Admin");

  function handleLogin() {
    if (!name.trim()) return;
    login({ role, name: name.trim(), id: role });
    navigate("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* ── Left branding panel ── */}
      <div className="relative lg:w-[55%] bg-gradient-to-br from-gray-950 via-gray-900 to-red-950 flex flex-col justify-between p-8 lg:p-14 overflow-hidden">
        {/* decorative circles */}
        <div className="absolute -top-32 -right-32 size-96 rounded-full bg-red-700/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-20 size-80 rounded-full bg-red-800/10 blur-2xl pointer-events-none" />

        {/* Logo */}
        <div className="flex items-center gap-3 relative z-10">
          <div className="size-11 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-900/60">
            <Flame className="size-6 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-lg leading-tight">TechForce Pro</div>
            <div className="text-white/50 text-xs">Multicorp Fire Protection Services</div>
          </div>
        </div>

        {/* Headline */}
        <div className="relative z-10 py-10 lg:py-0">
          <h1 className="text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-4">
            Fire Protection<br />
            <span className="text-red-400">Workforce Platform</span>
          </h1>
          <p className="text-white/60 text-base max-w-sm leading-relaxed">
            Real-time scheduling, GPS tracking, invoicing, and team management — all in one platform built for fire protection professionals.
          </p>
        </div>

        {/* Feature list — hidden on mobile */}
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

        {/* Footer note */}
        <p className="relative z-10 text-white/25 text-[11px] mt-8 lg:mt-0">
          © 2026 Multicorp Fire Protection Services · 9693 Gerwig Lane, Columbia MD 21046
        </p>
      </div>

      {/* ── Right form panel ── */}
      <div className="lg:w-[45%] flex items-center justify-center p-6 sm:p-10 bg-gray-50 dark:bg-gray-950">
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Sign in</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Select your role to access your portal
            </p>
          </div>

          {/* Role selector */}
          <div className="space-y-2.5 mb-6">
            {ROLES.map(r => (
              <button
                key={r.value}
                onClick={() => { setRole(r.value); setName(r.label.split(" / ")[0]); }}
                className={`w-full text-left px-4 py-3.5 rounded-xl border-2 transition-all duration-150 ${
                  role === r.value
                    ? "border-red-600 bg-red-50 dark:bg-red-950/30"
                    : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 bg-white dark:bg-gray-900"
                }`}
              >
                <p className={`text-sm font-semibold ${role === r.value ? "text-red-700 dark:text-red-400" : "text-gray-800 dark:text-gray-200"}`}>
                  {r.label}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{r.desc}</p>
              </button>
            ))}
          </div>

          {/* Name input */}
          <div className="mb-5">
            <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">
              Display Name
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleLogin()}
              className="w-full border border-gray-200 dark:border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400"
              placeholder="Your name"
            />
          </div>

          {/* Submit */}
          <button
            onClick={handleLogin}
            disabled={!name.trim()}
            className="w-full bg-red-600 hover:bg-red-700 text-white rounded-xl py-3.5 text-sm font-semibold disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-red-600/20"
          >
            Continue as {ROLES.find(r => r.value === role)?.label}
            <ArrowRight className="size-4" />
          </button>

          <p className="text-center text-xs text-gray-400 dark:text-gray-600 mt-5">
            Demo mode · Powered by Convex real-time sync
          </p>
        </div>
      </div>
    </div>
  );
}
