import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Device = { id: number; name: string; location: string; active: boolean; created_at: string };
type CreateResponse = Device & { api_key_once?: string | null };

export default function Devices() {
  const [items, setItems] = useState<Device[]>([]);
  const [form, setForm] = useState({ name: "", location: "", api_key: "" });
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await api.get("/api/devices/");
    setItems(res.data);
  }
  useEffect(() => { load().catch(() => setErr("Hardware scan failed")); }, []);

  async function create() {
    setErr(null);
    setCreatedKey(null);
    try {
      const res = await api.post<CreateResponse>("/api/devices/", { ...form, active: true });
      setCreatedKey(res.data.api_key_once || null);
      setForm({ name: "", location: "", api_key: "" });
      await load();
    } catch {
      setErr("AUTH_ERROR: API key must be >= 16 chars");
    }
  }

  async function toggle(d: Device) {
    await api.patch(`/api/devices/${d.id}/`, { active: !d.active });
    await load();
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>Hardware Registry</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Manage terminal endpoints and secure API credentials</div>
      </header>

      <div className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Initialize New Terminal</h2>
        <FormRow>
          <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Terminal Name" />
          <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Deployment Location" />
          <input className="input" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} placeholder="Secure Key (min 16 chars)" />
          <button className="btn" onClick={create} disabled={!form.name || form.api_key.length < 16}>Initialize</button>
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
        {createdKey && (
          <div className="card" style={{ marginTop: "16px", border: "1px dashed hsl(var(--status-warning))", background: "hsl(var(--status-warning) / 0.1)" }}>
            <div style={{ fontSize: "12px", fontWeight: "bold", color: "hsl(var(--status-warning))", padding: "8px" }}>CRITICAL: BACKUP API KEY NOW (SHOWN ONCE)</div>
            <div style={{ padding: "12px", fontFamily: "monospace", fontSize: "16px", letterSpacing: "2px", fontWeight: "bold" }}>{createdKey}</div>
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead><tr><th>ID</th><th>Terminal</th><th>Location</th><th>System State</th><th>Actions</th></tr></thead>
          <tbody>
            {items.map(d => (
              <tr key={d.id}>
                <td style={{ opacity: 0.6 }}>#{d.id}</td>
                <td style={{ fontWeight: 600 }}>{d.name}</td>
                <td style={{ fontSize: "12px" }}>{d.location}</td>
                <td><Badge tone={d.active ? "good" : "bad"}>{d.active ? "ONLINE" : "OFFLINE"}</Badge></td>
                <td><button className="btn secondary" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => toggle(d)}>{d.active ? "SHUTDOWN" : "BOOT"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
