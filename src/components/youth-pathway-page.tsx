"use client";
import {useEffect,useState} from "react";
import styles from "@/app/youth/youth.module.css";

type MediaItem={path:string;url:string;mime_type:string;file_name:string;size:number};
type Post={id:string;title:string;excerpt:string;body:string;post_type:string;category:string;media:MediaItem[];published_at:string|null;created_at:string};
type Notice={id:string;title:string;body:string;category:string;published_at:string|null;created_at:string};
type Event={id:string;title:string;description:string;category:string;starts_at:string;ends_at:string|null;venue:string;lifecycle_status:string};
function date(value:string){return new Intl.DateTimeFormat("en-KE",{dateStyle:"full",timeStyle:"short",timeZone:"Africa/Nairobi"}).format(new Date(value));}
export default function YouthPathwayPage({category,icon,description}:{category:string;icon:string;description:string}){
 const [posts,setPosts]=useState<Post[]>([]),[notices,setNotices]=useState<Notice[]>([]),[events,setEvents]=useState<Event[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState("");
 useEffect(()=>{let active=true;const query="?group=youth&category="+encodeURIComponent(category);
 Promise.all([
  fetch("/api/media"+query,{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("Media library is temporarily unavailable.");return r.json()}),
  fetch("/api/notices"+query,{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("Notices are temporarily unavailable.");return r.json()}),
  fetch("/api/events"+query+"&status=all",{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("Activities are temporarily unavailable.");return r.json()})
 ]).then(([mediaRows,noticeRows,eventRows])=>{if(!active)return;setPosts(Array.isArray(mediaRows)?mediaRows:[]);setNotices(Array.isArray(noticeRows)?noticeRows:[]);setEvents(Array.isArray(eventRows)?eventRows:[]);})
 .catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load this youth section.")})
 .finally(()=>{if(active)setLoading(false)});
 return()=>{active=false};
 },[category]);
 return <main className={styles.pathwayPage}>
  <header className={styles.pathwayPageHeader}><a href="/youth">← Youth hub</a><a href="/">Holy Spirit Catholic Church</a></header>
  <section className={styles.pathwayHero}><span className={styles.pathwayHeroIcon}>{icon}</span><p className={styles.eyebrow}>YOUTH COMMUNITY · SECTION</p><h1>{category}</h1><p>{description}</p><div className={styles.pathwayHeroActions}><a href="/youth#youth-hub">Explore youth hub ↗</a><a href="/account?next=%2Fyouth">Member sign in ↗</a></div></section>
  <section className={styles.pathwayContent}>
   {error&&<p className={styles.pathwayError} role="alert">{error}</p>}
   {loading?<p className={styles.pathwayLoading} role="status">Loading published section content…</p>:<>
    {events.length>0&&<section className={styles.pathwayFeedSection}><div className={styles.pathwaySectionHeading}><p>ON THE PARISH CALENDAR</p><h2>Activities & gatherings</h2></div><div className={styles.pathwayEventGrid}>{events.map(item=><article className={styles.pathwayEvent} key={item.id}><span>{item.lifecycle_status==="past"?"COMPLETED":item.lifecycle_status==="current"?"HAPPENING NOW":"UPCOMING"} · {item.category}</span><h3>{item.title}</h3><p>{item.description}</p><p className={styles.pathwayMeta}>{date(item.starts_at)}{item.venue?" · "+item.venue:""}</p></article>)}</div></section>}
    {notices.length>0&&<section className={styles.pathwayFeedSection}><div className={styles.pathwaySectionHeading}><p>PARISH NOTICES</p><h2>Announcements</h2></div><div className={styles.pathwayNoticeList}>{notices.map(item=><article className={styles.pathwayNotice} key={item.id}><span>{item.category} · {date(item.published_at||item.created_at)}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div></section>}
    {posts.length>0&&<section className={styles.pathwayFeedSection}><div className={styles.pathwaySectionHeading}><p>SHARED BY THE COMMUNITY</p><h2>Stories, media & resources</h2></div><div className={styles.pathwayPostGrid}>{posts.map(post=><article className={styles.pathwayPost} key={post.id}><span className={styles.pathwayPostType}>{post.post_type.toUpperCase()} · {post.category}</span><h3>{post.title}</h3>{post.excerpt&&<p className={styles.pathwayExcerpt}>{post.excerpt}</p>}{post.body&&<div className={styles.pathwayBody}>{post.body}</div>}{post.media?.map(file=><div className={styles.pathwayMedia} key={file.path}>{file.mime_type.startsWith("image/")?<a href={file.url} target="_blank" rel="noreferrer"><img src={file.url} alt={post.title}/></a>:file.mime_type.startsWith("video/")?<video src={file.url} controls playsInline preload="metadata"/>:file.mime_type==="application/pdf"?<div className={styles.pathwayPdf}><span>PDF DOCUMENT</span><strong>{file.file_name}</strong><a href={file.url} target="_blank" rel="noreferrer">Open PDF ↗</a></div>:null}</div>)}<p className={styles.pathwayMeta}>Published {date(post.published_at||post.created_at)}</p></article>)}</div></section>}
    {events.length===0&&notices.length===0&&posts.length===0&&<div className={styles.pathwayEmpty}><span>{icon}</span><h2>Good things are being prepared.</h2><p>There are no published items in this section yet. New approved activities, notices, articles, images, videos and PDF resources will appear here as the church team publishes them.</p><a href="/youth">Return to all youth sections ↗</a></div>}
   </>}
  </section>
  <footer className={styles.pathwayFooter}><a href="/youth">← Back to youth community</a><span>Holy Spirit Catholic Church · Ruai Parish</span></footer>
 </main>;
}
