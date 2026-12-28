import styles from "@/app/portal.module.css";
export const metadata = { title: "Jumia Marketplace | Holy Spirit Catholic Church" };
export default function JumiaPage() {
 return <main className={styles.page}>
  <header className={styles.header}><a className={styles.brand} href="/"><span>✦</span><b>HOLY SPIRIT<small>CATHOLIC CHURCH · RUAI</small></b></a><nav><a href="/">Home</a><a href="/groups">Groups</a><a href="/resources">Resources</a></nav><a className={styles.back} href="/">← Home</a></header>
  <section className={styles.hero}><div className={styles.glow}/><p className={styles.eyebrow}>COMMUNITY MARKETPLACE</p><h1>Jumia</h1><p>Browse products through Jumia Kenya. Purchases and payments are completed securely on Jumia.</p><div className={styles.heroLinks}><a href="https://www.jumia.co.ke/" target="_blank" rel="noopener noreferrer">Visit Jumia Kenya ↗</a></div><span className={styles.seal}>↗</span></section>
  <section className={styles.content}><div className={styles.panel}><span className={styles.label}>OFFICIAL EXTERNAL MARKETPLACE</span><h2>Shop on Jumia Kenya</h2><p>Product availability, pricing, checkout, delivery and refunds are managed by Jumia. The church site does not collect Jumia payment details.</p><a className={styles.primaryLink} href="https://www.jumia.co.ke/" target="_blank" rel="noopener noreferrer">Continue to Jumia ↗</a></div></section>
  <footer className={styles.footer}><a href="/">✦ Holy Spirit Catholic Church</a><span>Ruai Parish · St. Peter&apos;s</span><a href="/groups">Church groups ↗</a></footer>
 </main>;
}
