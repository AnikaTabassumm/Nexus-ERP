"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useRouter } from "next/navigation";
function Layout({children}:{children:React.ReactNode}) {
 const router=useRouter();
 function logout(){localStorage.removeItem("nexus_access");localStorage.removeItem("nexus_refresh");router.push("/");}
 return <div className="shell"><aside className="sidebar"><div className="brand">NEXUS ERP</div><nav className="nav"><a href="/dashboard">▦ Dashboard</a><a href="/inventory">▤ Inventory</a><a href="/orders">▣ Orders</a><a href="/partner">⇄ Partner Portal</a></nav><button onClick={logout} className="btn" style={{marginTop:30}}>Sign out</button></aside><main className="main">{children}</main></div>
}
export default function Dashboard(){
 const [stats,setStats]=useState<any>(null);const [error,setError]=useState("");
 useEffect(()=>{api("/dashboard/").then(setStats).catch(e=>setError(e.message));},[]);
 return <Layout><div className="top"><div><h1>Business overview</h1><p className="muted">Your company's operational snapshot</p></div></div>
 {error&&<p className="error">{error}</p>}<div className="grid">{[["Products",stats?.products],["Orders",stats?.orders],["Pending orders",stats?.pending_orders],["Partners",stats?.partners]].map(([label,value])=><div className="card" key={String(label)}><div className="muted">{label}</div><div className="metric">{value??"—"}</div></div>)}</div>
 <div className="card"><h3>Welcome to Nexus ERP</h3><p className="muted">Use the navigation to manage inventory, review orders, and explore the external partner portal.</p></div></Layout>
}
