import React, { useEffect, useState } from "react";
import { api } from "../api/client";
import { FormRow } from "../components/FormRow";
import Badge from "../components/Badge";

type Department = { id: number; name: string };

export default function Departments() {
  const [items, setItems] = useState<Department[]>([]);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await api.get("/api/departments/");
    setItems(res.data);
  }

  useEffect(() => { load().catch(() => setErr("Failed to load")); }, []);

  async function create() {
    setErr(null);
    try {
      await api.post("/api/departments/", { name });
      setName("");
      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.name?.[0] || "Create failed");
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete department?")) return;
    await api.delete(`/api/departments/${id}/`);
    await load();
  }

  return (
    <div className="card">
      <div className="h1">Departments</div>
      {err && <Badge tone="bad">{err}</Badge>}

      <FormRow>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Department name" />
        <button className="btn" onClick={create} disabled={!name.trim()}>Add</button>
      </FormRow>

      <table className="table">
        <thead><tr><th>ID</th><th>Name</th><th /></tr></thead>
        <tbody>
          {items.map(d => (
            <tr key={d.id}>
              <td>{d.id}</td>
              <td>{d.name}</td>
              <td><button className="btn danger" onClick={() => remove(d.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
