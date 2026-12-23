"use client";

import { useState } from "react";
import styles from "@/app/portal.module.css";

export default function AccountPage() {
  const [mode,setMode]=useState<"login"|"signup">("login");
  const [name,setName]=useState(""); const [phone,setPhone]=useState("");
  const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError("");setMessage("");
    try {
      const response=await fetch(mode==="login"?"/api/auth/login":"/api/auth/signup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({displayName:name,phone,email,password})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Unable to continue.");
      if(mode==="signup"&&data.confirmationRequired){setMessage(data.message||"Check your email to confirm your account.");setMode("login");setPassword("");}
      else window.location.assign("/account");
      if(data.message)setMessage(data.message);
    } catch(e) {setError(e instanceof Error?e.message:"Unable to continue.");}
    finally{setBusy(false);}
  }
  return <main className={styles.page}><header className={styles.header}><a className={styles.brand} href="/"><span>✦</span><b>HOLY SPIRIT<small>CATHOLIC CHURCH · RUAI</small></b></a><nav><a href="/">Home</a><a href="/groups">Groups</a><a href="/calendar">Calendar</a><a href="/youth">Youth</a></nav><a className={styles.back} href="/">← Home</a></header><section className={styles.hero}><div className={styles.glow}/><p className={styles.eyebrow}>MEMBER ACCESS · HOLY SPIRIT OUTSTATION</p><h1>Your church account</h1><p>Secure access to your profile and group participation.</p><span className={styles.seal}>✝</span></section><section className={styles.content}><div className={styles.panel} style={{maxWidth:560,margin:"0 auto"}}><div className={styles.choiceGrid}><button type="button" className={mode==="login"?styles.chosen:""} onClick={()=>{setMode("login");setError("");setMessage("")}}>Sign in</button><button type="button" className={mode==="signup"?styles.chosen:""} onClick={()=>{setMode("signup");setError("");setMessage("")}}>Create account</button></div><h2>{mode==="login"?"Welcome back.":"Join the church community."}</h2><p className={styles.muted}>{mode==="login"?"Use your registered email and password.":"Create a member account. Email confirmation may be required."}</p><form onSubmit={submit}>{mode==="signup"&&<><label className={styles.label} htmlFor="display-name">FULL NAME</label><input id="display-name" value={name} onChange={e=>setName(e.target.value)} autoComplete="name" minLength={2} maxLength={100} required/><label className={styles.label} htmlFor="phone">PHONE (OPTIONAL)</label><input id="phone" value={phone} onChange={e=>setPhone(e.target.value)} autoComplete="tel" inputMode="tel" placeholder="07XX XXX XXX"/></>}<label className={styles.label} htmlFor="email">EMAIL ADDRESS</label><input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" required/><label className={styles.label} htmlFor="password">PASSWORD</label><input id="password" type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==="login"?"current-password":"new-password"} minLength={mode==="signup"?12:1} maxLength={128} required/><button className={styles.primary} type="submit" disabled={busy}>{busy?"Please wait…":mode==="login"?"Sign in securely":"Create account"}</button></form>{error&&<p className={styles.notice} role="alert">{error}</p>}{message&&<p className={styles.notice} role="status">{message}</p>}<p className={styles.muted}>Your password is handled by the church identity service and is never stored in this website’s database.</p></div></section><footer className={styles.footer}><a href="/">✦ Holy Spirit Catholic Church</a><span>Ruai Parish · St. Peter's</span><a href="/groups">Church groups ↗</a></footer></main>;
}
