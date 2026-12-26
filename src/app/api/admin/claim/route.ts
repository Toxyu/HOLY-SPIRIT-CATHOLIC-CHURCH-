import {NextResponse} from "next/server";
export async function POST(){return NextResponse.json({error:"Initial administrator setup has already been completed. Contact the existing Master Admin for staff access."},{status:410,headers:{"Cache-Control":"no-store"}});}
