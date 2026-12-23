"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site";

const pillars = [
  { number: "01", title: "Faith & worship", text: "A trusted place for approved service information, formation resources and parish life." },
  { number: "02", title: "Youth & ministries", text: "Bring ministry activities, youth programmes, volunteering and registrations together." },
  { number: "03", title: "Community care", text: "Connect neighbours with outreach initiatives, practical support and local opportunities." },
];
const planned = [
  ["Church calendar", "Services, feast days, meetings and community events."],
  ["News & notices", "Leadership-approved updates with clear publication dates."],
  ["Youth & ministries", "Programmes, activity registration and coordinator workspaces."],
  ["Stewardship", "A future secure giving and receipt experience, subject to finance approval."],
];
const themes = [
  { id: "parchment", label: "Parchment", mark: "✧" },
  { id: "midnight", label: "Midnight", mark: "☾" },
  { id: "pentecost", label: "Pentecost", mark: "✹" },
] as const;

export default function HomePage() {
  const [theme, setTheme] = useState<(typeof themes)[number]["id"]>("parchment");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("holy-spirit-theme");
      if (themes.some((item) => item.id === saved)) setTheme(saved as (typeof themes)[number]["id"]);
    } catch {}
  }, []);
  function changeTheme(next: (typeof themes)[number]["id"]) {
    setTheme(next);
    document.documentElement.dataset.churchTheme = next;
    document.querySelectorAll<HTMLElement>("main").forEach((node) => { node.dataset.theme = next; });
    try { localStorage.setItem("holy-spirit-theme", next); } catch {}
  }
  return (
    <main data-theme={theme}>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Holy Spirit Catholic Church home">
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span><strong>HOLY SPIRIT</strong><small>CATHOLIC CHURCH</small></span>
        </a>
        <nav aria-label="Main navigation">
          {siteConfig.navigation.slice(1).map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
        </nav>
        <div className="header-actions">
          <div className="theme-switcher" role="group" aria-label="Choose website theme">
            {themes.map((item) => <button key={item.id} type="button" className={theme === item.id ? "theme-choice active" : "theme-choice"} onClick={() => changeTheme(item.id)} aria-pressed={theme === item.id} title={item.label}><span>{item.mark}</span><small>{item.label}</small></button>)}
          </div>
          <a className="header-link" href="#contact">Get in touch <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      <section className="hero">
        <div className="hero-video" aria-hidden="true">
          <iframe
            src="https://www.youtube-nocookie.com/embed/IK5Q32-_1O0?autoplay=1&mute=1&controls=0&loop=1&playlist=IK5Q32-_1O0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1"
            title="Continuous Holy Spirit dove background video"
            allow="autoplay; encrypted-media; picture-in-picture"
            loading="eager"
            referrerPolicy="strict-origin-when-cross-origin"
            tabIndex={-1}
            frameBorder="0"
          />
        </div>
        <div className="hero-overlay" />
        <div className="hero-copy">
          <p className="eyebrow"><span /> {siteConfig.context}</p>
          <h1>A community rooted in <em>faith.</em><br />Growing together.</h1>
          <p className="hero-intro">A digital home for worship, church activities, youth, ministries and service to the community around us.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#activities">Explore our activities <span>→</span></a>
            <a className="text-link" href="#community">Discover our community</a>
          </div>
          <p className="hero-note">Faith · Fellowship · Service</p>
        </div>
        <aside className="hero-panel" aria-label="Platform introduction">
          <div className="panel-top"><span className="live-dot" /> A LIGHT FOR OUR COMMUNITY</div>
          <div className="sacred-art" aria-hidden="true"><span className="halo" /><span className="dove">✧</span><span className="cross-symbol">✝</span></div>
          <p className="panel-quote">“Come, Holy Spirit.”</p>
          <p className="panel-caption">Renew the face of the earth.</p>
          <div className="panel-rule" /><span className="panel-small">HOLY SPIRIT CATHOLIC CHURCH</span>
        </aside>
        <div className="scroll-cue" aria-hidden="true"><span /> SCROLL TO EXPLORE</div>
      </section>

      <section className="pillars section-wrap" id="community">
        <div className="section-heading"><p className="eyebrow">OUR FOUNDATION</p><h2>More than a noticeboard.<br /><em>A connected community.</em></h2></div>
        <div className="pillar-grid">{pillars.map((pillar) => <article className="pillar-card" key={pillar.number}><span className="card-number">{pillar.number}</span><h3>{pillar.title}</h3><p>{pillar.text}</p></article>)}</div>
      </section>

      <section className="activities-section" id="activities">
        <div className="section-wrap">
          <div className="section-heading split-heading"><div><p className="eyebrow">THE DIGITAL PARISH EXPERIENCE</p><h2>Everything important,<br /><em>in one place.</em></h2></div><p className="heading-aside">Designed around the real rhythm of church and community life — with clarity, care and accountability.</p></div>
          <div className="feature-list">{planned.map(([title, description], index) => <article className="feature-row" key={title}><span>0{index + 1}</span><h3>{title}</h3><p>{description}</p><span className="feature-arrow" aria-hidden="true">↗</span></article>)}</div>
        </div>
      </section>

      <section className="news-section section-wrap" id="news">
        <div><p className="eyebrow">BUILT WITH PURPOSE</p><h2>One community.<br /><em>Many ways to serve.</em></h2></div>
        <div className="news-note"><p>This is the first platform foundation. Approved news, live events, member accounts, giving and administration will be introduced in carefully tested phases.</p><a href="#contact" className="text-link">Talk to the project team ↗</a></div>
      </section>
      <footer id="contact">
        <div className="footer-main"><div className="brand footer-brand"><span className="brand-mark">✦</span><span><strong>HOLY SPIRIT</strong><small>CATHOLIC CHURCH</small></span></div><p>Faith in action. Community in connection.</p></div>
        <div className="footer-bottom"><span>{siteConfig.locationLabel}</span><span>Church information is published subject to authorised approval.</span></div>
      </footer>
    </main>
  );
}
