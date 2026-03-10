import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Department = { id: number; name: string };
type Employee = { id: number; employee_code: string; full_name: string };

type EventRow = {
  id: number;
  device_timestamp: string;
  uid: string;
  employee_name: string | null;
  department_name: string | null;
  event_type: string;
  late_minutes: number;
  overtime_minutes: number;
  overtime_status: string;
  late_deduction_amount: number;
  overtime_pay_amount: number;
  device_name: string;
  reader_location: string;
};

function isoDate(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatMoney(value: number) {
  return value.toFixed(2);
}

export default function Events() {
  const [deps, setDeps] = useState<Department[]>([]);
  const [emps, setEmps] = useState<Employee[]>([]);
  const [items, setItems] = useState<EventRow[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    department_id: "",
    employee_id: "",
    date_from: isoDate(new Date(Date.now() - 7 * 86400000)),
    date_to: isoDate(new Date())
  });

  async function load() {
    setErr(null);
    try {
      const [d, e, ev] = await Promise.all([
        api.get("/api/departments/"),
        api.get("/api/employees/"),
        api.get("/api/events/", { params: { ...filters } })
      ]);
      setDeps(d.data);
      setEmps(e.data);
      setItems(ev.data);
    } catch {
      setErr("Failed to load telemetry data");
    }
  }

  useEffect(() => { load(); }, [filters.department_id, filters.employee_id, filters.date_from, filters.date_to]);

  function toneForType(t: string) {
    if (t === "DENIED") return "bad";
    return undefined;
  }
  function toneForOt(s: string) {
    if (s === "PENDING") return "warn";
    if (s === "APPROVED") return "good";
    if (s === "REJECTED") return "bad";
    return undefined;
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>History / Logs</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Full transaction log for all RFID scan events</div>
      </header>

      <div className="card" style={{ padding: "20px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Filter Parameters</h2>
        <FormRow>
          <select className="input" value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value, employee_id: "" })}>
            <option value="">ALL DEPARTMENTS</option>
            {deps.map(d => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
          </select>

          <select className="input" value={filters.employee_id} onChange={(e) => setFilters({ ...filters, employee_id: e.target.value })}>
            <option value="">ALL SUBJECTS</option>
            {emps.map(emp => <option key={emp.id} value={String(emp.id)}>{emp.employee_code} - {emp.full_name}</option>)}
          </select>

          <input className="input" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} type="date" />
          <input className="input" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} type="date" />
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Subject</th>
              <th>Dept</th>
              <th>Hardware</th>
              <th>Location</th>
              <th>ID_HASH</th>
              <th>Action</th>
              <th>Latency</th>
              <th>Valuation</th>
              <th>Approval</th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr key={e.id}>
                <td style={{ fontSize: "12px" }}>{new Date(e.device_timestamp).toLocaleString()}</td>
                <td style={{ fontWeight: 600 }}>{e.employee_name || "?? ANALOG"}</td>
                <td>{e.department_name || "-"}</td>
                <td>{e.device_name}</td>
                <td>{e.reader_location || "-"}</td>
                <td style={{ fontFamily: "monospace", fontSize: "12px" }}>{e.uid}</td>
                <td><Badge tone={toneForType(e.event_type) as any}>{e.event_type}</Badge></td>
                <td>
                  {e.late_minutes ? (
                    <span style={{ color: "hsl(var(--status-warning))", fontWeight: 600 }}>+{e.late_minutes}m</span>
                  ) : (
                    <span className="muted">0ms</span>
                  )}
                </td>
                <td>${formatMoney(e.overtime_pay_amount || e.late_deduction_amount)}</td>
                <td><Badge tone={toneForOt(e.overtime_status) as any}>{e.overtime_status}</Badge></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
