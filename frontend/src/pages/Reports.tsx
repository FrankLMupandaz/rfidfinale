import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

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
      setErr("Failed to load reports");
    }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => { load(); }, [filters.department_id, filters.date_from, filters.date_to]);

  const lateChart = useMemo(() => lateData.slice(0, 12).map(r => ({ name: r.employee__full_name, late: r.total_late_minutes })), [lateData]);
  const otChart = useMemo(() => ((otData?.totals_by_status || []) as OvertimeStatusRow[]).map(r => ({ status: r.overtime_status, minutes: r.total_overtime_minutes })), [otData]);
  const totalLateAmount = useMemo(() => lateData.reduce((sum, row) => sum + row.late_deduction_amount, 0), [lateData]);
  const totalOtAmount = useMemo(() => (otData?.totals_by_status || []).reduce((sum, row) => sum + row.overtime_pay_amount, 0), [otData]);

  return (
    <div className="card">
      <div className="h1">Reports</div>
      {err && <Badge tone="bad">{err}</Badge>}

      <FormRow>
        <select value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}>
          <option value="">All departments</option>
          {deps.map(d => <option key={d.id} value={String(d.id)}>{d.name}</option>)}
        </select>
        <input className="input" value={filters.date_from} onChange={(e) => setFilters({ ...filters, date_from: e.target.value })} type="date" />
        <input className="input" value={filters.date_to} onChange={(e) => setFilters({ ...filters, date_to: e.target.value })} type="date" />
      </FormRow>

      <div className="row" style={{ marginBottom: 12 }}>
        <div className="card" style={{ padding: 12, minWidth: 180 }}>
          <div className="h2">Late deduction total</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{formatMoney(totalLateAmount)}</div>
        </div>
        <div className="card" style={{ padding: 12, minWidth: 180 }}>
          <div className="h2">Overtime payable total</div>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{formatMoney(totalOtAmount)}</div>
        </div>
      </div>

      <div className="row">
        <div className="card" style={{ flex: 1, minWidth: 340 }}>
          <div className="h2">Top lateness (minutes)</div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lateChart}>
                <XAxis dataKey="name" hide />
                <YAxis />
                <Tooltip />
                <Bar dataKey="late" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="muted">Showing top 12 by total late minutes.</div>
        </div>

        <div className="card" style={{ flex: 1, minWidth: 340 }}>
          <div className="h2">Overtime totals by status (minutes)</div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={otChart}>
                <XAxis dataKey="status" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="minutes" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="muted">PENDING, APPROVED, and REJECTED totals.</div>
        </div>
      </div>

      <div className="h2" style={{ marginTop: 16 }}>Lateness by employee</div>
      <table className="table">
        <thead>
          <tr>
            <th>Employee</th>
            <th>Department</th>
            <th>Late minutes</th>
            <th>Deduction</th>
          </tr>
        </thead>
        <tbody>
          {lateData.map((row) => (
            <tr key={row.employee_id}>
              <td>{row.employee__full_name}</td>
              <td>{row.employee__department__name}</td>
              <td>{row.total_late_minutes}</td>
              <td>{formatMoney(row.late_deduction_amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="h2" style={{ marginTop: 16 }}>Overtime by employee</div>
      <table className="table">
        <thead>
          <tr>
            <th>Employee</th>
            <th>Department</th>
            <th>Minutes</th>
            <th>Payable</th>
          </tr>
        </thead>
        <tbody>
          {(otData?.totals_by_employee || []).map((row) => (
            <tr key={row.employee_id}>
              <td>{row.employee__full_name}</td>
              <td>{row.employee__department__name}</td>
              <td>{row.total_overtime_minutes}</td>
              <td>{formatMoney(row.overtime_pay_amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
