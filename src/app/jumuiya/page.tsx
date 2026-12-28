import styles from "@/app/portal.module.css";

export const metadata = {
  title: "Jumuiya - Small Christian Communities | Holy Spirit Catholic Church",
  description: "Find your Small Christian Community at Holy Spirit Catholic Church, Ruai.",
};

const zones = [
  {
    name: "Mount Olive",
    communities: ["St Anthony", "St Rita", "St Agatha", "St Dominic Savio"],
  },
  {
    name: "Mount Tabor",
    communities: ["St Teresia of Avilla", "St Don Bosco", "Charles Lwanga", "St Joseph Mukasa"],
  },
  {
    name: "Mount Nebo",
    communities: ["St Fransisco", "St Lucia", "St Jacinta"],
  },
  {
    name: "Mount Moriah",
    communities: ["St James", "St Camillus", "Archangel Raphael"],
  },
];

export default function JumuiyaPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/">
          <span>✦</span>
          <b>HOLY SPIRIT<small>CATHOLIC CHURCH · RUAI</small></b>
        </a>
        <nav aria-label="Main navigation">
          <a href="/">Home</a>
          <a href="/groups">Groups</a>
          <a href="/community">Community</a>
          <a href="/calendar">Calendar</a>
        </nav>
        <a className={styles.back} href="/">← Home</a>
      </header>

      <section className={styles.hero}>
        <div className={styles.glow} />
        <p className={styles.eyebrow}>COMMUNITY / JUMUIYA</p>
        <h1>Jumuiya</h1>
        <p>
          Our Jumuiya are small Christian communities where families pray together,
          share the Word, support one another, and grow in faith. Find your Jumuiya and join.
        </p>
        <div className={styles.heroLinks}>
          <a href="/community">Community life ↗</a>
          <a href="/calendar">View parish calendar ↗</a>
        </div>
        <span className={styles.seal}>✝</span>
      </section>

      <section className={styles.content}>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>FOUR ZONES · ONE PARISH FAMILY</p>
          <h2>Find your <em>Jumuiya.</em></h2>
          <p>
            Explore the Small Christian Communities within each parish zone.
            Join a community to pray, share faith and walk together.
          </p>
        </div>

        <div className={styles.resourceGrid}>
          {zones.map((zone) => (
            <article className={styles.resource} key={zone.name}>
              <span className={styles.resourceIcon}>✝</span>
              <span className={styles.label}>PARISH ZONE</span>
              <h3>{zone.name}</h3>
              <p>Small Christian Communities</p>
              <ul>
                {zone.communities.map((community) => (
                  <li key={community}>{community}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        <div className={styles.panel} style={{ marginTop: 24 }}>
          <span className={styles.label}>GROW TOGETHER IN FAITH</span>
          <h3>There is a place for you in our parish family.</h3>
          <p>
            Connect with your community, take part in prayer and fellowship,
            and follow parish activities and announcements.
          </p>
          <a className={styles.primaryLink} href="/community">Explore community life ↗</a>
        </div>
      </section>

      <footer className={styles.footer}>
        <a href="/">✦ Holy Spirit Catholic Church</a>
        <span>Ruai Parish · St. Peter&apos;s</span>
        <a href="/groups">Church groups ↗</a>
      </footer>
    </main>
  );
}
