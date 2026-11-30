"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, Mail, ShieldCheck, Loader2 } from "lucide-react";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawCallback = searchParams.get("callbackUrl") || "";
  const safeCallback =
    rawCallback.startsWith("/") && !rawCallback.startsWith("//")
      ? rawCallback
      : "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        setLoading(false);
        return;
      }
      const role = data.user?.role;
      const fallback = role === "ADMIN" ? "/dashboard" : "/my-assets";
      router.replace(safeCallback || fallback);
      router.refresh();
    } catch {
      setError("Unable to connect to the server");
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="min-h-screen bg-[#090d16] flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-lg shadow-indigo-950/60">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">
            BMSP ITAM
          </h1>
          <p className="text-sm text-slate-200">
            IT Asset &amp; Software License Management (ระบบจัดการทรัพย์สินไอที)
          </p>
        </div>

        <div className="rounded-xl bg-[#141c2f] p-6 sm:p-7 shadow-2xl border border-slate-700/80">
          {safeCallback && (
            <div className="mb-4 rounded-lg bg-indigo-500/15 border border-indigo-400/35 px-3 py-2 text-xs text-indigo-200">
              Redirect after login:{" "}
              <span className="font-mono font-semibold">{safeCallback}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg bg-rose-500/15 border border-rose-400/35 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@bmsp.co.th"
                  className="input-dark pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-100 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-300 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-dark pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-2.5"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-700/80">
            <div className="text-xs font-medium text-slate-200 mb-2">
              Demo Accounts (บัญชีทดลอง)
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("admin@bmsp.co.th", "Admin@1234")}
                className="text-left rounded-lg border border-slate-700 bg-[#0f1628] hover:border-blue-400/60 p-2.5 transition-colors"
              >
                <div className="text-xs font-semibold text-blue-200">
                  IT Admin
                </div>
                <div className="text-[11px] text-slate-200 truncate">
                  admin@bmsp.co.th
                </div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo("somchai@bmsp.co.th", "User@1234")}
                className="text-left rounded-lg border border-slate-700 bg-[#0f1628] hover:border-violet-400/60 p-2.5 transition-colors"
              >
                <div className="text-xs font-semibold text-violet-200">
                  General User
                </div>
                <div className="text-[11px] text-slate-200 truncate">
                  somchai@bmsp.co.th
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090d16] flex items-center justify-center text-slate-200 text-sm">
          Loading...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
