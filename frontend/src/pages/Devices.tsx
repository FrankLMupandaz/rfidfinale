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
  useEffect(() => { load().catch(() => setErr("Failed to load")); }, []);

  async function create() {
    setErr(null);
    setCreatedKey(null);
    try {
      const res = await api.post<CreateResponse>("/api/devices/", { ...form, active: true });
      setCreatedKey(res.data.api_key_once || null);
      setForm({ name: "", location: "", api_key: "" });
      await load();
    } catch {
      setErr("Create failed (api_key must be at least 16 chars)");
    }
  }

  async function toggle(d: Device) {
    await api.patch(`/api/devices/${d.id}/`, { active: !d.active });
    await load();
  }

  return (
    <div className="card">
      <div className="h1">Devices</div>
      <div className="muted" style={{ marginBottom: 10 }}>
        API keys are shown once on creation. Store them safely.
      </div>

      {err && <Badge tone="bad">{err}</Badge>}
      {createdKey && <div style={{ margin: "10px 0" }}><Badge tone="warn">New API Key: {createdKey}</Badge></div>}

      <FormRow>
        <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Device name" />
        <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Location" />
        <input className="input" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} placeholder="API key (min 16 chars)" />
        <button className="btn" onClick={create} disabled={!form.name || form.api_key.length < 16}>Add</button>
      </FormRow>

      <table className="table">
        <thead><tr><th>ID</th><th>Name</th><th>Location</th><th>Active</th><th /></tr></thead>
        <tbody>
          {items.map(d => (
            <tr key={d.id}>
              <td>{d.id}</td>
              <td>{d.name}</td>
              <td>{d.location}</td>
              <td><Badge tone={d.active ? "good" : "bad"}>{d.active ? "ACTIVE" : "INACTIVE"}</Badge></td>
              <td><button className="btn secondary" onClick={() => toggle(d)}>{d.active ? "Disable" : "Enable"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
