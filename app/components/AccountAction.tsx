"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useSiteFeatures } from "@/app/context/SiteFeaturesContext";

type Mode = "request-password-reset" | "reset-password" | "verify-email";
const titles: Record<Mode, string> = {
  "request-password-reset": "Reset your password",
  "reset-password": "Choose a new password",
  "verify-email": "Verify your email",
};

export default function AccountAction({ mode }: { mode: Mode }) {
  const { customerLogin } = useSiteFeatures();
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || done) return;
    const form = new FormData(event.currentTarget);
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    const action = mode === "verify-email" && !token ? "request-email-verification" : mode;
    setLoading(true);
    try {
      const response = await fetch(`/api/auth/account/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, email: form.get("email"), password: form.get("password") }),
      });
      const result = await response.json();
      setMessage(result.message || "Unable to complete the request.");
      setDone(response.ok);
      if (response.ok && token) window.history.replaceState(null, "", window.location.pathname);
    } catch {
      setMessage("Unable to complete the request. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return <section className="min-h-[45vh] bg-black px-6 py-12 text-white">
    <form onSubmit={submit} className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{titles[mode]}</h1>
      {!customerLogin ? <p>Customer accounts are currently unavailable.</p> : <>
        {mode === "request-password-reset" && <label className="block">Email address
          <input name="email" type="email" autoComplete="email" required className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2" />
        </label>}
        {mode === "reset-password" && <label className="block">New password
          <input name="password" type="password" autoComplete="new-password" minLength={8} required className="mt-1 block w-full rounded border border-zinc-600 bg-zinc-950 p-2" />
        </label>}
        <button type="submit" disabled={loading || done} className="rounded bg-yellow-500 px-4 py-2 font-bold text-black disabled:opacity-50">
          {loading ? "Please wait…" : mode === "verify-email" ? "Continue verification" : "Continue"}
        </button>
      </>}
      {message && <p role="status" className="text-zinc-300">{message}</p>}
      <Link href="/login" className="block text-yellow-500 underline">Back to sign in</Link>
    </form>
  </section>;
}
