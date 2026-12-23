"use client";

import { useEffect, useState } from "react";

const themes = [
  { id: "parchment", name: "Sacred Parchment", description: "Warm manuscript, forest green and antique gold.", symbol: "✧", tone: "PARISH HERITAGE" },
  { id: "midnight", name: "Midnight Cathedral", description: "A quiet cathedral atmosphere with deep blue and candlelight.", symbol: "☾", tone: "CONTEMPLATIVE" },
  { id: "pentecost", name: "Pentecost Flame", description: "A rich liturgical palette inspired by fire and celebration.", symbol: "✹", tone: "CELEBRATION" },
] as const;

type ThemeId = (typeof themes)[number]["id"];

function applyTheme(theme: ThemeId) {
  document.documentElement.dataset.churchTheme = theme;
  document.querySelectorAll<HTMLElement>("main").forEach((node) => {
    node.dataset.theme = theme;
  });
  try { localStorage.setItem("holy-spirit-theme", theme); } catch {}
}

export function ThemeExperience({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeId>("parchment");
  const [ready, setReady] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    let welcomed = false;
    try {
      saved = localStorage.getItem("holy-spirit-theme");
      welcomed = localStorage.getItem("holy-spirit-welcomed") === "yes";
    } catch {}
    const valid = themes.some((item) => item.id === saved) ? saved as ThemeId : "parchment";
    setTheme(valid);
    applyTheme(valid);
    setShowWelcome(!welcomed);
    setReady(true);
  }, []);

  function choose(next: ThemeId) {
    setTheme(next);
    applyTheme(next);
  }

  function enter() {
    try { localStorage.setItem("holy-spirit-welcomed", "yes"); } catch {}
    setShowWelcome(false);
  }

  return (
    <>
      {children}
      {ready && showWelcome && (
        <div className="welcome-stage" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
          <div className="welcome-atmosphere" aria-hidden="true"><span className="welcome-halo" /><span className="welcome-cross">✝</span><span className="welcome-star star-one">✧</span><span className="welcome-star star-two">✦</span></div>
          <div className="welcome-content">
            <p className="welcome-kicker">ST PETER’S · RUAI PARISH</p>
            <div className="welcome-emblem" aria-hidden="true">✝</div>
            <p className="welcome-overline">WELCOME TO</p>
            <h1 id="welcome-title">Holy Spirit<br /><em>Catholic Church</em></h1>
            <p className="welcome-subtitle">Choose the atmosphere for your visit.</p>
            <div className="welcome-themes" role="group" aria-label="Choose a visual theme">
              {themes.map((item) => (
                <button key={item.id} type="button" className={theme === item.id ? "welcome-theme selected" : "welcome-theme"} onClick={() => choose(item.id)} aria-pressed={theme === item.id}>
                  <span className={"theme-swatch " + item.id}><span>{item.symbol}</span></span>
                  <span className="theme-copy"><strong>{item.name}</strong><small>{item.description}</small><i>{item.tone}</i></span>
                  <span className="theme-check" aria-hidden="true">{theme === item.id ? "✓" : ""}</span>
                </button>
              ))}
            </div>
            <button className="welcome-enter" type="button" onClick={enter}>Enter the church <span aria-hidden="true">→</span></button>
            <p className="welcome-footnote">Your chosen theme will be remembered on this device.</p>
          </div>
        </div>
      )}
    </>
  );
}
