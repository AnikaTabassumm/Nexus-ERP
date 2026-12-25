"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (localStorage.getItem("nexus_access")) router.replace("/dashboard"); }, [router]);
  async function login(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try {
      const base = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000/api";
      const res = await fetch(`${base}/auth/token/`, { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({username,password}) });
      if (!res.ok) throw new Error("Invalid username or password.");
      const data = await res.json();
      localStorage.setItem("nexus_access", data.access);
      localStorage.setItem("nexus_refresh", data.refresh);
      router.push("/dashboard");
    } catch (err) { setError(err instanceof Error ? err.message : "Login failed"); }
  }
  return <main className="login card"><h1>Nexus ERP</h1><p className="muted">Sign in to your business workspace</p>
    <form onSubmit={login}><label>Username<input className="field" value={username} onChange={e=>setUsername(e.target.value)} required /></label>
    <label>Password<input className="field" type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></label>
    {error && <p className="error">{error}</p>}<button className="btn" style={{width:"100%"}}>Sign in</button></form>
    <p className="muted" style={{fontSize:12,marginTop:18}}>Create your first user with Django createsuperuser, then assign a company and role in Django admin.</p>
  </main>;
}
