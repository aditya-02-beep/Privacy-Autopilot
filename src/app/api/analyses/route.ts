import {NextResponse} from "next/server";import {userId} from "@/lib/auth";import db from "@/lib/db";



export async function GET(){const uid=await userId();if(!uid)return NextResponse.json({error:"Unauthorized"},{status:401});const rows=db.prepare("SELECT a.id,a.file_name,a.created_at,r.privacy_before,r.privacy_after,r.utility_after,r.verified FROM analyses a JOIN results r ON r.analysis_id=a.id WHERE a.user_id=? ORDER BY a.id DESC").all(uid);return NextResponse.json(rows)}
