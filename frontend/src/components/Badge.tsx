import React from "react";

export default function Badge({ tone, children }: { tone?: "good" | "warn" | "bad"; children: React.ReactNode }) {
  const cls = `badge ${tone || ""}`.trim();
  return <span className={cls}>{children}</span>;
}
