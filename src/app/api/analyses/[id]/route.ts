import {NextResponse} from "next/server";import {userId} from "@/lib/auth";import db from "@/lib/db";



export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){const uid=await userId();if(!uid)return NextResponse.json({error:"Unauthorized"},{status:401});const {id}=await params;const row=db.prepare("SELECT a.*,r.* FROM analyses a JOIN results r ON r.analysis_id=a.id WHERE a.id=? AND a.user_id=?").get(Number(id),uid) as Record<string,unknown>|undefined;if(!row)return NextResponse.json({error:"Not found"},{status:404});return NextResponse.json({...row,removedFeatures:JSON.parse(String(row.removed_features))})}
