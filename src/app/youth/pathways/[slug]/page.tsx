import {notFound} from "next/navigation";
import YouthPathwayPage from "@/components/youth-pathway-page";
const pathways:Record<string,{category:string;icon:string;description:string}>={
 "music-worship":{category:"Music & worship",icon:"♫",description:"Choir, praise, instruments, liturgical music and service through song."},
 "sports-wellness":{category:"Sports & wellness",icon:"⚽",description:"Team spirit, healthy living, sports activities and friendly competition."},
 "faith-formation":{category:"Faith & formation",icon:"✧",description:"Prayer, scripture, Catholic teaching, reflection and growing together."},
 "outreach-service":{category:"Outreach & service",icon:"♡",description:"Community visits, volunteering, charity, care and acts of kindness."},
 "talent-creativity":{category:"Talent & creativity",icon:"✳",description:"Art, media, technology, drama, music production and creative expression."},
 "leadership-life-skills":{category:"Leadership & life skills",icon:"◎",description:"Mentorship, teamwork, confidence, responsibility and practical life skills."}
};
export default async function Page({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const pathway=pathways[slug];if(!pathway)notFound();
 return <YouthPathwayPage {...pathway}/>;
}
export function generateStaticParams(){return Object.keys(pathways).map(slug=>({slug}));}
