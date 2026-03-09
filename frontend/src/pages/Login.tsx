import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      await login(username, password);
      nav("/");
    } catch (e: any) {
      setErr(e?.response?.data?.detail || "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 520 }}>
      <div className="card">
        <div className="h1">Admin Login</div>
        <div className="muted" style={{ marginBottom: 12 }}>
          Use the admin credentials printed by <code>seed_demo_data</code>.
        </div>

        <form onSubmit={submit}>
          <div style={{ display: "grid", gap: 10 }}>
            <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
            <input className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="password" type="password" />
            {err && <div className="badge bad">{err}</div>}
            <button className="btn" disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
