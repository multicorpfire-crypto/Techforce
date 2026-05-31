import { useState } from "react";
import { Link } from "react-router-dom";
import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Flame, Mail, Lock, User, ArrowRight, Eye, EyeOff, CheckCircle } from "lucide-react";

const ROLES = [
  { value: "manager",    label: "Manager",    desc: "Full operational access" },
  { value: "supervisor", label: "Supervisor", desc: "Schedule & status management" },
  { value: "technician", label: "Technician", desc: "Personal schedule & time-off" },
  { value: "customer",   label: "Customer",   desc: "Visits, invoices & service requests" },
];

export function SignupPage() {
  const signupAction = useAction(api.usersNode.signup);

  const [name,     setName]     = useState("");
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [role,     setRole]     = useState("technician");
  const [showPwd,  setShowPwd]  = useState(false);
  const [error,    setError]    = useState("");
  const [loading,  setLoading]  = useState(false);
  const [success,  setSuccess]  = useState(false);

  async function handleSubmit() {
    setError("");
    if (!name.trim() || !email.trim() || !password || !confirm) {
      setError("All fields are required."); return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters."); return;
    }
    if (password !== confirm) {
      setError("Passwords do not match."); return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Please enter a valid email address."); return;
    }
    setLoading(true);
    try {
      const result = await signupAction({ name: name.trim(), email: email.trim(), password, role });
      if (!result.success) {
        setError(result.error ?? "Signup failed.");
      } else {
        setSuccess(true);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-6">
        <div className="max-w-sm w-full text-center">
          <div className="size-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="size-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">Request Submitted!</h2>
          <p className="text-gray-500 dark:text-gray-400 text-sm mb-6 leading-relaxed">
            Your account request has been submitted. An administrator will review and activate your account shortly.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 bg-red-600 text-white px-6 py-3 rounded-xl text-sm font-semibold hover:bg-red-700 transition-colors"
          >
            Back to Sign In <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Left branding */}
      <div className="relative lg:w-[40%] bg-gradient-to-br from-gray-950 via-gray-900 to-red-950 flex flex-col justify-center p-8 lg:p-14 overflow-hidden">
        <div className="absolute -top-32 -right-32 size-96 rounded-full bg-red-700/10 blur-3xl pointer-events-none" />
        <div className="flex items-center gap-3 mb-10">
          <div className="size-11 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-900/60">
            <Flame className="size-6 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-lg leading-tight">TechForce Pro</div>
            <div className="text-white/50 text-xs">Multicorp Fire Protection Services</div>
          </div>
        </div>
        <h1 className="text-3xl lg:text-4xl font-extrabold text-white leading-tight mb-4">
          Join the team.<br /><span className="text-red-400">Request access.</span>
        </h1>
        <p className="text-white/60 text-sm leading-relaxed max-w-xs">
          Create your account and an administrator will activate it. You'll receive full access based on your assigned role.
        </p>
        <p className="text-white/25 text-[11px] mt-auto pt-10">© 2026 Multicorp Fire Protection Services</p>
      </div>

      {/* Right form */}
      <div className="lg:w-[60%] flex items-center justify-center p-6 sm:p-10 bg-gray-50 dark:bg-gray-950">
        <div className="w-full max-w-md">
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Create Account</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Fill in your details to request access</p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
              <p className="text-xs text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="John Smith"
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400" />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Work Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="john@multicorp.com"
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400" />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                <input type={showPwd ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 6 characters"
                  className="w-full pl-10 pr-10 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400" />
                <button type="button" onClick={() => setShowPwd(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                  {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-1.5 uppercase tracking-wide">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-gray-400" />
                <input type={showPwd ? "text" : "password"} value={confirm} onChange={e => setConfirm(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && handleSubmit()} placeholder="Repeat password"
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 dark:border-gray-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-900 dark:text-white placeholder:text-gray-400" />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 dark:text-gray-400 block mb-2 uppercase tracking-wide">Role</label>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map(r => (
                  <button key={r.value} type="button" onClick={() => setRole(r.value)}
                    className={`text-left px-3 py-2.5 rounded-xl border-2 transition-all ${role === r.value ? "border-red-600 bg-red-50 dark:bg-red-950/30" : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900"}`}>
                    <p className={`text-xs font-semibold ${role === r.value ? "text-red-700 dark:text-red-400" : "text-gray-700 dark:text-gray-300"}`}>{r.label}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{r.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button onClick={handleSubmit} disabled={loading}
            className="w-full mt-6 bg-red-600 hover:bg-red-700 text-white rounded-xl py-3.5 text-sm font-semibold disabled:opacity-50 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-red-600/20">
            {loading
              ? <><div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Creating Account…</>
              : <>Request Access <ArrowRight className="size-4" /></>}
          </button>

          <p className="text-center text-xs text-gray-400 mt-5">
            Already have an account?{" "}
            <Link to="/login" className="text-red-500 hover:text-red-600 font-medium">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
