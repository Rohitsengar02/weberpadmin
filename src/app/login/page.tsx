"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, AtSign, Lock, Loader2, Eye, EyeOff } from "lucide-react";
import AccessLayout from "@/components/AccessLayout";
import { startDashboardRequest } from "@/lib/dashboardRequest";

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const role = params.get("role");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("mayaerp_email");
      if (saved) {
        setEmail(saved);
        setRemember(true);
      }
      localStorage.removeItem("mayaerp_password");
    } catch { /* Private browsing can disable storage. */ }
  }, []);

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to sign in.");
        setLoading(false);
        return;
      }

      const portal = data.user.portal || "/dashboard";
      const callback = params.get("callbackUrl");
      const admin = ["admin", "super admin"].includes(data.user.role.toLowerCase());
      const internal = callback?.startsWith("/") && !callback.startsWith("//") && !callback.includes("\\");
      const destination = callback && internal && (admin || callback === portal || callback.startsWith(portal + "/"))
        ? callback : portal;
      if (admin && destination === "/dashboard") startDashboardRequest();
      try {
        if (remember) localStorage.setItem("mayaerp_email", email.trim());
        else localStorage.removeItem("mayaerp_email");
        localStorage.setItem("mayaerp_user", JSON.stringify(data.user));
      } catch { /* The session cookie is sufficient to navigate. */ }
      router.replace(destination);
    } catch {
      setError("Sign-in failed. Check your connection and try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <h1>{role ? `${role} sign in` : "Sign in"}</h1>
      <p>Use your Maya Institute account.</p>
      <form onSubmit={handleLogin}>
        <label htmlFor="email">Email or employee ID</label>
        <div className="maya-entry">
          <AtSign size={18} />
          <input id="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}
            placeholder="Email or employee ID" required />
        </div>
        <label htmlFor="password">Password</label>
        <div className="maya-entry">
          <Lock size={18} />
          <input id="password" autoComplete="current-password" type={showPassword ? "text" : "password"}
            value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" required />
          <button type="button" onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Hide password" : "Show password"}>
            {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="size-4" checked={remember} onChange={e => setRemember(e.target.checked)} />
            Remember email
          </label>
          <button type="button" aria-expanded={help} className="text-blue-700 font-semibold"
            onClick={() => setHelp(!help)}>Forgot password?</button>
        </div>
        {help && <p className="mt-3 text-sm">Contact your institute administrator to reset your password.</p>}
        {error && <p role="alert" className="text-red-700 mt-4 text-sm">{error}</p>}
        <button type="submit" disabled={loading} className="maya-continue">
          {loading ? <>Signing in <Loader2 size={18} className="animate-spin" /></> : <>Sign in <ArrowRight size={18} /></>}
        </button>
      </form>
    </>
  );
}

export default function LoginRoleScreen() {
  return (
    <AccessLayout back="/role-selection">
      <Suspense fallback={<div className="h-80 motion-safe:animate-pulse rounded-xl bg-blue-50" />}>
        <LoginContent />
      </Suspense>
    </AccessLayout>
  );
}
