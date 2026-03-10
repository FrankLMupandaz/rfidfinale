import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Department = { id: number; name: string };

export default function Departments() {
  const [items, setItems] = useState<Department[]>([]);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await api.get("/api/departments/");
    setItems(res.data);
  }

  useEffect(() => { load().catch(() => setErr("Failed to load")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/departments/", { name });
      setName("");
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.name?.[0] || "Create failed");
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete department?")) return;
    await api.delete(`/api/departments/${id}/`);
    await load();
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>Departments</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>System nodes for organizational categorization</div>
      </header>

      <div className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Register New Node</h2>
        <FormRow>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Node Name [e.g. LOGISTICS]" />
          <button className="btn" onClick={create} disabled={!name.trim()}>Create Node</button>
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead><tr><th style={{ width: "80px" }}>ID</th><th>Name</th><th style={{ width: "100px" }}>Actions</th></tr></thead>
          <tbody>
            {items.map(d => (
              <tr key={d.id}>
                <td style={{ opacity: 0.6 }}>#{d.id}</td>
                <td style={{ fontWeight: 600 }}>{d.name}</td>
                <td><button className="btn danger" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => remove(d.id)}>Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
