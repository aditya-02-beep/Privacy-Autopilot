import {NextResponse} from "next/server";export async function POST(){const r=NextResponse.json({ok:true});r.cookies.set("pa_user","",{maxAge:0,path:"/"});return r}
