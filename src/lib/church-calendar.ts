export const CHURCH_TIME_ZONE = "Africa/Nairobi";

export function kenyaDateParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: CHURCH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const value = (key: string) => Number(parts.find(part => part.type === key)?.value || 0);
  return { year: value("year"), month: value("month"), day: value("day") };
}
export function kenyaDateKey(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: CHURCH_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (key: string) => parts.find(item => item.type === key)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function kenyaMonthRange(year: number, month: number) {
  // Calendar months are defined in East Africa Time (UTC+3), not the device timezone.
  const start = new Date(Date.UTC(year, month - 1, 1) - 3 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(year, month, 1) - 3 * 60 * 60 * 1000);
  return { from: start.toISOString(), to: end.toISOString() };
}
export function easterSunday(year: number): Date {
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  return new Date(Date.UTC(year,month-1,day));
}
export type CalendarMarker = { date: string; title: string; category: string; scope: string; description?: string };
export function internationalObservances(year:number):CalendarMarker[] {
  const fixed: [number,number,string,string][] = [
    [1,1,"New Year's Day","International"],[1,24,"International Day of Education","UN observance"],[2,4,"World Cancer Day","International"],[2,21,"International Mother Language Day","UN observance"],[3,8,"International Women's Day","UN observance"],[3,22,"World Water Day","UN observance"],[4,7,"World Health Day","WHO observance"],[4,22,"Earth Day","International"],[5,1,"International Workers' Day","International"],[5,3,"World Press Freedom Day","UN observance"],[6,5,"World Environment Day","UN observance"],[6,20,"World Refugee Day","UN observance"],[7,18,"Nelson Mandela International Day","UN observance"],[8,12,"International Youth Day","UN observance"],[9,8,"International Literacy Day","UN observance"],[9,21,"International Day of Peace","UN observance"],[10,5,"World Teachers' Day","UN observance"],[10,16,"World Food Day","UN observance"],[11,20,"World Children's Day","UN observance"],[12,1,"World AIDS Day","WHO observance"],[12,3,"International Day of Persons with Disabilities","UN observance"],[12,10,"Human Rights Day","UN observance"]
  ];
  const easter=easterSunday(year), shift=(days:number)=>new Date(easter.getTime()+days*86400000).toISOString().slice(0,10);
  return [...fixed.map(([m,d,title,scope])=>({date:`${year}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`,title,category:"International observance",scope})),{date:shift(-2),title:"Good Friday",category:"Christian observance",scope:"Christian calendar"},{date:shift(1),title:"Easter Monday",category:"Christian observance",scope:"Christian calendar"},{date:shift(39),title:"Ascension of the Lord",category:"Christian observance",scope:"Catholic calendar"},{date:shift(49),title:"Pentecost Sunday",category:"Christian observance",scope:"Catholic calendar"},{date:shift(60),title:"Corpus Christi",category:"Catholic observance",scope:"Catholic calendar"}];
}

export const PARISH_CALENDAR_CATEGORIES = ["All","Holy Mass","Formation","Prayer","Meeting","Sports","Charity","Outreach","Celebration","Community","Youth","CWA","CMA","MYM","YSC","Other"] as const;
export function matchesParishCalendarCategory(event:{category?:string|null;group_slug?:string|null},category:string):boolean {
  if(category==="All")return true;
  const value=(event.category||"").toLowerCase();
  if(["CWA","CMA","MYM","YSC","Youth"].includes(category))return event.group_slug===category.toLowerCase()||value.includes(category.toLowerCase());
  const terms:Record<string,string[]> = {
    "Holy Mass":["mass","liturgy"],"Prayer":["prayer","rosary"],"Formation":["formation","catech","study"],
    "Meeting":["meeting","fellow"],"Sports":["sport","wellness"],"Charity":["charity","donation"],
    "Celebration":["celebration","feast"],"Outreach":["outreach","charity","service"],"Community":["community","parish"],
  };
  if(category==="Other")return !Object.values(terms).flat().some(term=>value.includes(term));
  if(!terms[category])return value===category.toLowerCase();
  return terms[category].some(term=>value.includes(term));
}
