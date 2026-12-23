import { siteConfig } from "@/lib/site";

const pillars = [
  {
    number: "01",
    title: "Faith & worship",
    text: "A trusted place for approved service information, formation resources and parish life.",
  },
  {
    number: "02",
    title: "Youth & ministries",
    text: "Bring ministry activities, youth programmes, volunteering and registrations together.",
  },
  {
    number: "03",
    title: "Community care",
    text: "Connect neighbours with outreach initiatives, practical support and local opportunities.",
  },
];

const planned = [
  ["Church calendar", "Services, feast days, meetings and community events."],
  ["News & notices", "Leadership-approved updates with clear publication dates."],
  ["Youth & ministries", "Programmes, activity registration and coordinator workspaces."],
  ["Stewardship", "A future secure giving and receipt experience, subject to finance approval."],
];

export default function HomePage() {
  return (
    <main>
      <header className="site-header">
        <a className="brand" href="/" aria-label="Holy Spirit Catholic Church home">
          <span className="brand-mark" aria-hidden="true">✦</span>
          <span><strong>HOLY SPIRIT</strong><small>CATHOLIC CHURCH</small></span>
        </a>
        <nav aria-label="Main navigation">
          {siteConfig.navigation.slice(1).map((item) => (
            <a key={item.href} href={item.href}>{item.label}</a>
          ))}
        </nav>
        <a className="header-link" href="#contact">Get in touch <span aria-hidden="true">↗</span></a>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> {siteConfig.context}</p>
          <h1>A community rooted in <em>faith.</em><br />Growing together.</h1>
          <p className="hero-intro">
            A digital home for worship, church activities, youth, ministries and
            service to the community around us.
          </p>
          <div className="hero-actions">
            <a className="button button-primary" href="#activities">Explore our activities <span>→</span></a>
            <a className="text-link" href="#community">Discover our community</a>
          </div>
          <p className="hero-note">Faith · Fellowship · Service</p>
        </div>
        <aside className="hero-panel" aria-label="Platform introduction">
          <div className="panel-top"><span className="live-dot" /> OUR COMMUNITY, CONNECTED</div>
          <div className="cross-symbol" aria-hidden="true">✝</div>
          <p className="panel-quote">“Many parts.<br />One body.”</p>
          <p className="panel-caption">A shared space to participate, serve and grow.</p>
          <div className="panel-rule" />
          <span className="panel-small">HOLY SPIRIT CATHOLIC CHURCH</span>
        </aside>
      </section>

      <section className="pillars section-wrap" id="community">
        <div className="section-heading">
          <p className="eyebrow">OUR FOUNDATION</p>
          <h2>More than a noticeboard.<br /><em>A connected community.</em></h2>
        </div>
        <div className="pillar-grid">
          {pillars.map((pillar) => (
            <article className="pillar-card" key={pillar.number}>
              <span className="card-number">{pillar.number}</span>
              <h3>{pillar.title}</h3>
              <p>{pillar.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="activities-section" id="activities">
        <div className="section-wrap">
          <div className="section-heading split-heading">
            <div><p className="eyebrow">THE DIGITAL PARISH EXPERIENCE</p><h2>Everything important,<br /><em>in one place.</em></h2></div>
            <p className="heading-aside">Designed around the real rhythm of church and community life — with clarity, care and accountability.</p>
          </div>
          <div className="feature-list">
            {planned.map(([title, description], index) => (
              <article className="feature-row" key={title}>
                <span>0{index + 1}</span><h3>{title}</h3><p>{description}</p><span className="feature-arrow" aria-hidden="true">↗</span>
              </article>
            ))}
          </div>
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
