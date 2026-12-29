"use client";
import { useState, type FormEvent } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/auth/recover", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to request password recovery.");
      setMessage(data.message);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to request password recovery."); }
    finally { setBusy(false); }
  }
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, color: "#f4eddd", background: "radial-gradient(ellipse at 50% 0%, #26392d 0%, #101811 48%, #080b09 100%)" }}>
    <section style={{ width: "100%", maxWidth: 480, padding: "clamp(24px,6vw,42px)", border: "1px solid rgba(199,169,108,.32)", borderRadius: 22, background: "rgba(12,18,14,.94)" }}>
      <a href="/account" style={{ color: "#d5bd87" }}>← Back to member sign in</a>
      <p style={{ marginTop: 36, color: "#c7a96c", letterSpacing: ".18em", fontSize: 11 }}>ACCOUNT RECOVERY</p>
      <h1 style={{ fontFamily: "Georgia,serif", fontWeight: 400, fontSize: 42 }}>Reset your password.</h1>
      <p style={{ color: "#b7b9ae", lineHeight: 1.7 }}>Enter the email address registered to your church account. If an account exists, we will send a secure recovery link.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 24 }}>
        <label htmlFor="recovery-email">EMAIL ADDRESS</label>
        <input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} style={{ padding: 14, borderRadius: 10, border: "1px solid #465044", background: "#111a13", color: "white", fontSize: 16 }} />
        <button disabled={busy} style={{ padding: 15, border: 0, borderRadius: 10, background: "#c7a96c", color: "#10140f", fontWeight: 700 }}>{busy ? "Sending…" : "Send secure recovery link"}</button>
      </form>
      {message && <p role="status" style={{ color: "#b9d8b4", lineHeight: 1.6 }}>{message}</p>}
      {error && <p role="alert" style={{ color: "#ffb4a9", lineHeight: 1.6 }}>{error}</p>}
      <p style={{ color: "#969d91", fontSize: 13, lineHeight: 1.6, marginTop: 24 }}>For your protection, the confirmation message does not reveal whether an email address has an account.</p>
    </section>
  </main>;
}
