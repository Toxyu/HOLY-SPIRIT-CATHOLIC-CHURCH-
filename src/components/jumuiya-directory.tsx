"use client";

import {useEffect,useMemo,useState} from "react";
import styles from "@/app/portal.module.css";

type DirectoryRow={
 id:string;
 name:string;
 code:string;
 meeting_place:string;
 meeting_schedule:string;
 church_zones:{id:string;name:string;code:string};
};

const officialZones=[
 {name:"Mount Olive",code:"MOUNT-OLIVE",communities:[{name:"St Anthony",code:"MO-ANTHONY"},{name:"St Rita",code:"MO-RITA"},{name:"St Agatha",code:"MO-AGATHA"},{name:"St Dominic Savio",code:"MO-DOMINIC-SAVIO"}]},
 {name:"Mount Tabor",code:"MOUNT-TABOR",communities:[{name:"St Teresia of Avilla",code:"MT-TERESIA-AVILLA"},{name:"St Don Bosco",code:"MT-DON-BOSCO"},{name:"Charles Lwanga",code:"MT-CHARLES-LWANGA"},{name:"St Joseph Mukasa",code:"MT-JOSEPH-MUKASA"}]},
 {name:"Mount Nebo",code:"MOUNT-NEBO",communities:[{name:"St Fransisco",code:"MN-FRANSISCO"},{name:"St Lucia",code:"MN-LUCIA"},{name:"St Jacinta",code:"MN-JACINTA"}]},
 {name:"Mount Moriah",code:"MOUNT-MORIAH",communities:[{name:"St James",code:"MM-JAMES"},{name:"St Camillus",code:"MM-CAMILLUS"},{name:"Archangel Raphael",code:"MM-ARCHANGEL-RAPHAEL"}]},
];

const normalize=(value:string)=>value.trim().toLocaleLowerCase().replace(/\s+/g," ");

export default function JumuiyaDirectory(){
 const [records,setRecords]=useState<DirectoryRow[]>([]);
 const [query,setQuery]=useState("");
 const [activeZone,setActiveZone]=useState("all");
 const [loading,setLoading]=useState(true);
 const [directoryError,setDirectoryError]=useState("");

 useEffect(()=>{
  let active=true;
  fetch("/api/community",{cache:"no-store",headers:{Accept:"application/json"}})
   .then(async response=>{
    if(!response.ok)throw new Error("The live community directory is temporarily unavailable.");
    const data=await response.json();
    if(!Array.isArray(data))throw new Error("The community directory returned an unexpected response.");
    if(active)setRecords(data as DirectoryRow[]);
   })
   .catch(error=>{if(active)setDirectoryError(error instanceof Error?error.message:"Unable to refresh the directory.");})
   .finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[]);

 const zones=useMemo(()=>{
  const official=officialZones.map(zone=>{
   const rows=records.filter(row=>row.church_zones?.code===zone.code);
   const known=zone.communities.map(community=>{
    const match=rows.find(row=>row.code===community.code);
    return {id:match?.id||"",name:match?.name||community.name,code:community.code,meetingPlace:match?.meeting_place||"",meetingSchedule:match?.meeting_schedule||"",verified:Boolean(match)};
   });
   const additional=rows.filter(row=>!zone.communities.some(community=>community.code===row.code))
    .map(row=>({id:row.id,name:row.name,code:row.code,meetingPlace:row.meeting_place,meetingSchedule:row.meeting_schedule,verified:true}));
   return {...zone,name:rows[0]?.church_zones?.name||zone.name,items:[...known,...additional]};
  });
  const extraZones=Array.from(new Map(records.filter(row=>row.church_zones?.code&&!officialZones.some(zone=>zone.code===row.church_zones.code))
   .map(row=>[row.church_zones!.code,row.church_zones!] as const)).values()).map(zone=>({
    name:zone.name,code:zone.code,communities:[],items:records.filter(row=>row.church_zones?.code===zone.code)
     .map(row=>({id:row.id,name:row.name,code:row.code,meetingPlace:row.meeting_place,meetingSchedule:row.meeting_schedule,verified:true}))
   }));
  return [...official,...extraZones];
 },[records]);

 const visibleZones=useMemo(()=>zones.map(zone=>({
  ...zone,
  items:zone.items.filter(item=>(activeZone==="all"||activeZone===zone.code)&&
   (!query.trim()||normalize(item.name+" "+zone.name).includes(normalize(query))))
 })).filter(zone=>zone.items.length>0),[zones,activeZone,query]);

 const totalCommunities=zones.reduce((total,zone)=>total+zone.items.length,0);
 const totalVisible=visibleZones.reduce((total,zone)=>total+zone.items.length,0);

 return <main className={styles.page}>
  <header className={styles.header}>
   <a className={styles.brand} href="/"><span>✦</span><b>HOLY SPIRIT<small>CATHOLIC CHURCH · RUAI</small></b></a>
   <nav aria-label="Main navigation"><a href="/">Home</a><a href="/groups">Groups</a><a href="/community">Community</a><a href="/calendar">Calendar</a></nav>
   <a className={styles.back} href="/">← Home</a>
  </header>

  <section className={styles.hero}>
   <div className={styles.glow}/>
   <p className={styles.eyebrow}>COMMUNITY / JUMUIYA</p>
   <h1>Jumuiya - Small Christian Communities</h1>
   <p>Our Jumuiya are small Christian communities where families pray together, share the Word, support one another, and grow in faith. Find your Jumuiya and join.</p>
   <div className={styles.heroLinks}><a href="/community">Find your community ↗</a><a href="/calendar">Parish activities ↗</a></div>
   <span className={styles.seal}>✝</span>
  </section>

  <section className={styles.content}>
   <div className={styles.jumuiyaOverview}>
    <div><span className={styles.label}>ONE PARISH FAMILY</span><strong>04</strong><span>Parish zones</span></div>
    <div><span className={styles.label}>SMALL CHRISTIAN COMMUNITIES</span><strong>{totalCommunities}</strong><span>Named communities</span></div>
    <div><span className={styles.label}>COMMUNITY LIFE</span><strong>01</strong><span>Shared faith · Shared mission</span></div>
   </div>

   <div className={styles.intro}>
    <p className={styles.eyebrow}>FOUR ZONES · ONE PARISH FAMILY</p>
    <h2>Find your <em>Jumuiya.</em></h2>
    <p>Explore the communities in each parish zone. Every Jumuiya is a place to pray together, share the Word, care for one another and serve our neighbours.</p>
   </div>

   <div className={styles.jumuiyaTools}>
    <label className={styles.jumuiyaSearch}><span aria-hidden="true">⌕</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search a Jumuiya or zone…" aria-label="Search Jumuiya and zones"/></label>
    <div className={styles.jumuiyaFilters} aria-label="Filter by parish zone">
     <button type="button" aria-pressed={activeZone==="all"} className={activeZone==="all"?styles.jumuiyaActive:""} onClick={()=>setActiveZone("all")}>All zones</button>
     {zones.map(zone=><button type="button" key={zone.code} aria-pressed={activeZone===zone.code} className={activeZone===zone.code?styles.jumuiyaActive:""} onClick={()=>setActiveZone(zone.code)}>{zone.name}</button>)}
    </div>
    <p className={styles.jumuiyaResult} aria-live="polite">{totalVisible} {totalVisible===1?"community":"communities"} shown across {visibleZones.length} {visibleZones.length===1?"zone":"zones"}.</p>
   </div>

   {directoryError&&<p className={styles.notice} role="status">{directoryError} The official parish list remains available below; live meeting details will appear when the directory reconnects.</p>}
   {loading&&<p className={styles.notice} role="status">Connecting to the verified parish directory…</p>}

   {visibleZones.length>0?<div className={styles.jumuiyaGrid}>
    {visibleZones.map(zone=>{const position=officialZones.findIndex(item=>item.code===zone.code);return <article className={styles.jumuiyaCard} key={zone.code}>
     <div className={styles.jumuiyaCardTop}><span className={styles.jumuiyaCross}>✝</span><span className={styles.jumuiyaIndex}>{position>=0?"ZONE 0"+(position+1):"ADDED ZONE"}</span></div>
     <span className={styles.label}>PARISH ZONE</span>
     <h3>{zone.name}</h3>
     <p className={styles.jumuiyaCount}>{zone.items.length} Small Christian {zone.items.length===1?"Community":"Communities"}</p>
     <ul className={styles.jumuiyaList}>
      {zone.items.map(item=><li key={item.name}>
       <span className={styles.jumuiyaDot}>✦</span>
       <span className={styles.jumuiyaCommunityName}>{item.id?<a className={styles.jumuiyaCommunityLink} href={"/community?jumuiya="+encodeURIComponent(item.id)}>{item.name}</a>:item.name}
        {(item.meetingPlace||item.meetingSchedule)&&<small>{[item.meetingPlace,item.meetingSchedule].filter(Boolean).join(" · ")}</small>}
       </span>
       {item.verified&&<span className={styles.jumuiyaVerified} title="Published in the verified parish directory" aria-label="Verified community">✓</span>}
      </li>)}
     </ul>
     <a className={styles.jumuiyaCardLink} href="/community">Connect with this zone <span aria-hidden="true">↗</span></a>
    </article>})}
   </div>:<div className={styles.panel}><h3>No matching Jumuiya found.</h3><p>Try another community name or choose a different zone.</p><button className={styles.select} type="button" onClick={()=>{setQuery("");setActiveZone("all")}}>Clear search</button></div>}

   <div className={styles.jumuiyaJoin}>
    <div><span className={styles.label}>BELONG · PRAY · SERVE</span><h2>There is a place for you in our parish family.</h2><p>Members can request to join their Jumuiya through the secure community portal. Parish administration reviews requests and manages official assignments.</p></div>
    <div className={styles.jumuiyaActions}><a className={styles.primaryLink} href="/community">Find / request your Jumuiya ↗</a><a className={styles.jumuiyaAdminLink} href="/admin/community">Parish administrator · Manage directory ↗</a></div>
   </div>

   <div className={styles.jumuiyaNote}><span>✝</span><p>Small Christian Communities are where parish life grows close to home — through prayer, Scripture, fellowship, compassion and service.</p></div>
  </section>
  <footer className={styles.footer}><a href="/">✦ Holy Spirit Catholic Church</a><span>Ruai Parish · St. Peter&apos;s · Nairobi, Kenya</span><a href="/community">Community life ↗</a></footer>
 </main>;
}
