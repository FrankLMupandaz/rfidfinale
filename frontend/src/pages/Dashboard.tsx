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
  if (!summary) return <div className="card">Loading telemetry data...</div>;

  const events: EventRow[] = summary.recent_events || [];

  return (
    <div style={{ display: "grid", gap: "32px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "baseline", gap: "12px", marginBottom: "8px" }}>
          <h1 style={{ margin: 0 }}>Overview</h1>
          <code style={{ fontSize: "14px", opacity: 0.6 }}>[{summary.date}]</code>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Operational metrics for central registration point</div>
      </header>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "16px"
        }}
      >
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span className="h2" style={{ fontSize: "12px", margin: 0 }}>Total Transactions</span>
          <div style={{ fontSize: "32px", fontWeight: 700, color: "hsl(var(--primary))" }}>{summary.total_events}</div>
        </div>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span className="h2" style={{ fontSize: "12px", margin: 0 }}>Latency Detected</span>
          <div style={{ fontSize: "32px", fontWeight: 700, color: "hsl(var(--status-warning))" }}>{summary.late_events}</div>
          <div className="muted" style={{ fontSize: "12px" }}>Cumulative: {summary.total_late_minutes}m</div>
        </div>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span className="h2" style={{ fontSize: "12px", margin: 0 }}>Pending Overtime</span>
          <div style={{ fontSize: "32px", fontWeight: 700, color: "hsl(var(--ring))" }}>{summary.pending_overtime_events}</div>
          <div className="muted" style={{ fontSize: "12px" }}>Volume: {summary.total_overtime_minutes}m</div>
        </div>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span className="h2" style={{ fontSize: "12px", margin: 0 }}>Access Denied</span>
          <div style={{ fontSize: "32px", fontWeight: 700, color: "hsl(var(--status-inactive))" }}>{summary.denied_events}</div>
        </div>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span className="h2" style={{ fontSize: "12px", margin: 0 }}>Total Adjustments</span>
          <div style={{ fontSize: "32px", fontWeight: 700 }}>{formatMoney(summary.late_deduction_total)}</div>
        </div>
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          <span className="h2" style={{ fontSize: "12px", margin: 0 }}>OT Valuation</span>
          <div style={{ fontSize: "32px", fontWeight: 700 }}>{formatMoney(summary.overtime_pay_total)}</div>
        </div>
      </div>

      <section>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "16px" }}>
          <div style={{ width: "2px", height: "16px", background: "hsl(var(--border))" }}></div>
          <h2 style={{ margin: 0 }}>Live Telemetry [Recent Events]</h2>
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
              {events.map((e) => (
                <tr key={e.id}>
                  <td style={{ fontSize: "12px" }}>{formatDateTime(e.device_timestamp)}</td>
                  <td style={{ fontWeight: 600 }}>{e.employee_name || "?? ANALOG"}</td>
                  <td>{e.department_name || "-"}</td>
                  <td>{e.device_name}</td>
                  <td>{e.reader_location || "-"}</td>
                  <td style={{ fontFamily: "monospace", fontSize: "12px" }}>{e.uid}</td>
                  <td>
                    <Badge tone={e.event_type === "DENIED" ? "bad" : undefined}>
                      {e.event_type}
                    </Badge>
                  </td>
                  <td>
                    {e.late_minutes ? (
                      <span style={{ color: "hsl(var(--status-warning))", fontWeight: 600 }}>+{e.late_minutes}m</span>
                    ) : (
                      <span className="muted">0ms</span>
                    )}
                  </td>
                  <td>${formatMoney(e.overtime_pay_amount || e.late_deduction_amount)}</td>
                  <td>
                    <Badge tone={toneFor(e.overtime_status) as any}>
                      {e.overtime_status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
