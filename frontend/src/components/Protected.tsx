import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../state/auth";

export default function Protected({ children }: { children: React.ReactNode }) {
  const { access } = useAuth();
  if (!access) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
