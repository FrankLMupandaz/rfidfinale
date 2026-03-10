import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Department = { id: number; name: string };
type Employee = { id: number; employee_code: string; full_name: string; department: number; department_name: string; status: string };

export default function Employees() {
  const [deps, setDeps] = useState<Department[]>([]);
  const [items, setItems] = useState<Employee[]>([]);
  const [form, setForm] = useState({ employee_code: "", full_name: "", department: 0, status: "ACTIVE" });
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const [d, e] = await Promise.all([api.get("/api/departments/"), api.get("/api/employees/")]);
    setDeps(d.data);
    setItems(e.data);
    if (!form.department && d.data.length) setForm(f => ({ ...f, department: d.data[0].id }));
  }

  useEffect(() => { load().catch(() => setErr("Failed to load")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/employees/", form);
      setForm(f => ({ ...f, employee_code: "", full_name: "" }));
      await load();
    } catch {
      setErr("Create failed");
    }
  }

  async function toggleStatus(emp: Employee) {
    const next = emp.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    await api.patch(`/api/employees/${emp.id}/`, { status: next });
    await load();
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>Employees</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Manage system subjects and their departmental assignments</div>
      </header>

      <div className="card" style={{ padding: "24px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Register New Subject</h2>
        <FormRow>
          <input className="input" value={form.employee_code} onChange={(e) => setForm({ ...form, employee_code: e.target.value })} placeholder="Code [e.g. EMP001]" />
          <input className="input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Full Name" />
          <select className="input" value={form.department} onChange={(e) => setForm({ ...form, department: Number(e.target.value) })}>
            {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select className="input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="ACTIVE">ACTIVE</option>
            <option value="INACTIVE">INACTIVE</option>
          </select>
          <button className="btn" onClick={create} disabled={!form.employee_code || !form.full_name || !form.department}>Add Subject</button>
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead><tr><th>Code</th><th>Name</th><th>Department</th><th>Status</th><th style={{ width: "100px" }}>Actions</th></tr></thead>
          <tbody>
            {items.map(e => (
              <tr key={e.id}>
                <td style={{ fontWeight: 600 }}>{e.employee_code}</td>
                <td>{e.full_name}</td>
                <td>{e.department_name}</td>
                <td><Badge tone={e.status === "ACTIVE" ? "good" : "bad"}>{e.status}</Badge></td>
                <td><button className="btn secondary" style={{ padding: "4px 8px", fontSize: "11px" }} onClick={() => toggleStatus(e)}>Toggle</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
