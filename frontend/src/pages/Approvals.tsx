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
    <div className="card">
      <div className="h1">Overtime approvals</div>
      {err && <Badge tone="bad">{err}</Badge>}

      <FormRow>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </FormRow>

      <table className="table">
        <thead>
          <tr>
            <th>Event</th>
            <th>Employee</th>
            <th>Clock-out time</th>
            <th>Minutes</th>
            <th>Payable</th>
            <th>Status</th>
            <th>Note</th>
            <th>Approved at</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>{item.event_id}</td>
              <td>{item.employee_name || <span className="muted">Unknown</span>}</td>
              <td>{new Date(item.device_timestamp).toLocaleString()}</td>
              <td>{item.overtime_minutes}</td>
              <td>{formatMoney(item.overtime_pay_amount)}</td>
              <td><Badge tone={toneFor(item.status) as any}>{item.status}</Badge></td>
              <td>
                <input
                  className="input"
                  value={item.note || ""}
                  onChange={(e) => setNote(item.id, e.target.value)}
                  placeholder="Optional note"
                />
              </td>
              <td>{item.approved_at ? new Date(item.approved_at).toLocaleString() : <span className="muted">-</span>}</td>
              <td>
                {statusFilter === "PENDING" ? (
                  <div className="row">
                    <button className="btn" onClick={() => updateApproval(item, "APPROVED")} disabled={savingId === item.id}>Approve</button>
                    <button className="btn danger" onClick={() => updateApproval(item, "REJECTED")} disabled={savingId === item.id}>Reject</button>
                  </div>
                ) : <span className="muted">No actions</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
