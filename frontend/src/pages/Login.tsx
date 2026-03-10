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
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
      }}
    >
      <div className="card" style={{ width: "100%", maxWidth: 440, padding: "32px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "20px" }}>
          <div style={{ width: "4px", height: "24px", background: "#000" }}></div>
          <h1 style={{ margin: 0, fontSize: "20px" }}>Admin Login</h1>
        </div>
        
        <div className="muted" style={{ marginBottom: "24px", fontSize: "14px" }}>
          Use the admin credentials printed by <code style={{ background: "hsl(var(--muted))", padding: "2px 4px" }}>seed_demo_data</code>.
        </div>

        <form onSubmit={submit}>
          <div style={{ display: "grid", gap: "16px" }}>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
            />
            <input
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              type="password"
            />
            {err && (
              <div className="badge bad" style={{ width: "100%", justifyContent: "center" }}>
                {err}
              </div>
            )}
            <button
              className="btn"
              disabled={busy}
              style={{ width: "100%", height: "44px" }}
            >
              {busy ? "SIGNING IN..." : "SIGN IN"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
