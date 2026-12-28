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
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem("holy-spirit-theme"); } catch {}
    const valid = themes.some((item) => item.id === saved) ? saved as ThemeId : "parchment";
    setTheme(valid);
    applyTheme(valid);
    // Show the welcome only once per browser tab/session. sessionStorage
    // survives full page loads and internal route changes, but resets for a new visit.
    const welcomeKey = "holy-spirit-welcome-seen-v1";
    let shouldShowWelcome = false;
    try {
      shouldShowWelcome = window.sessionStorage.getItem(welcomeKey) !== "1";
      if (shouldShowWelcome) window.sessionStorage.setItem(welcomeKey, "1");
    } catch {
      // If storage is unavailable, preserve the welcome for this document only.
      shouldShowWelcome = true;
    }
    if (shouldShowWelcome) setShowWelcome(true);
  }, []);

  useEffect(() => {
    if (!showWelcome) return;
    const timer = window.setTimeout(() => setShowWelcome(false), 5600);
    return () => window.clearTimeout(timer);
  }, [showWelcome]);

  function choose(next: ThemeId) {
    setTheme(next);
    applyTheme(next);
  }

  function enter() {
    setShowWelcome(false);
  }

  return (
    <>
      {children}
      {showWelcome && (
        <div className="welcome-stage" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
          <div className="welcome-atmosphere" aria-hidden="true">
            <span className="welcome-cathedral-glow" />
            <span className="welcome-halo" />
            <span className="welcome-window"><i /><i /><i /><b /></span>
            <span className="welcome-cross">✝</span>
            <span className="welcome-dove">🕊</span>
            <span className="welcome-ray ray-one" /><span className="welcome-ray ray-two" />
            <span className="welcome-star star-one">✧</span><span className="welcome-star star-two">✦</span>
            <span className="welcome-star star-three">✧</span>
          </div>
          <div className="welcome-content">
            <p className="welcome-kicker">ST PETER’S · RUAI PARISH</p>
            <div className="welcome-emblem" aria-hidden="true"><span>✝</span><i>✧</i></div>
            <p className="welcome-overline">A PLACE OF FAITH · FELLOWSHIP · SERVICE</p>
            <h1 id="welcome-title">Come, Holy Spirit.<br /><em>Welcome home.</em></h1>
            <p className="welcome-subtitle">May the peace of Christ be with you.</p>
            <div className="welcome-divider" aria-hidden="true"><span /><b>✦</b><span /></div>
            <p className="welcome-church-name">HOLY SPIRIT CATHOLIC CHURCH</p>
            <p className="welcome-location">RUAI · NAIROBI, KENYA</p>
            <div className="welcome-themes" role="group" aria-label="Choose the website atmosphere">
              {themes.map((item) => (
                <button key={item.id} type="button" className={theme === item.id ? "welcome-theme selected" : "welcome-theme"} onClick={() => choose(item.id)} aria-pressed={theme === item.id}>
                  <span className={"theme-swatch " + item.id}><span>{item.symbol}</span></span>
                  <span className="theme-copy"><strong>{item.name}</strong><small>{item.description}</small><i>{item.tone}</i></span>
                  <span className="theme-check" aria-hidden="true">{theme === item.id ? "✓" : ""}</span>
                </button>
              ))}
            </div>
            <button className="welcome-enter" type="button" onClick={enter}>ENTER THE CHURCH WEBSITE <span aria-hidden="true">→</span></button>
            <p className="welcome-footnote">Your visit begins with faith. This welcome appears once per visit.</p>
          </div>
          <button className="welcome-skip" type="button" onClick={enter} aria-label="Skip introduction">Skip intro ↗</button>
          <div className="welcome-progress" aria-hidden="true"><span /></div>
        </div>
      )}
    </>
  );
}
