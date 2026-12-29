"use client";
import { useEffect, useState, type FormEvent } from "react";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = params.get("access_token") || "";
    const refreshToken = params.get("refresh_token") || "";
    const type = params.get("type");
    if (type !== "recovery" || !accessToken || !refreshToken) {
      setError("This recovery link is invalid, incomplete or expired. Request a new link.");
      return () => { active = false; };
    }
    fetch("/api/auth/recovery-session", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: accessToken, refresh_token: refreshToken }), cache: "no-store",
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The recovery link could not be verified.");
      window.history.replaceState(null, "", window.location.pathname);
      if (active) setReady(true);
    }).catch(cause => { if (active) setError(cause instanceof Error ? cause.message : "The recovery link could not be verified."); });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (password.length < 12) { setError("Use at least 12 characters."); return; }
    if (password !== confirm) { setError("The passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Password could not be updated.");
      setPassword(""); setConfirm(""); setMessage(data.message || "Password updated. You can now sign in.");
      setReady(false);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update your password."); }
    finally { setBusy(false); }
  }

  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, color: "#f4eddd", background: "radial-gradient(ellipse at 50% 0%, #26392d 0%, #101811 48%, #080b09 100%)" }}>
    <section style={{ width: "100%", maxWidth: 480, padding: "clamp(24px,6vw,42px)", border: "1px solid rgba(199,169,108,.32)", borderRadius: 22, background: "rgba(12,18,14,.94)" }}>
      <a href="/account" style={{ color: "#d5bd87" }}>✦ HOLY SPIRIT · RUAI</a>
      <p style={{ marginTop: 36, color: "#c7a96c", letterSpacing: ".18em", fontSize: 11 }}>SECURE PASSWORD RESET</p>
      <h1 style={{ fontFamily: "Georgia,serif", fontWeight: 400, fontSize: 42 }}>Choose a new password.</h1>
      {!ready && !message && !error && <p role="status" style={{ color: "#b7b9ae" }}>Verifying your secure recovery link…</p>}
      {ready && <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 24 }}>
        <label htmlFor="new-password">NEW PASSWORD</label>
        <input id="new-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 14, borderRadius: 10, border: "1px solid #465044", background: "#111a13", color: "white", fontSize: 16 }} />
        <label htmlFor="confirm-new-password">CONFIRM NEW PASSWORD</label>
        <input id="confirm-new-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirm} onChange={e => setConfirm(e.target.value)} style={{ padding: 14, borderRadius: 10, border: "1px solid #465044", background: "#111a13", color: "white", fontSize: 16 }} />
        <p style={{ color: "#969d91", fontSize: 13 }}>Use at least 12 characters. Avoid passwords used on other websites.</p>
        <button disabled={busy || password.length < 12 || password !== confirm} style={{ padding: 15, border: 0, borderRadius: 10, background: "#c7a96c", color: "#10140f", fontWeight: 700 }}>{busy ? "Updating…" : "Update password securely"}</button>
      </form>}
      {message && <p role="status" style={{ color: "#b9d8b4", lineHeight: 1.7 }}>{message} <a href="/account" style={{ color: "#d5bd87" }}>Sign in</a></p>}
      {error && <p role="alert" style={{ color: "#ffb4a9", lineHeight: 1.7 }}>{error} <a href="/account/forgot-password" style={{ color: "#d5bd87" }}>Request a new link</a></p>}
    </section>
  </main>;
}
