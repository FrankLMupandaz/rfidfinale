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
    <div className="container">
      <div className="topbar">
        <div>
          <div className="h1">RFID Attendance</div>
          <div className="muted">ESP32 readers, approval workflow, reports, and payroll visibility</div>
        </div>
        <button className="btn secondary" onClick={doLogout}>Logout</button>
      </div>

      <div className="nav">
        <NavLink to="/" end className={({isActive}) => isActive ? "active" : ""}>Dashboard</NavLink>
        <NavLink to="/departments" className={({isActive}) => isActive ? "active" : ""}>Departments</NavLink>
        <NavLink to="/employees" className={({isActive}) => isActive ? "active" : ""}>Employees</NavLink>
        <NavLink to="/cards" className={({isActive}) => isActive ? "active" : ""}>RFID Cards</NavLink>
        <NavLink to="/devices" className={({isActive}) => isActive ? "active" : ""}>Devices</NavLink>
        <NavLink to="/shifts" className={({isActive}) => isActive ? "active" : ""}>Shifts</NavLink>
        <NavLink to="/events" className={({isActive}) => isActive ? "active" : ""}>Events</NavLink>
        <NavLink to="/approvals" className={({isActive}) => isActive ? "active" : ""}>OT Approvals</NavLink>
        <NavLink to="/reports" className={({isActive}) => isActive ? "active" : ""}>Reports</NavLink>
      </div>

      {children}
      <div style={{ height: 18 }} />
    </div>
  );
}
