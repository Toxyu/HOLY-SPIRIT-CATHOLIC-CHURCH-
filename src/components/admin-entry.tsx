"use client";

import { useEffect, useState, type FormEvent } from "react";
import AdminPage from "@/components/admin-page";

type Phase = "checking" | "login" | "admin" | "denied";

export default function AdminEntry() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function verifyAdmin() {
    const response = await fetch("/api/admin/access", { cache: "no-store" });
    if (!response.ok) return false;
    const data = await response.json();
    return data.allowed === true && ["admin", "finance", "group_leader", "community_leader"].includes(data.role);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return false;
        const session = await response.json();
        if (!session?.user) return false;
        return verifyAdmin();
      })
      .then((allowed) => {
        if (active) setPhase(allowed ? "admin" : "login");
      })
      .catch(() => {
        if (active) setPhase("login");
      });
    return () => { active = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to sign in.");
      const allowed = await verifyAdmin();
      if (!allowed) {
        await fetch("/api/auth/session", { method: "DELETE" });
        throw new Error("This account does not have staff access. Use your member account or contact the church administrator.");
      }
      setPassword("");
      setPhase("admin");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/session", { method: "DELETE" });
    setPassword("");
    setPhase("login");
    setError("");
  }

  if (phase === "checking") {
    return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#090d0b", color: "#f4eddd", padding: 24 }}>
      <p role="status">Checking secure access…</p>
    </main>;
  }

  if (phase === "admin") {
    return <div>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "10px 5vw", background: "#090d0b" }}>
        <button type="button" onClick={signOut} style={{ border: "1px solid #8e7950", borderRadius: 999, padding: "9px 16px", color: "#f4eddd", background: "transparent", cursor: "pointer" }}>Sign out</button>
      </div>
      <AdminPage />
    </div>;
  }

  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "32px 18px", color: "#f4eddd", background: "radial-gradient(ellipse at 50% 0%, #26392d 0%, #101811 42%, #080b09 100%)" }}>
    <section style={{ width: "100%", maxWidth: 460, border: "1px solid rgba(199,169,108,.32)", borderRadius: 22, padding: "clamp(24px,6vw,42px)", background: "rgba(12,18,14,.92)", boxShadow: "0 24px 80px rgba(0,0,0,.35)" }}>
      <a href="/" style={{ color: "#d5bd87", textDecoration: "none", letterSpacing: ".16em", fontSize: 12 }}>✦ HOLY SPIRIT · RUAI</a>
      <p style={{ marginTop: 32, color: "#c7a96c", fontSize: 11, letterSpacing: ".2em" }}>SECURE STAFF ACCESS</p>
      <h1 style={{ fontFamily: "Georgia,serif", fontSize: "clamp(34px,8vw,48px)", fontWeight: 400, margin: "10px 0" }}>Administration</h1>
      <p style={{ color: "#b7b9ae", lineHeight: 1.6, marginBottom: 28 }}>Sign in with an authorised church administrator or staff account.</p>
      <form onSubmit={signIn} style={{ display: "grid", gap: 12 }}>
        <label htmlFor="staff-email" style={{ fontSize: 11, letterSpacing: ".12em", color: "#d5bd87" }}>EMAIL ADDRESS</label>
        <input id="staff-email" type="email" autoComplete="username" inputMode="email" required value={email} onChange={(event) => setEmail(event.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: 14, borderRadius: 10, border: "1px solid #465044", background: "#111a13", color: "#fff", fontSize: 16 }} />
        <label htmlFor="staff-password" style={{ marginTop: 8, fontSize: 11, letterSpacing: ".12em", color: "#d5bd87" }}>PASSWORD</label>
        <input id="staff-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: 14, borderRadius: 10, border: "1px solid #465044", background: "#111a13", color: "#fff", fontSize: 16 }} />
        <button type="submit" disabled={busy} style={{ marginTop: 12, padding: 15, border: 0, borderRadius: 10, background: "#c7a96c", color: "#10140f", fontWeight: 700, cursor: busy ? "wait" : "pointer", opacity: busy ? .7 : 1 }}>{busy ? "Verifying access…" : "Sign in securely"}</button>
      </form>
      {error && <p role="alert" style={{ marginTop: 18, color: "#ffb4a9", lineHeight: 1.5 }}>{error}</p>}
      <p style={{ marginTop: 24, color: "#969d91", fontSize: 13, lineHeight: 1.6 }}>Member access is available through the <a href="/account" style={{ color: "#d5bd87" }}>member account</a>.</p>
    </section>
  </main>;
}
