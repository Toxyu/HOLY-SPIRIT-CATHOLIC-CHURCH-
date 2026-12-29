"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

type AuthGateContextValue = { requireSignIn: (resume?: () => void | Promise<void>, reason?: string) => void };
const AuthGateContext = createContext<AuthGateContextValue | null>(null);

export function useChurchAuthGate() {
  const value = useContext(AuthGateContext);
  if (!value) throw new Error("useChurchAuthGate must be used inside ChurchAuthGateProvider");
  return value;
}

export function ChurchAuthGateProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [reason, setReason] = useState("Sign in to continue securely.");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const resumeRef = useRef<(() => void | Promise<void>) | null>(null);
  const requireSignIn = useCallback((resume?: () => void | Promise<void>, why?: string) => {
    resumeRef.current = resume ?? null;
    setReason(why || "Sign in or create an account to continue.");
    setError("");
    setMessage("");
    setMode("login");
    setOpen(true);
  }, []);

  useEffect(() => {
    const onRequired = (event: Event) => {
      const detail = (event as CustomEvent<{ reason?: string }>).detail;
      requireSignIn(undefined, detail?.reason);
    };
    const onAccountLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const url = new URL(anchor.href, window.location.href);
      const privateAccount = url.pathname === "/account" || url.pathname.startsWith("/account/");
      const privateResource = url.pathname.startsWith("/api/resources/") && url.pathname.endsWith("/download");
      const privateReceipt = url.pathname === "/api/account/receipts" || url.pathname.startsWith("/api/account/receipts/");
      if (url.origin !== window.location.origin || !(privateAccount || privateResource || privateReceipt)) return;
      event.preventDefault();
      const destination = url.pathname + url.search + url.hash;
      fetch("/api/auth/session", { cache: "no-store" })
        .then(response => {
          if (response.ok) window.location.assign(destination);
          else requireSignIn(() => window.location.assign(destination), "Sign in or create an account to open your private church account.");
        })
        .catch(() => requireSignIn(() => window.location.assign(destination), "Sign in or create an account to open your private church account."));
    };
    window.addEventListener("church:auth-required", onRequired);
    document.addEventListener("click", onAccountLink, true);
    return () => {
      window.removeEventListener("church:auth-required", onRequired);
      document.removeEventListener("click", onAccountLink, true);
    };
  }, [requireSignIn]);

  function close() {
    if (busy) return;
    setOpen(false);
    setError("");
    setMessage("");
    resumeRef.current = null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "signup" && password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    if (mode === "signup" && password.length < 12) {
      setError("Use a password with at least 12 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(mode === "login" ? "/api/auth/login" : "/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: name, phone, email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to continue.");
      if (mode === "signup" && data.confirmationRequired) {
        setMessage(data.message || "Check your email to confirm your account, then sign in here.");
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        return;
      }
      setOpen(false);
      setPassword("");
      setConfirmPassword("");
      const resume = resumeRef.current;
      resumeRef.current = null;
      if (resume) await resume();
      else window.location.reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGateContext.Provider value={{ requireSignIn }}>
      {children}
      {open && (
        <div className="church-auth-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <section className="church-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="church-auth-title">
            <button className="church-auth-close" type="button" onClick={close} aria-label="Close sign-in window">×</button>
            <p className="church-auth-eyebrow">HOLY SPIRIT CATHOLIC CHURCH</p>
            <h2 id="church-auth-title">{mode === "login" ? "Welcome back." : "Join our community."}</h2>
            <p className="church-auth-reason">{reason}</p>
            <div className="church-auth-switch" role="tablist" aria-label="Account access">
              <button type="button" role="tab" aria-selected={mode === "login"} className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); setMessage(""); }}>Sign in</button>
              <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Create account</button>
            </div>
            <form className="church-auth-form" onSubmit={submit}>
              {mode === "signup" && <>
                <label htmlFor="church-auth-name">Full name</label>
                <input id="church-auth-name" autoFocus={mode === "signup"} value={name} onChange={event => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={100} required />
                <label htmlFor="church-auth-phone">Phone number (optional)</label>
                <input id="church-auth-phone" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" inputMode="tel" placeholder="07XX XXX XXX" />
              </>}
              <label htmlFor="church-auth-email">Email address</label>
              <input id="church-auth-email" type="email" autoFocus={mode === "login"} value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required />
              <label htmlFor="church-auth-password">Password</label>
              <div className="church-auth-password"><input id="church-auth-password" type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 12 : 1} maxLength={128} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? "Hide" : "Show"}</button></div>
              {mode === "login" && <p style={{ textAlign: "right", margin: "4px 0 8px" }}><a href="/account/forgot-password" style={{ color: "#d5bd87" }}>Forgot password?</a></p>}
              {mode === "signup" && <>
                <label htmlFor="church-auth-confirm">Confirm password</label>
                <div className="church-auth-password"><input id="church-auth-confirm" type={showConfirm ? "text" : "password"} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={12} maxLength={128} required /><button type="button" onClick={() => setShowConfirm(value => !value)} aria-label={showConfirm ? "Hide confirmation password" : "Show confirmation password"}>{showConfirm ? "Hide" : "Show"}</button></div>
                {confirmPassword.length > 0 && <p className={confirmPassword === password ? "church-auth-match" : "church-auth-error"}>{confirmPassword === password ? "Passwords match." : "Passwords do not match."}</p>}
              </>}
              <button className="church-auth-submit" type="submit" disabled={busy || (mode === "signup" && (password.length < 12 || password !== confirmPassword))}>{busy ? "Please wait…" : mode === "login" ? "Sign in and continue" : "Create account"}</button>
            </form>
            {error && <p className="church-auth-error" role="alert">{error}</p>}
            {message && <p className="church-auth-message" role="status">{message}</p>}
            <p className="church-auth-privacy">Your password is securely handled by the church identity service. Never share your password or M-Pesa PIN.</p>
          </section>
        </div>
      )}
    </AuthGateContext.Provider>
  );
}
