import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import Badge from "../components/Badge";

type EventRow = {
  id: number;
  device_timestamp: string;
  uid: string;
  employee_name: string | null;
  event_type: string;
  late_minutes: number;
  overtime_minutes: number;
  overtime_status: string;
  department_name: string | null;
  device_name: string;
  reader_location: string;
  late_deduction_amount: number;
  overtime_pay_amount: number;
};

function formatMoney(value: number) {
  return value.toFixed(2);
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString();
}

export default function Dashboard() {
  const [summary, setSummary] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const today = useMemo(() => {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }, []);

  useEffect(() => {
    (async () => {
      setErr(null);
      try {
        const res = await api.get("/api/dashboard/summary/", { params: { date: today } });
        setSummary(res.data);
      } catch (e: any) {
        setErr(e?.response?.data?.detail || "Failed to load dashboard");
      }
    })();
  }, [today]);

  function toneFor(status: string) {
    if (status === "PENDING") return "warn";
    if (status === "APPROVED") return "good";
    if (status === "REJECTED") return "bad";
    return undefined;
  }

  if (err) return <div className="card"><Badge tone="bad">{err}</Badge></div>;
  if (!summary) return <div className="card">Loading…</div>;

  const events: EventRow[] = summary.recent_events || [];

  return (
    <div className="card">
      <div className="h1">Today ({summary.date})</div>

      <div className="row" style={{ marginBottom: 12 }}>
        <div className="card" style={{ padding: 12, minWidth: 150 }}>
          <div className="h2">Total events</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{summary.total_events}</div>
        </div>
        <div className="card" style={{ padding: 12, minWidth: 150 }}>
          <div className="h2">Late scans</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{summary.late_events}</div>
          <div className="muted">{summary.total_late_minutes} min</div>
        </div>
        <div className="card" style={{ padding: 12, minWidth: 150 }}>
          <div className="h2">Pending OT</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{summary.pending_overtime_events}</div>
          <div className="muted">{summary.total_overtime_minutes} min</div>
        </div>
        <div className="card" style={{ padding: 12, minWidth: 150 }}>
          <div className="h2">Denied</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{summary.denied_events}</div>
        </div>
        <div className="card" style={{ padding: 12, minWidth: 170 }}>
          <div className="h2">Late deductions</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{formatMoney(summary.late_deduction_total)}</div>
        </div>
        <div className="card" style={{ padding: 12, minWidth: 170 }}>
          <div className="h2">OT payable</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{formatMoney(summary.overtime_pay_total)}</div>
        </div>
      </div>

      <div className="h2">Recent events</div>
      <table className="table">
        <thead>
          <tr>
            <th>Time</th>
            <th>Employee</th>
            <th>Dept</th>
            <th>Device</th>
            <th>Location</th>
            <th>UID</th>
            <th>Type</th>
            <th>Late</th>
            <th>OT</th>
            <th>Late Amt</th>
            <th>OT Amt</th>
            <th>OT Status</th>
          </tr>
        </thead>
        <tbody>
          {events.map((e) => (
            <tr key={e.id}>
              <td>{formatDateTime(e.device_timestamp)}</td>
              <td>{e.employee_name || <span className="muted">Unknown</span>}</td>
              <td>{e.department_name || <span className="muted">-</span>}</td>
              <td>{e.device_name}</td>
              <td>{e.reader_location || <span className="muted">-</span>}</td>
              <td>{e.uid}</td>
              <td><Badge tone={e.event_type === "DENIED" ? "bad" : undefined}>{e.event_type}</Badge></td>
              <td>{e.late_minutes ? <Badge tone="warn">{e.late_minutes}m</Badge> : <span className="muted">0</span>}</td>
              <td>{e.overtime_minutes ? <Badge tone="good">{e.overtime_minutes}m</Badge> : <span className="muted">0</span>}</td>
              <td>{formatMoney(e.late_deduction_amount)}</td>
              <td>{formatMoney(e.overtime_pay_amount)}</td>
              <td><Badge tone={toneFor(e.overtime_status) as any}>{e.overtime_status}</Badge></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
