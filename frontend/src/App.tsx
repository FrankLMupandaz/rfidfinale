import React from "react";
import { Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Departments from "./pages/Departments";
import Employees from "./pages/Employees";
import Cards from "./pages/Cards";
import Devices from "./pages/Devices";
import Shifts from "./pages/Shifts";
import Events from "./pages/Events";
import Reports from "./pages/Reports";
import Approvals from "./pages/Approvals";
import Protected from "./components/Protected";
import Layout from "./components/Layout";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={
          <Protected>
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/departments" element={<Departments />} />
                <Route path="/employees" element={<Employees />} />
                <Route path="/cards" element={<Cards />} />
                <Route path="/devices" element={<Devices />} />
                <Route path="/shifts" element={<Shifts />} />
                <Route path="/events" element={<Events />} />
                <Route path="/approvals" element={<Approvals />} />
                <Route path="/reports" element={<Reports />} />
              </Routes>
            </Layout>
          </Protected>
        }
      />
    </Routes>
  );
}
