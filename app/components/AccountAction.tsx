"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useSiteFeatures } from "@/app/context/SiteFeaturesContext";

type Mode = "request-password-reset" | "reset-password" | "verify-email";
const titles: Record<Mode, string> = {
  "request-password-reset": "Reset your password",
  "reset-password": "Choose a new password",
  "verify-email": "Verify your email",
};

function subscribeToHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export default function AccountAction({ mode, delivery }: { mode: Mode; delivery?: "sent" | "failed" }) {
  const { customerLogin } = useSiteFeatures();
  const { authChecked, user, setUser } = useAuth();
  const router = useRouter();
  const hash = useSyncExternalStore(subscribeToHash, () => window.location.hash, () => "");
  const token = new URLSearchParams(hash.slice(1)).get("token");
  const verification = mode === "verify-email";
  const codeVerification = verification && !token;
  const [message, setMessage] = useState(delivery === "failed" ? "We couldn’t send your code. Request a new one below." : "");
  const [pending, setPending] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  async function send(action: string, body: object) {
    if (pending || done) return;
    setPending(action);
    setMessage("");
    try {
      const response = await fetch(`/api/auth/account/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (response.status === 401 && verification) setSessionExpired(true);
      setMessage(result.message || "Unable to complete the request.");
      if (response.ok && action !== "request-email-verification") {
        setDone(true);
        if (action === "verify-email-code" && user) setUser({ ...user, emailVerified: true });
        if (token) window.history.replaceState(null, "", window.location.pathname);
      }
    } catch {
      setMessage("Unable to complete the request. Try again.");
    } finally {
      setPending(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (codeVerification) {
      void send("verify-email-code", { code: form.get("code") });
    } else {
      void send(mode, { token, email: form.get("email"), password: form.get("password") });
    }
  }

  function continueAfterVerification() {
    const savedPath = localStorage.getItem("redirectAfterLogin");
    localStorage.removeItem("redirectAfterLogin");
    router.push(savedPath && /^\/(?!\/)[^\\\t\r\n]*$/.test(savedPath) ? savedPath : "/");
  }

  const verified = verification && (done || (codeVerification && user?.emailVerified));
  const canSubmit = !sessionExpired && (!codeVerification || Boolean(user));

  return <section className="min-h-[45vh] bg-black px-6 py-12 text-white">
    <form onSubmit={submit} className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{titles[mode]}</h1>
      {!customerLogin ? <p>Customer accounts are currently unavailable.</p> : verified ? <>
        <p role="status">Your email is verified.</p>
        <button type="button" onClick={continueAfterVerification} className="rounded bg-yellow-500 px-4 py-2 font-bold text-black">Continue</button>
      </> : !canSubmit ? <p>{sessionExpired ? "Your session expired. Please sign in again." : authChecked ? "Sign in to verify your email address." : "Checking your session…"}</p> : <>
        {codeVerification && <>
          <p className="break-words text-zinc-300">{delivery === "sent" ? "We sent a six-digit code to " : "Enter the six-digit code for "}{user?.email}. The code expires in 10 minutes.</p>
          <label className="block">Verification code
            <input name="code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2" />
          </label>
        </>}
        {mode === "request-password-reset" && <label className="block">Email address
          <input name="email" type="email" autoComplete="email" required className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2" />
        </label>}
        {mode === "reset-password" && <label className="block">New password
          <input name="password" type="password" autoComplete="new-password" minLength={8} required className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2" />
        </label>}
        <button type="submit" disabled={Boolean(pending) || done} className="rounded bg-yellow-500 px-4 py-2 font-bold text-black disabled:opacity-50">
          {pending && pending !== "request-email-verification" ? "Please wait…" : verification ? "Verify email" : "Continue"}
        </button>
        {codeVerification && <button type="button" disabled={Boolean(pending)} onClick={() => void send("request-email-verification", {})} className="ml-4 text-yellow-500 underline disabled:opacity-50">
          {pending === "request-email-verification" ? "Sending…" : "Resend code"}
        </button>}
      </>}
      {message && !verified && canSubmit && <p role="status" className="text-zinc-300">{message}</p>}
      {(!verification || !user || sessionExpired) && <Link href="/login" className="block text-yellow-500 underline">Back to sign in</Link>}
    </form>
  </section>;
}
