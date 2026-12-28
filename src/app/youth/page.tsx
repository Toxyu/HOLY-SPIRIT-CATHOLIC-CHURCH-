"use client";

import { useEffect, useMemo, useState } from "react";
import styles from "./youth.module.css";
import { kenyaDateParts, kenyaDateKey, internationalObservances, type CalendarMarker } from "@/lib/church-calendar";

type Tab = "discover" | "calendar" | "upcoming" | "updates" | "past" | "voices";
type YouthEvent = {id:string;title:string;description:string;category:string;starts_at:string;ends_at:string|null;created_at:string;published_at:string|null;venue:string;group_slug:string|null;lifecycle_status:"upcoming"|"current"|"past"};
type YouthNotice = {id:string;title:string;body:string;category:string;published_at:string|null;created_at:string};
const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "discover", label: "Discover", icon: "✦" },
  { id: "calendar", label: "Calendar", icon: "▦" },
  { id: "upcoming", label: "Upcoming", icon: "↗" },
  { id: "updates", label: "Updates", icon: "◉" },
  { id: "past", label: "Past activities", icon: "↶" },
  { id: "voices", label: "Community voices", icon: "✎" },
];

const pathways = [
  { icon: "♫", name: "Music & worship", text: "Choir, praise, instruments and liturgical service.", tone: "violet" },
  { icon: "⚽", name: "Sports & wellness", text: "Team spirit, healthy living and friendly competition.", tone: "lime" },
  { icon: "✧", name: "Faith & formation", text: "Prayer, scripture, reflection and growing together.", tone: "orange" },
  { icon: "♡", name: "Outreach & service", text: "Community visits, volunteering and acts of kindness.", tone: "blue" },
  { icon: "✳", name: "Talent & creativity", text: "Art, media, technology, drama and creative expression.", tone: "pink" },
  { icon: "◎", name: "Leadership & life skills", text: "Mentorship, teamwork, confidence and practical skills.", tone: "yellow" },
];

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const parishCalendarCategories=["All","Holy Mass","Formation","Prayer","Meeting","Sports","Charity","Outreach","Celebration","Community","Youth","CWA","CMA","MYM","YSC","Other"];
function matchesYouthCategory(event:YouthEvent,category:string){if(category==="All")return true;if(["CWA","CMA","MYM","YSC","Youth"].includes(category))return event.group_slug===category.toLowerCase()||event.category.toLowerCase().includes(category.toLowerCase());const value=event.category.toLowerCase();if(category==="Holy Mass")return value.includes("mass")||value.includes("liturgy");if(category==="Prayer")return value.includes("prayer")||value.includes("rosary");if(category==="Formation")return value.includes("formation")||value.includes("catech")||value.includes("study");if(category==="Meeting")return value.includes("meeting")||value.includes("fellow");if(category==="Sports")return value.includes("sport")||value.includes("wellness");if(category==="Charity")return value.includes("charity")||value.includes("donation");if(category==="Celebration")return value.includes("celebration")||value.includes("feast");if(category==="Outreach")return value.includes("outreach")||value.includes("charity")||value.includes("service");if(category==="Community")return value.includes("community")||value.includes("parish");return !["mass","liturgy","prayer","rosary","formation","catech","study","fellow","meeting","sport","wellness","outreach","charity","donation","service","celebration","feast","community","parish"].some(term=>value.includes(term));}

export default function YouthPage() {
  const [tab, setTab] = useState<Tab>("discover");
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState<number | null>(null);
  const [activeCategory,setActiveCategory]=useState("All");
  const [events,setEvents]=useState<YouthEvent[]>([]);
  const [eventsLoading,setEventsLoading]=useState(true);
  const [eventsError,setEventsError]=useState("");
  const [updates,setUpdates]=useState<YouthNotice[]>([]);
  const [clock,setClock]=useState(()=>new Date()); const [holidays,setHolidays]=useState<CalendarMarker[]>([]); const [holidayError,setHolidayError]=useState("");
  const today=kenyaDateParts(clock); const month=useMemo(()=>new Date(Date.UTC(today.year,today.month-1+monthOffset,1)),[today.year,today.month,monthOffset]); const year=month.getUTCFullYear(),monthNumber=month.getUTCMonth()+1; const days=new Date(Date.UTC(year,monthNumber,0)).getUTCDate(); const start=(new Date(Date.UTC(year,monthNumber-1,1)).getUTCDay()+6)%7; const monthLabel=new Intl.DateTimeFormat("en-KE",{month:"long",year:"numeric",timeZone:"Africa/Nairobi"}).format(month); const monthKey=String(monthNumber).padStart(2,"0"); const todayKey=`${today.year}-${String(today.month).padStart(2,"0")}-${String(today.day).padStart(2,"0")}`; const selectedKey=selectedDate===null?"":`${year}-${monthKey}-${String(selectedDate).padStart(2,"0")}`; const observances=useMemo(()=>internationalObservances(year),[year]); const nowLabel=new Intl.DateTimeFormat("en-KE",{timeZone:"Africa/Nairobi",dateStyle:"full",timeStyle:"medium"}).format(clock);
  useEffect(()=>{let active=true;let offset=0;const sync=async()=>{const sent=Date.now();try{const response=await fetch("/api/time",{cache:"no-store"});if(!response.ok)throw new Error("Clock sync failed");const data=await response.json();const received=Date.now();const serverTime=Date.parse(data.now);if(!Number.isFinite(serverTime))throw new Error("Invalid server time");offset=serverTime-(sent+received)/2;if(active)setClock(new Date(serverTime));}catch{if(active)setClock(new Date(Date.now()+offset));}};void sync();const timer=window.setInterval(()=>setClock(new Date(Date.now()+offset)),1000);return()=>{active=false;window.clearInterval(timer)}},[]);
  useEffect(()=>{let active=true;fetch("/api/calendar/holidays?year="+year,{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("Holiday feed unavailable");return r.json()}).then(rows=>{if(active)setHolidays(Array.isArray(rows)?rows:[])}).catch(()=>{if(active){setHolidays([]);setHolidayError("Kenya public holiday dates are temporarily unavailable.")}});return()=>{active=false}},[year]);
  useEffect(()=>{let active=true;
    fetch("/api/events?group=youth&status=all",{cache:"no-store"})
      .then(async response=>{if(!response.ok)throw new Error("Failed");return response.json()})
      .then(rows=>{if(active)setEvents(Array.isArray(rows)?rows:[])})
      .catch(()=>{if(active)setEventsError("Published youth activities are temporarily unavailable.")})
      .finally(()=>{if(active)setEventsLoading(false)});
    return()=>{active=false};
  },[]);
  useEffect(()=>{let active=true;fetch("/api/notices?group=youth",{cache:"no-store"}).then(async r=>{if(!r.ok)throw new Error("Failed");return r.json()}).then(rows=>{if(active)setUpdates(Array.isArray(rows)?rows:[])}).catch(()=>{if(active)setEventsError("Youth updates are temporarily unavailable.")});return()=>{active=false}},[]);
  const selectedEvents=events.filter(event=>kenyaDateKey(event.starts_at).startsWith(`${year}-${monthKey}-`)&&(selectedDate===null||kenyaDateKey(event.starts_at)===selectedKey)&&matchesYouthCategory(event,activeCategory)); const monthYouthEvents=events.filter(event=>kenyaDateKey(event.starts_at).startsWith(`${year}-${monthKey}-`)&&matchesYouthCategory(event,activeCategory));
  const upcomingEvents=events.filter(event=>event.lifecycle_status==="upcoming"||event.lifecycle_status==="current");
  const pastEvents=events.filter(event=>event.lifecycle_status==="past").sort((a,b)=>Date.parse(b.starts_at)-Date.parse(a.starts_at));


  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="Holy Spirit Catholic Church home"><span className={styles.brandMark}>✦</span><span><b>HOLY SPIRIT</b><small>CATHOLIC CHURCH · RUAI</small></span></a>
        <nav><a href="/">Home</a><a href="/#activities">Church activities</a><a className={styles.navActive} href="/youth">Youth</a><a href="/#contact">Contact</a></nav>
        <a className={styles.headerCta} href="/#contact">Connect with us ↗</a>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroGlow} />
        <div className={styles.heroContent}>
          <p className={styles.kicker}><span /> THE YOUTH COMMUNITY · HOLY SPIRIT OUTSTATION</p>
          <h1>Faith with <em>fire.</em><br/>Purpose with <em>people.</em></h1>
          <p className={styles.heroText}>A place to belong, discover your gifts, build friendships and put faith into action. There is room for your voice, your ideas and your energy.</p>
          <div className={styles.heroActions}><a className={styles.primaryButton} href="#youth-hub">Explore the youth hub <span>↘</span></a><a className={styles.secondaryLink} href="#pathways">Find your place</a></div>
          <div className={styles.heroMeta}><span>FAITH</span><i /> <span>FRIENDSHIP</span><i /> <span>SERVICE</span></div>
        </div>
        <div className={styles.heroArt} aria-label="Youth community visual artwork">
          <div className={`${styles.orbit} ${styles.orbitOne}`} /><div className={`${styles.orbit} ${styles.orbitTwo}`} />
          <div className={styles.artDisc}><span className={styles.artCross}>✝</span><span className={styles.artSpark}>✦</span><span className={styles.artWords}>GROW<br/>TOGETHER</span></div>
          <span className={`${styles.floatTag} ${styles.tagOne}`}>BE BOLD ✳</span><span className={`${styles.floatTag} ${styles.tagTwo}`}>LIVE YOUR FAITH</span><span className={`${styles.floatTag} ${styles.tagThree}`}>YOU BELONG.</span>
        </div>
        <div className={styles.heroBottom}><span>YOUTH · COMMUNITY · MISSION</span><span>SCROLL TO EXPLORE ↓</span></div>
      </section>

      <section className={styles.hub} id="youth-hub">
        <div className={styles.sectionIntro}><div><p className={styles.eyebrow}>YOUR SPACE. YOUR COMMUNITY.</p><h2>The youth <em>hub.</em></h2></div><p>Find what is happening, look back on shared moments and stay connected with the youth community.</p></div>
        <div className={styles.tabs} role="tablist" aria-label="Youth hub sections">
          {tabs.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? styles.activeTab : ""} onClick={() => setTab(item.id)}><span>{item.icon}</span>{item.label}</button>)}
        </div>

        {tab === "discover" && <div className={styles.discoverPanel} role="tabpanel">
          <div className={styles.welcomeCard}><span className={styles.cardEyebrow}>A NOTE TO EVERY YOUNG PERSON</span><h3>You don't have to have it all figured out to <em>get involved.</em></h3><p>Come as you are. Bring a friend. Start with one activity, one conversation or one small act of service.</p><a href="#pathways">Explore ways to participate ↗</a></div>
          <div className={styles.quickStats}><div><b>01</b><span>One community</span></div><div><b>∞</b><span>Ways to contribute</span></div><div><b>YOU</b><span>Make it meaningful</span></div></div>
        </div>}

        {tab === "calendar" && <div className={styles.calendarPanel} role="tabpanel">
          <div className={styles.calendarTop}><div><p className={styles.cardEyebrow}>PLAN YOUR MONTH</p><h3>{monthLabel}</h3><p className={styles.calendarHint}>Nairobi live time · {nowLabel}</p></div><div className={styles.monthControls}><button type="button" onClick={() => {setMonthOffset(v => v - 1);setSelectedDate(null);}} aria-label="Previous month">←</button><button type="button" onClick={() => {setMonthOffset(v => v + 1);setSelectedDate(null);}} aria-label="Next month">→</button></div></div>
          <div className={styles.calendarStats}><div><strong>{monthYouthEvents.length}</strong><span>Published activities</span></div><div><strong>{monthYouthEvents.filter(event=>event.lifecycle_status==="upcoming").length}</strong><span>Upcoming</span></div><div><strong>{monthYouthEvents.filter(event=>event.lifecycle_status==="past").length}</strong><span>Completed</span></div><div><strong>{days}</strong><span>Days this month</span></div></div>
          <div className={styles.calendarCategoryBar} aria-label="Filter youth calendar by parish category">{parishCalendarCategories.map(category=><button key={category} type="button" aria-pressed={activeCategory===category} className={activeCategory===category?styles.calendarCategoryActive:""} onClick={()=>setActiveCategory(category)}>{category}</button>)}</div>
          <div className={styles.calendarGrid}>{weekdays.map(day => <b key={day}>{day}</b>)}{Array.from({length:start},(_,i)=><span key={"blank"+i}/>)}{Array.from({length:days},(_,i)=>{const day=i+1;const dateKey=year+"-"+monthKey+"-"+String(day).padStart(2,"0");const sunday=new Date(Date.UTC(year,monthNumber-1,day)).getUTCDay()===0;const markers=[...holidays,...observances].filter(marker=>marker.date===dateKey);const count=events.filter(event=>kenyaDateKey(event.starts_at)===dateKey&&matchesYouthCategory(event,activeCategory)).length;return <button key={day} type="button" className={[selectedDate===day?styles.selectedDay:"",dateKey===todayKey?styles.todayDay:"",sunday?styles.sundayDay:"",markers.length?styles.markedDay:"",count?styles.hasEvents:""].filter(Boolean).join(" ")} onClick={()=>setSelectedDate(selectedDate===day?null:day)} aria-pressed={selectedDate===day} aria-label={dateKey+(sunday?", Sunday Holy Mass":"")+(count?", "+count+" activities":"")+(markers.length?", "+markers.map(m=>m.title).join(", "):"")}>{day}{sunday&&<small>✝</small>}{count>0&&<small>{count} event{count===1?"":"s"}</small>}{markers.length>0&&<small>•</small>}</button>})}</div>
          <div className={styles.calendarLegend}><span><i className={styles.legendSunday}/> Sunday · Holy Mass</span><span><i className={styles.legendToday}/> Today</span><span><i className={styles.legendEvent}/> Published activities</span><span><i className={styles.legendObservance}/> Public / Christian observance</span></div>
          {selectedDate!==null&&<div className={styles.calendarDayPanel}><div className={styles.calendarDayTitle}><div><span className={styles.cardEyebrow}>SELECTED DAY</span><h4>{new Intl.DateTimeFormat("en-KE",{dateStyle:"full",timeZone:"Africa/Nairobi"}).format(new Date(Date.UTC(year,monthNumber-1,selectedDate,9)))}</h4></div><button type="button" onClick={()=>setSelectedDate(null)}>Clear date</button></div>{new Date(Date.UTC(year,monthNumber-1,selectedDate)).getUTCDay()===0&&<div className={styles.massNotice}><span>✝</span><div><strong>Sunday · Holy Mass celebration</strong><p>Every Sunday is reserved for parish Holy Mass. Confirm the liturgy time with the parish office.</p></div></div>}{[...holidays,...observances].filter(m=>m.date===selectedKey).map(m=><div className={styles.observanceNotice} key={m.scope+m.title}><strong>{m.title}</strong><span>{m.scope}</span></div>)}</div>}
          {holidayError&&<p className={styles.notice}>{holidayError}</p>}
          <div className={styles.calendarDayPanel}><div className={styles.calendarDayTitle}><div><span className={styles.cardEyebrow}>{selectedDate===null?"MONTH PROGRAMME":"SELECTED DAY PROGRAMME"}</span><h4>{selectedDate===null?"Youth & parish activities":"Published activities"}</h4></div></div>
          {eventsLoading?<p className={styles.notice}>Loading published youth and parish activities…</p>:eventsError?<p className={styles.notice} role="alert">{eventsError}</p>:selectedEvents.length===0?<p className={styles.notice}>{selectedDate===null?"No published activities match this category for the month.":"No published activities on this date. Try another date or clear the date filter."}</p>:<div className={styles.youthEventList}>{selectedEvents.map(event=><article key={event.id} className={styles.youthEventCard}><div className={styles.youthEventDate}><strong>{new Intl.DateTimeFormat("en-KE",{day:"2-digit",timeZone:"Africa/Nairobi"}).format(new Date(event.starts_at))}</strong><span>{new Intl.DateTimeFormat("en-KE",{month:"short",timeZone:"Africa/Nairobi"}).format(new Date(event.starts_at))}</span></div><div><p className={styles.cardEyebrow}>{event.lifecycle_status==="current"?"HAPPENING NOW":event.lifecycle_status==="past"?"COMPLETED":"UPCOMING"} · {event.group_slug?event.group_slug.toUpperCase()+" GROUP":"PARISH-WIDE"} · {event.category}</p><h3>{event.title}</h3><p>{event.description}</p><p><strong>{new Date(event.starts_at).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Nairobi"})}</strong>{event.venue?" · "+event.venue:""}</p></div></article>)}</div>}</div>
        </div>}

        {tab === "upcoming" && <div className={styles.emptyPanel} role="tabpanel"><span className={styles.emptyIcon}>↗</span><p className={styles.cardEyebrow}>UP NEXT</p><h3>Upcoming youth activities</h3>{eventsLoading?<p>Loading published activities…</p>:eventsError?<p role="alert">{eventsError}</p>:events.length===0?<p>No youth activities have been published yet. Approved events will appear here with their date, venue and details.</p>:upcomingEvents.map(event=><article key={event.id}><p className={styles.cardEyebrow}>{event.lifecycle_status==="current"?"HAPPENING NOW":"UPCOMING"} · {event.category}</p><h4>{event.title}</h4><p>{new Date(event.starts_at).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Nairobi"})} · {event.venue}</p><p>{event.description}</p><small>Published {new Date(event.published_at||event.created_at).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Nairobi"})}</small></article>)}<a href="#pathways">Explore youth pathways ↓</a></div>}

        {tab === "updates" && <div className={styles.emptyPanel} role="tabpanel"><span className={styles.emptyIcon}>◉</span><p className={styles.cardEyebrow}>YOUTH BULLETIN</p><h3>Updates from your community.</h3>{updates.length===0?<p>Approved youth announcements, meeting notes and opportunities will appear here when published by the church team.</p>:updates.map(item=><article key={item.id}><p className={styles.cardEyebrow}>{item.category} · PUBLISHED {new Date(item.published_at||item.created_at).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Nairobi"})}</p><h4>{item.title}</h4><p>{item.body}</p></article>)}</div>}

        {tab === "past" && <div className={styles.emptyPanel} role="tabpanel"><span className={styles.emptyIcon}>↶</span><p className={styles.cardEyebrow}>MEMORIES & MILESTONES</p><h3>Past youth activities</h3>{eventsLoading?<p>Loading activity history…</p>:eventsError?<p role="alert">{eventsError}</p>:pastEvents.length===0?<p>Completed, published youth activities will appear here automatically after their end time.</p>:pastEvents.map(event=><article key={event.id}><p className={styles.cardEyebrow}>PAST ACTIVITY · {event.category}</p><h4>{event.title}</h4><p>{new Date(event.starts_at).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Nairobi"})} · {event.venue}</p><p>{event.description}</p><small>Published {new Date(event.published_at||event.created_at).toLocaleString("en-KE",{dateStyle:"medium",timeStyle:"short",timeZone:"Africa/Nairobi"})}</small></article>)}</div>}

        {tab === "voices" && <div className={styles.voicesPanel} role="tabpanel"><div className={styles.voiceHeading}><div><p className={styles.cardEyebrow}>LISTEN · SHARE · ENCOURAGE</p><h3>Community <em>voices.</em></h3></div><span className={styles.moderated}>✦ MODERATED SPACE</span></div><div className={styles.voiceEmpty}><span>“</span><h4>Your voice can encourage someone.</h4><p>Reflections, feedback and activity comments will be welcome here. To protect members—especially young people—comments will require a verified account and moderator approval before appearing publicly.</p><span className={styles.statusPill}>Commenting opens after secure member access is enabled</span></div></div>}
      </section>

      <section className={styles.pathways} id="pathways"><div className={styles.pathwayHeader}><p className={styles.eyebrow}>BRING WHAT YOU LOVE</p><h2>Find your <em>people.</em></h2><p>Different gifts. Shared purpose. Explore the areas where young people can learn, serve and grow.</p></div><div className={styles.pathwayGrid}>{pathways.map((item,index)=><article className={styles.pathwayCard} key={item.name}><span className={styles.pathwayNumber}>0{index+1}</span><span className={styles.pathwayIcon} data-tone={item.tone}>{item.icon}</span><h3>{item.name}</h3><p>{item.text}</p><span className={styles.cardArrow}>↗</span></article>)}</div></section>

      <section className={styles.safeguarding}><div className={styles.safeIcon}>♡</div><div><p className={styles.eyebrow}>A COMMUNITY THAT CARES</p><h2>Belonging should always feel <em>safe.</em></h2><p>Youth activities and media must follow church-approved safeguarding practices. Private youth information stays restricted; guardian consent and approved adult coordination are required wherever applicable.</p></div><a href="/#contact">Ask the church team ↗</a></section>
      <footer className={styles.footer}><a className={styles.brand} href="/"><span className={styles.brandMark}>✦</span><span><b>HOLY SPIRIT</b><small>CATHOLIC CHURCH · RUAI</small></span></a><p>Faith with fire. Purpose with people.</p><span>Holy Spirit Catholic Church · Outstation community</span></footer>
    </main>
  );
}
