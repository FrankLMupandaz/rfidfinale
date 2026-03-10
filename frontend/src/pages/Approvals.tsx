import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Approval = {
  id: number;
  event_id: string;
  employee_name: string | null;
  status: string;
  note: string;
  approved_at: string | null;
  overtime_minutes: number;
  overtime_pay_amount: number;
  device_timestamp: string;
};

function formatMoney(value: number) {
  return value.toFixed(2);
}

export default function Approvals() {
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [items, setItems] = useState<Approval[]>([]);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    setErr(null);
    try {
      const res = await api.get("/api/overtime-approvals/", { params: { status: statusFilter } });
      setItems(res.data);
    } catch {
      setErr("Failed to load overtime approvals");
    }
  }

  useEffect(() => { load(); }, [statusFilter]);

  async function updateApproval(item: Approval, nextStatus: "APPROVED" | "REJECTED") {
    setSavingId(item.id);
    setErr(null);
    try {
      await api.patch(`/api/overtime-approvals/${item.id}/`, {
        status: nextStatus,
        note: item.note || ""
      });
      await load();
    } catch {
      setErr(`Failed to mark overtime as ${nextStatus.toLowerCase()}`);
    } finally {
      setSavingId(null);
    }
  }

  function toneFor(status: string) {
    if (status === "PENDING") return "warn";
    if (status === "APPROVED") return "good";
    if (status === "REJECTED") return "bad";
    return undefined;
  }

  function setNote(id: number, note: string) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, note } : item));
  }

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>Approvals</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Manage and validate pending overtime requests</div>
      </header>

      <div className="card" style={{ padding: "20px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Filter by Status</h2>
        <FormRow>
          <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="PENDING">PENDING VALIDATION</option>
            <option value="APPROVED">COMMITTED / APPROVED</option>
            <option value="REJECTED">VOID / REJECTED</option>
          </select>
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Subject</th>
              <th>Clock-Out</th>
              <th>Duration</th>
              <th>Valuation</th>
              <th>Status</th>
              <th>Log Note</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td style={{ opacity: 0.6, fontSize: "12px" }}>#{item.id}</td>
                <td style={{ fontWeight: 600 }}>{item.employee_name || "?? ANALOG"}</td>
                <td>{new Date(item.device_timestamp).toLocaleString()}</td>
                <td>{item.overtime_minutes}m</td>
                <td style={{ fontWeight: 600 }}>${formatMoney(item.overtime_pay_amount)}</td>
                <td><Badge tone={toneFor(item.status) as any}>{item.status}</Badge></td>
                <td>
                  <input
                    className="input"
                    value={item.note || ""}
                    onChange={(e) => setNote(item.id, e.target.value)}
                    placeholder="Terminal note..."
                    style={{ minWidth: "150px" }}
                  />
                </td>
                <td>
                  {statusFilter === "PENDING" ? (
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button className="btn" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={() => updateApproval(item, "APPROVED")} disabled={savingId === item.id}>ACCEPT</button>
                      <button className="btn danger" style={{ padding: "4px 12px", fontSize: "12px" }} onClick={() => updateApproval(item, "REJECTED")} disabled={savingId === item.id}>REJECT</button>
                    </div>
                  ) : (
                    <div style={{ fontSize: "11px", opacity: 0.5 }}>
                      SET: {item.approved_at ? new Date(item.approved_at).toLocaleDateString() : "N/A"}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
