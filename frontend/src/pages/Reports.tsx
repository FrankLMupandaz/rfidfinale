import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

type Department = { id: number; name: string };

type LateRow = {
  employee_id: number;
  employee__full_name: string;
  employee__department__name: string;
  total_late_minutes: number;
  late_deduction_amount: number;
};

type OvertimeStatusRow = {
  overtime_status: string;
  total_overtime_minutes: number;
  overtime_pay_amount: number;
};

type OvertimeEmployeeRow = {
  employee_id: number;
  employee__full_name: string;
  employee__department__name: string;
  total_overtime_minutes: number;
  overtime_pay_amount: number;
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

export default function Reports() {
  const [deps, setDeps] = useState<Department[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    department_id: "",
    date_from: isoDate(new Date(Date.now() - 30 * 86400000)),
    date_to: isoDate(new Date())
  });

  const [lateData, setLateData] = useState<LateRow[]>([]);
  const [otData, setOtData] = useState<{ totals_by_status: OvertimeStatusRow[]; totals_by_employee: OvertimeEmployeeRow[] } | null>(null);

  async function load() {
    setErr(null);
    try {
      const d = await api.get("/api/departments/");
      setDeps(d.data);

      const [late, ot] = await Promise.all([
        api.get("/api/reports/lateness/", { params: { ...filters } }),
        api.get("/api/reports/overtime/", { params: { ...filters } })
      ]);
      setLateData(late.data);
      setOtData(ot.data);
    } catch {
      setErr("Failed to compute system parameters");
    }
  }

  useEffect(() => { load(); }, [filters.department_id, filters.date_from, filters.date_to]);

  const lateChart = useMemo(() => lateData.slice(0, 10).map(r => ({ name: r.employee__full_name, late: r.total_late_minutes })), [lateData]);
  const otChart = useMemo(() => ((otData?.totals_by_status || []) as OvertimeStatusRow[]).map(r => ({ status: r.overtime_status, minutes: r.total_overtime_minutes })), [otData]);
  const totalLateAmount = useMemo(() => lateData.reduce((sum, row) => sum + row.late_deduction_amount, 0), [lateData]);
  const totalOtAmount = useMemo(() => (otData?.totals_by_status || []).reduce((sum, row) => sum + row.overtime_pay_amount, 0), [otData]);

  return (
    <div style={{ display: "grid", gap: "24px" }}>
      <header>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "8px" }}>
          <div style={{ width: "4px", height: "24px", background: "hsl(var(--primary))" }}></div>
          <h1 style={{ margin: 0 }}>System Analytics</h1>
        </div>
        <div className="muted" style={{ fontSize: "14px" }}>Computed performance and attendance reports</div>
      </header>

      <div className="card" style={{ padding: "20px" }}>
        <h2 style={{ fontSize: "14px", marginBottom: "16px" }}>Query Scope</h2>
        <FormRow>
          <select className="input" value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}>
            <option value="">ALL DEPARTMENTS</option>
            {deps.map(d => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
          </select>
          <input className="input" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} type="date" />
          <input className="input" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} type="date" />
        </FormRow>
        {err && <div className="badge bad" style={{ marginTop: "12px" }}>{err}</div>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "24px" }}>
        <div className="card" style={{ padding: "24px" }}>
          <div className="row" style={{ alignItems: "center", gap: "12px", marginBottom: "16px" }}>
            <div style={{ width: "8px", height: "8px", background: "hsl(var(--status-bad))" }}></div>
            <div style={{ fontSize: "12px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "1px" }}>Late Deductions Total</div>
          </div>
          <div style={{ fontSize: "32px", fontWeight: 800 }}>${formatMoney(totalLateAmount)}</div>
        </div>

        <div className="card" style={{ padding: "24px" }}>
          <div className="row" style={{ alignItems: "center", gap: "12px", marginBottom: "16px" }}>
            <div style={{ width: "8px", height: "8px", background: "hsl(var(--status-good))" }}></div>
            <div style={{ fontSize: "12px", fontWeight: "bold", textTransform: "uppercase", letterSpacing: "1px" }}>Overtime Payables Total</div>
          </div>
          <div style={{ fontSize: "32px", fontWeight: 800 }}>${formatMoney(totalOtAmount)}</div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(450px, 1fr))", gap: "24px" }}>
        <div className="card" style={{ padding: "24px" }}>
          <h3 style={{ fontSize: "14px", marginBottom: "20px" }}>Lateness Distribution (Subject Top 10)</h3>
          <div style={{ height: "260px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lateChart}>
                <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={10} hide />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "0" }}
                  itemStyle={{ color: "hsl(var(--primary))", fontFamily: "monospace" }}
                />
                <Bar dataKey="late" fill="hsl(var(--primary))">
                  {lateChart.map((_, index) => (
                    <Cell key={`cell-${index}`} fillOpacity={0.8 - (index * 0.05)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card" style={{ padding: "24px" }}>
          <h3 style={{ fontSize: "14px", marginBottom: "20px" }}>Overtime Validation State</h3>
          <div style={{ height: "260px" }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={otChart}>
                <XAxis dataKey="status" stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "0" }}
                  itemStyle={{ color: "hsl(var(--secondary-foreground))", fontFamily: "monospace" }}
                />
                <Bar dataKey="minutes" fill="hsl(var(--secondary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: "16px", borderBottom: "1px solid hsl(var(--border))", background: "hsl(var(--muted) / 0.3)" }}>
          <h3 style={{ fontSize: "14px", margin: 0 }}>Subject Lateness Breakdown</h3>
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Node</th>
              <th>Accumulated Lateness</th>
              <th>Deduction Amount</th>
            </tr>
          </thead>
          <tbody>
            {lateData.map((row) => (
              <tr key={row.employee_id}>
                <td style={{ fontWeight: 600 }}>{row.employee__full_name}</td>
                <td>{row.employee__department__name}</td>
                <td><span style={{ color: "hsl(var(--status-warning))" }}>{row.total_late_minutes}m</span></td>
                <td><span style={{ fontWeight: 600 }}>${formatMoney(row.late_deduction_amount)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
