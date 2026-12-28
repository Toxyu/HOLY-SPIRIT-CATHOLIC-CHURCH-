"use client";

import { useEffect, useState } from "react";
import { siteConfig } from "@/lib/site";

const ministries = [
  { number: "01", title: "CWA", text: "Catholic Women Association", href: "/groups/cwa" },
  { number: "02", title: "CMA", text: "Catholic Men Association", href: "/groups/cma" },
  { number: "03", title: "MYM", text: "Movement of Young Catholics", href: "/groups/mym" },
  { number: "04", title: "YSC", text: "Young Students and community", href: "/groups/ysc" },
  { number: "05", title: "Youth", text: "Youth activities, calendar and updates", href: "/youth" },
];
const services = [
  { title: "Church groups", description: "Explore CWA, CMA, MYM, YSC and youth communities.", href: "/groups" },
  { title: "Church calendar", description: "View the calendar and published church activities.", href: "/calendar" },
  { title: "Giving", description: "View the church giving categories and contribution details.", href: "/giving" },
  { title: "Faith resources", description: "Browse available faith and formation resources.", href: "/resources" },
  { title: "Mass readings & pamphlets", description: "Find published Mass readings, parish pamphlets and weekly booklets.", href: "/resources?category=Pamphlets" },
  { title: "Mass songs", description: "Browse published Mass song copies and worship materials.", href: "/resources?category=Mass%20Songs" },
  { title: "Community", description: "Find community care, service and local notices.", href: "/community" },
  { title: "USSD mobile access", description: "Access giving options and today's church announcement from a basic phone.", href: "/ussd" },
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
          <a className="header-link" href="#contact">Contact <span aria-hidden="true">↗</span></a>
        </div>
      </header>

      <section className="hero">
        <div className="hero-video" aria-hidden="true">
          <iframe
            src="https://www.youtube-nocookie.com/embed/IK5Q32-_1O0?autoplay=1&mute=1&controls=0&loop=1&playlist=IK5Q32-_1O0&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1"
            title="Holy Spirit background video"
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
          <h1>Come, Holy Spirit.<br /><em>Renew the earth.</em></h1>
          <p className="hero-intro">Welcome to Holy Spirit Catholic Church, an outstation of St Peter’s, Ruai Parish. Find church groups, activities, faith resources and community information.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="/calendar">View church calendar <span>→</span></a>
            <a className="text-link" href="/groups">Explore church groups</a>
          </div>
          <p className="hero-note">Faith · Fellowship · Service</p>
        </div>
        <aside className="hero-panel" aria-label="Church identity">
          <div className="panel-top"><span className="live-dot" /> HOLY SPIRIT CATHOLIC CHURCH</div>
          <div className="sacred-art" aria-hidden="true"><span className="halo" /><span className="dove">✧</span><span className="cross-symbol">✝</span></div>
          <p className="panel-quote">“Come, Holy Spirit.”</p>
          <p className="panel-caption">Renew the face of the earth.</p>
          <div className="panel-rule" /><span className="panel-small">ST PETER’S · RUAI PARISH</span>
        </aside>
        <div className="scroll-cue" aria-hidden="true"><span /> SCROLL TO EXPLORE</div>
      </section>

      <section className="church-history section-wrap" id="church-history">
        <div className="church-history-heading">
          <p className="eyebrow">OUR PARISH · RUAI</p>
          <h2>Our church, <em>past and future.</em></h2>
          <p>A proposed new home for the Holy Spirit Catholic Church community in Ruai, Nairobi County.</p><blockquote className="proposal-scripture"><p>“Built on the foundation of the apostles and prophets, with Christ Jesus himself as the chief cornerstone.”</p><cite>Ephesians 2:20–21</cite></blockquote>
        </div>
        <div className="church-history-gallery">
          <figure className="church-history-figure">
            <img src="https://raw.githubusercontent.com/Toxyu/HOLY-SPIRIT-CATHOLIC-CHURCH-/main/holy%20spirit%20church%20project/old%20church.jpeg" alt="The original Holy Spirit Church building at St Peter's Parish, Ruai." loading="lazy" />
            <figcaption>Old Church</figcaption>
          </figure>
          <figure className="church-history-figure">
            <img src="https://raw.githubusercontent.com/Toxyu/HOLY-SPIRIT-CATHOLIC-CHURCH-/main/holy%20spirit%20church%20project/new%20church.jpeg" alt="Proposed Holy Spirit Church building design." loading="lazy" />
            <figcaption>New Church Proposal · Ruai, Nairobi County</figcaption>
          </figure>
        </div>
        <p className="proposal-motto">“Go up to the hills and bring wood and build the house, that I may take pleasure in it and that I may be glorified, says the Lord.” <strong>Haggai 1:8</strong></p>
        <div className="church-resource-shortcuts">
          <a href="/resources?category=Mass%20Readings">Mass readings ↗</a>
          <a href="/resources?category=Pamphlets">Pamphlet copies · KES 20 ↗</a>
          <a href="/resources?category=Mass%20Songs">Mass song copies · KES 20 ↗</a>
        </div>
      </section>

      <section className="pillars section-wrap" id="community">
        <div className="section-heading"><p className="eyebrow">CHURCH COMMUNITIES</p><h2>Many communities.<br /><em>One church family.</em></h2></div>
        <div className="pillar-grid">{ministries.map((group) => <a className="pillar-card" href={group.href} key={group.number}><span className="card-number">{group.number}</span><h3>{group.title}</h3><p>{group.text}</p><span className="feature-arrow" aria-hidden="true">↗</span></a>)}</div>
      </section>

      <section className="activities-section" id="activities">
        <div className="section-wrap">
          <div className="section-heading split-heading"><div><p className="eyebrow">CHURCH INFORMATION & SERVICES</p><h2>Church life,<br /><em>within reach.</em></h2></div><p className="heading-aside">Access the church’s main information areas and published activities.</p></div>
          <div className="feature-list">{services.map((service, index) => <a className="feature-row" href={service.href} key={service.href}><span>0{index + 1}</span><h3>{service.title}</h3><p>{service.description}</p><span className="feature-arrow" aria-hidden="true">↗</span></a>)}</div>
        </div>
      </section>

      <section className="news-section section-wrap" id="news">
        <div><p className="eyebrow">STAY CONNECTED</p><h2>Worship together.<br /><em>Serve together.</em></h2></div>
        <div className="news-note"><p>Visit the calendar for published activities, or contact the church for service information and community enquiries.</p><a href="/calendar" className="text-link">View church calendar ↗</a></div>
      </section>
      <footer id="contact">
        <div className="footer-main"><div className="brand footer-brand"><span className="brand-mark">✦</span><span><strong>HOLY SPIRIT</strong><small>CATHOLIC CHURCH</small></span></div><p>Faith in action. Community in connection.</p></div>
        <div className="footer-socials" aria-label="Holy Spirit Catholic Church social media references">
          <p className="footer-socials-label">FOLLOW OUR COMMUNITY</p>
          <div className="footer-social-list">
            <div className="footer-social-item" role="img" aria-label="Instagram social profile link coming soon"><span className="footer-social-icon instagram-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle className="social-dot" cx="17.5" cy="6.5" r="1"/></svg></span><span>Instagram</span><small>Coming soon</small></div>
            <div className="footer-social-item" role="img" aria-label="Facebook social profile link coming soon"><span className="footer-social-icon facebook-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 21v-8h3l.5-4H14V7c0-1.2.4-2 2-2h2V1.4C17.1 1.2 16 1 14.5 1 11.3 1 9 2.9 9 6.4V9H6v4h3v8z"/></svg></span><span>Facebook</span><small>Coming soon</small></div>
            <div className="footer-social-item" role="img" aria-label="TikTok social profile link coming soon"><span className="footer-social-icon tiktok-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.6 7.1a6.1 6.1 0 0 1-3.8-1.3v8.1a6.2 6.2 0 1 1-5.3-6.1v3.3a2.9 2.9 0 1 0 2 2.8V1.5h3.3c.2 2.1 1.7 3.8 3.8 4.1v1.5Z"/></svg></span><span>TikTok</span><small>Coming soon</small></div>
            <div className="footer-social-item" role="img" aria-label="YouTube social profile link coming soon"><span className="footer-social-icon youtube-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.7V8.3l6.3 3.7-6.3 3.7Z"/></svg></span><span>YouTube</span><small>Coming soon</small></div>
          </div>
        </div>
        <div className="footer-bottom"><span>{siteConfig.locationLabel}</span><span>St Peter’s, Ruai Parish</span></div>
      </footer>
    </main>
  );
}
