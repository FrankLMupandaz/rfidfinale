import React from "react";
export function FormRow({ children }: { children: React.ReactNode }) {
  return <div className="row" style={{ alignItems: "center", marginBottom: 10 }}>{children}</div>;
}
