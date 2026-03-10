import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Employee = { id: number; full_name: string; employee_code: string };
type Card = { id: number; uid: string; employee: number | null; employee_name: string | null; active: boolean };

export default function Cards() {
  const [emps, setEmps] = useState<Employee[]>([]);
  const [items, setItems] = useState<Card[]>([]);
  const [form, setForm] = useState({ uid: "", employee: 0, active: true });
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const [e, c] = await Promise.all([api.get("/api/employees/"), api.get("/api/cards/")]);
    setEmps(e.data);
    setItems(c.data);
    if (!form.employee && e.data.length) setForm(f => ({ ...f, employee: e.data[0].id }));
  }

  useEffect(() => { load().catch(() => setErr("Database sync failed")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/cards/", { ...form, employee: form.employee || null });
      setForm(f => ({ ...f, uid: "" }));
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.uid?.[0] || "Authorization commit failed");
    }
  }

  async function toggle(card: Card) {
    await api.patch(`/api/cards/${card.id}/`, { active: !card.active });
    await load();
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>Access Tokens</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Manage RFID identity tokens and subject assignments</div>
      </header>

      <div className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Provision New Token</h2>
        <FormRow>
          <input className="input" value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} placeholder="UID HEX_ID [e.g. A4:B2:C1]" />
          <select className="input" value={form.employee} onChange={(e) => setForm({ ...form, employee: Number(e.target.value) })}>
            {emps.map(e => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
          </select>
          <button className="btn" onClick={create} disabled={!form.uid.trim()}>Authorize Token</button>
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead><tr><th>Hardware UID</th><th>Assigned Subject</th><th>Token State</th><th>Actions</th></tr></thead>
          <tbody>
            {items.map(c => (
              <tr key={c.id}>
                <td style={{ fontFamily: "monospace", letterSpacing: "1px", fontWeight: "bold" }}>{c.uid}</td>
                <td>{c.employee_name || <span className="muted">UNASSIGNED</span>}</td>
                <td><Badge tone={c.active ? "good" : "bad"}>{c.active ? "AUTHORIZED" : "REVOKED"}</Badge></td>
                <td><button className="btn secondary" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => toggle(c)}>{c.active ? "REVOKE" : "RESTORE"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
