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

  useEffect(() => { load().catch(() => setErr("Failed to load shift definitions")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/shifts/", form);
      await load();
    } catch {
      setErr("Failed to commit shift record");
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete shift policy?")) return;
    await api.delete(`/api/shifts/${id}/`);
    await load();
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>Shift Policies</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Define operational windows and grace thresholds for system nodes</div>
      </header>

      <div className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Register New Operational Window</h2>
        <FormRow>
          <select className="input" value={form.applies_to_department ?? ""} onChange={(e) => setForm({ ...form, applies_to_department: e.target.value ? Number(e.target.value) : null })}>
            <option value="">[NODE: ALL DEPARTMENTS]</option>
            {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select className="input" value={form.applies_to_employee ?? ""} onChange={(e) => setForm({ ...form, applies_to_employee: e.target.value ? Number(e.target.value) : null })}>
            <option value="">[SUBJECT: ALL EMPLOYEES]</option>
            {emps.map(e => <option key={e.id} value={e.id}>{e.employee_code} - {e.full_name}</option>)}
          </select>
          <input className="input" value={form.start_time || ""} onChange={(e) => setForm({ ...form, start_time: e.target.value })} placeholder="START 00:00:00" />
          <input className="input" value={form.end_time || ""} onChange={(e) => setForm({ ...form, end_time: e.target.value })} placeholder="END 00:00:00" />
          <input className="input" type="number" value={form.grace_minutes ?? 5} onChange={(e) => setForm({ ...form, grace_minutes: Number(e.target.value) })} placeholder="GRACE MINS" />
          <button className="btn" onClick={create}>Add Policy</button>
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead><tr><th>Policy ID</th><th>Dept Scope</th><th>Subject Scope</th><th>Active Window</th><th>Grace</th><th>Actions</th></tr></thead>
          <tbody>
            {items.map(s => (
              <tr key={s.id}>
                <td style={{ opacity: 0.6 }}>#{s.id}</td>
                <td style={{ fontWeight: s.applies_to_department ? 600 : 400 }}>{s.applies_to_department ? `DEPT_${s.applies_to_department}` : "GLOBAL"}</td>
                <td style={{ fontWeight: s.applies_to_employee ? 600 : 400 }}>{s.applies_to_employee ? `EMP_${s.applies_to_employee}` : "GLOBAL"}</td>
                <td style={{ fontFamily: "monospace", letterSpacing: "1px" }}>{s.start_time} - {s.end_time}</td>
                <td><Badge tone="warn">{s.grace_minutes}m</Badge></td>
                <td><button className="btn danger" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => remove(s.id)}>Void</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
