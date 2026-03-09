import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Department = { id: number; name: string };
type Employee = { id: number; employee_code: string; full_name: string };
type Shift = { id: number; applies_to_department: number | null; applies_to_employee: number | null; start_time: string; end_time: string; grace_minutes: number };

export default function Shifts() {
  const [deps, setDeps] = useState<Department[]>([]);
  const [emps, setEmps] = useState<Employee[]>([]);
  const [items, setItems] = useState<Shift[]>([]);
  const [form, setForm] = useState<Partial<Shift>>({
    applies_to_department: null,
    applies_to_employee: null,
    start_time: "08:00:00",
    end_time: "17:00:00",
    grace_minutes: 5
  });
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const [d, e, s] = await Promise.all([api.get("/api/departments/"), api.get("/api/employees/"), api.get("/api/shifts/")]);
    setDeps(d.data);
    setEmps(e.data);
    setItems(s.data);
  }

  useEffect(() => { load().catch(() => setErr("Failed to load")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/shifts/", form);
      await load();
    } catch {
      setErr("Create failed");
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete shift?")) return;
    await api.delete(`/api/shifts/${id}/`);
    await load();
  }

  return (
    <div className="card">
      <div className="h1">Shifts</div>
      <div className="muted" style={{ marginBottom: 10 }}>
        Leave department and employee empty to create a global default shift.
      </div>
      {err && <Badge tone="bad">{err}</Badge>}

      <FormRow>
        <select value={form.applies_to_department ?? ""} onChange={(e) => setForm({ ...form, applies_to_department: e.target.value ? Number(e.target.value) : null })}>
          <option value="">(Department: none)</option>
          {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select value={form.applies_to_employee ?? ""} onChange={(e) => setForm({ ...form, applies_to_employee: e.target.value ? Number(e.target.value) : null })}>
          <option value="">(Employee: none)</option>
          {emps.map(e => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
        </select>
        <input className="input" value={form.start_time || ""} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
        <input className="input" value={form.end_time || ""} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
        <input className="input" type="number" value={form.grace_minutes ?? 5} onChange={(e) => setForm({ ...form, grace_minutes: Number(e.target.value) })} />
        <button className="btn" onClick={create}>Add</button>
      </FormRow>

      <table className="table">
        <thead><tr><th>ID</th><th>Department ID</th><th>Employee ID</th><th>Start</th><th>End</th><th>Grace</th><th /></tr></thead>
        <tbody>
          {items.map(s => (
            <tr key={s.id}>
              <td>{s.id}</td>
              <td>{s.applies_to_department ?? <span className="muted">-</span>}</td>
              <td>{s.applies_to_employee ?? <span className="muted">-</span>}</td>
              <td>{s.start_time}</td>
              <td>{s.end_time}</td>
              <td>{s.grace_minutes}m</td>
              <td><button className="btn danger" onClick={() => remove(s.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
