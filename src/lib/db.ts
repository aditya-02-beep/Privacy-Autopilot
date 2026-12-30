import Database from "better-sqlite3";
import path from "path";
import fs from "fs";


const dir=path.join(process.cwd(),"data"); if(!fs.existsSync(dir))fs.mkdirSync(dir,{recursive:true});
const db=new Database(path.join(dir,"privacy-autopilot.db"));
db.pragma("journal_mode = WAL");
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,email TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS analyses(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id INTEGER NOT NULL,file_name TEXT NOT NULL,created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY AUTOINCREMENT,analysis_id INTEGER UNIQUE NOT NULL,privacy_before REAL,privacy_after REAL,utility_before REAL,utility_after REAL,min_utility REAL,removed_features TEXT,verified INTEGER,protected_csv TEXT);`);
export default db;
