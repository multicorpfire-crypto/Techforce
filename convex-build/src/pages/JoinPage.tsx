import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Shield, CheckCircle, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

export function JoinPage() {
  const [params]   = useSearchParams();
  const navigate   = useNavigate();
  const token      = params.get("token") ?? "";

  const invite     = useQuery(api.organizations.getInvitationByToken, token ? { token } : "skip");
  const accept     = useAction(api.organizationsNode.acceptInvitation);

  const [name,     setName]     = useState("");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [showPw,   setShowPw]   = useState(false);
  const [saving,   setSaving]   = useState(false);

  useEffect(() => { /* name pre-fill not available from invite */ }, [invite]);

  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border p-8 max-w-sm w-full text-center space-y-4">
          <AlertTriangle className="size-12 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-gray-900">Invalid Invitation</h1>
          <p className="text-sm text-gray-500">This invitation link is missing or invalid.</p>
          <button onClick={() => navigate("/")}
            className="w-full bg-red-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-red-700">
            Go Home
          </button>
        </div>
      </div>
    );
  }

  if (invite === undefined) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin size-8 border-2 border-gray-300 border-t-red-600 rounded-full" />
      </div>
    );
  }

  if (!invite || invite.status !== "pending") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border p-8 max-w-sm w-full text-center space-y-4">
          <AlertTriangle className="size-12 text-red-500 mx-auto" />
          <h1 className="text-xl font-bold text-gray-900">Invitation Expired</h1>
          <p className="text-sm text-gray-500">
            {invite?.status === "accepted" ? "This invitation has already been accepted." : "This invitation link is no longer valid."}
          </p>
          <button onClick={() => navigate("/login")}
            className="w-full bg-red-600 text-white py-2.5 rounded-lg text-sm font-semibold hover:bg-red-700">
            Sign In Instead
          </button>
        </div>
      </div>
    );
  }

  async function handleAccept() {
    if (!name.trim()) { toast.error("Please enter your name."); return; }
    if (password.length < 6) { toast.error("Password must be at least 6 characters."); return; }
    if (password !== confirm) { toast.error("Passwords do not match."); return; }
    setSaving(true);
    try {
      const result = await accept({ token, name: name.trim(), password });
      if (result.success) {
        toast.success("Welcome! Your account has been created. Please sign in.");
        navigate("/login");
      } else {
        toast.error(result.message ?? "Failed to accept invitation.");
      }
    } catch (e) { toast.error(String(e)); }
    finally { setSaving(false); }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 to-red-950 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="size-14 bg-red-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shield className="size-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">You're invited!</h1>
          <p className="text-sm text-gray-500">
            You've been invited to join <strong className="text-gray-800">{(invite as any).orgName ?? "an organization"}</strong> on TechForce Pro.
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-500">Email</span>
            <span className="font-medium text-gray-800">{invite.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Role</span>
            <span className="font-medium text-gray-800 capitalize">{invite.role}</span>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-1.5">Your Name</label>
            <input value={name} onChange={e => setName(e.target.value)}
              placeholder="Jane Smith"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-1.5">Create Password</label>
            <div className="relative">
              <input type={showPw ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 pr-10" />
              <button type="button" onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-700 block mb-1.5">Confirm Password</label>
            <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
              placeholder="Re-enter password"
              className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
          </div>
        </div>

        <button onClick={handleAccept} disabled={saving}
          className="w-full flex items-center justify-center gap-2 bg-red-600 text-white py-3 rounded-xl text-sm font-bold hover:bg-red-700 disabled:opacity-50">
          {saving ? (
            <><div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Setting up account…</>
          ) : (
            <><CheckCircle className="size-4" /> Accept &amp; Create Account</>
          )}
        </button>

        <p className="text-center text-xs text-gray-400">
          Already have an account?{" "}
          <button onClick={() => navigate("/login")} className="text-red-600 hover:underline font-medium">Sign in</button>
        </p>
      </div>
    </div>
  );
}
