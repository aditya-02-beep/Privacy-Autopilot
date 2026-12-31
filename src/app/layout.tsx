import "./globals.css";
import Link from "next/link";



export const metadata={title:"Privacy Autopilot",description:"Protect your data before AI sees it."};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><header className="border-b border-[#203552] bg-[#07111f]/90"><div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4"><Link href="/" className="font-bold tracking-tight text-white">◈ Privacy <span className="text-[#35d4ee]">Autopilot</span></Link><nav className="flex gap-5 text-sm text-[#90a5bf]"><Link href="/dashboard">Dashboard</Link><Link href="/history">History</Link><Link href="/developers">Developers</Link><Link className="text-[#35d4ee]" href="/login">Sign in</Link></nav></div></header>{children}</body></html>}
