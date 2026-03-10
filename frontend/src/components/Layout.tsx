import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../state/auth";

export default function Layout({ children }: { children: React.ReactNode }) {
  const { logout } = useAuth();
  const nav = useNavigate();

  function doLogout() {
    logout();
    nav("/login");
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "hsl(var(--background))" }}>
      {/* Sidebar */}
      <div
        style={{
          width: "260px",
          borderRight: "1px solid hsl(var(--border))",
          background: "hsl(var(--card))",
          display: "flex",
          flexDirection: "column",
          padding: "24px 16px"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "32px", padding: "0 8px" }}>
          <div style={{ width: "3px", height: "20px", background: "hsl(var(--primary))" }}></div>
          <h2 style={{ margin: 0, fontSize: "16px" }}>Core System</h2>
        </div>

        <nav className="nav" style={{ flexDirection: "column", gap: "4px", flex: 1 }}>
          <NavLink to="/" end className={({ isActive }) => isActive ? "active" : ""}>Dashboard</NavLink>
          <NavLink to="/departments" className={({ isActive }) => isActive ? "active" : ""}>Departments</NavLink>
          <NavLink to="/employees" className={({ isActive }) => isActive ? "active" : ""}>Employees</NavLink>
          <NavLink to="/cards" className={({ isActive }) => isActive ? "active" : ""}>RFID Cards</NavLink>
          <NavLink to="/devices" className={({ isActive }) => isActive ? "active" : ""}>Devices</NavLink>
          <NavLink to="/shifts" className={({ isActive }) => isActive ? "active" : ""}>Shifts</NavLink>
          <NavLink to="/events" className={({ isActive }) => isActive ? "active" : ""}>Events</NavLink>
          <NavLink to="/approvals" className={({ isActive }) => isActive ? "active" : ""}>OT Approvals</NavLink>
          <NavLink to="/reports" className={({ isActive }) => isActive ? "active" : ""}>Reports</NavLink>
        </nav>

        <button
          className="btn secondary"
          onClick={doLogout}
          style={{ width: "100%", marginTop: "auto", fontSize: "12px" }}
        >
          Termination / Logout
        </button>
      </div>

      {/* Main Content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <header
          style={{
            height: "64px",
            borderBottom: "1px solid hsl(var(--border))",
            padding: "0 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "hsl(var(--background))"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: "12px", color: "hsl(var(--muted-foreground))" }}>$ SYSTEM_READY</span>
            <div style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "hsl(var(--status-active))",
              boxShadow: "0 0 8px hsl(var(--status-active))"
            }}></div>
          </div>
          <div style={{ fontWeight: 700, textTransform: "uppercase", fontSize: "14px", letterSpacing: "2px" }}>
            RFID_GATE_LOG_v1.0
          </div>
        </header>

        <main style={{ flex: 1, overflowY: "auto", padding: "32px" }}>
          <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
