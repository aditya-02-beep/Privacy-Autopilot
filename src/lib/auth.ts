import crypto from "crypto"; import {cookies} from "next/headers"; import db from "./db";
const hash=(p:string,s:string)=>crypto.scryptSync(p,s,64).toString("hex");


export function createUser(email:string,password:string){const salt=crypto.randomBytes(16).toString("hex"),digest=`${salt}:${hash(password,salt)}`; const r=db.prepare("INSERT INTO users(email,password_hash,created_at) VALUES(?,?,?)").run(email.toLowerCase(),digest,new Date().toISOString());return Number(r.lastInsertRowid)}
export function verifyUser(email:string,password:string){const u=db.prepare("SELECT * FROM users WHERE email=?").get(email.toLowerCase()) as {id:number,password_hash:string}|undefined;if(!u)return null;const [s,h]=u.password_hash.split(":");return crypto.timingSafeEqual(Buffer.from(h,"hex"),Buffer.from(hash(password,s),"hex"))?u.id:null}
export async function userId(){const c=await cookies();const token=c.get("pa_user")?.value;return token&&/^\d+$/.test(token)?Number(token):null}
