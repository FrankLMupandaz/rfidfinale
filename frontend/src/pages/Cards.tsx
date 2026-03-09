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

  useEffect(() => { load().catch(() => setErr("Failed to load")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/cards/", { ...form, employee: form.employee || null });
      setForm(f => ({ ...f, uid: "" }));
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.uid?.[0] || "Create failed");
    }
  }

  async function toggle(card: Card) {
    await api.patch(`/api/cards/${card.id}/`, { active: !card.active });
    await load();
  }

  return (
    <div className="card">
      <div className="h1">RFID Cards</div>
      {err && <Badge tone="bad">{err}</Badge>}

      <FormRow>
        <input className="input" value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} placeholder="UID (hex)" />
        <select value={form.employee} onChange={(e) => setForm({ ...form, employee: Number(e.target.value) })}>
          {emps.map(e => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
        </select>
        <button className="btn" onClick={create} disabled={!form.uid.trim()}>Add</button>
      </FormRow>

      <table className="table">
        <thead><tr><th>UID</th><th>Employee</th><th>Active</th><th /></tr></thead>
        <tbody>
          {items.map(c => (
            <tr key={c.id}>
              <td>{c.uid}</td>
              <td>{c.employee_name || <span className="muted">Unassigned</span>}</td>
              <td><Badge tone={c.active ? "good" : "bad"}>{c.active ? "ACTIVE" : "INACTIVE"}</Badge></td>
              <td><button className="btn secondary" onClick={() => toggle(c)}>{c.active ? "Disable" : "Enable"}</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
