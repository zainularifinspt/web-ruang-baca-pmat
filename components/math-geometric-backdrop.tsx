"use client";

import React from "react";
import dynamic from "next/dynamic";

const DesktopPolyhedronsBackdrop = dynamic(
  () => import("./desktop-polyhedrons").then((mod) => mod.DesktopPolyhedronsBackdrop),
  { ssr: false }
);

export function MathGeometricBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <DesktopPolyhedronsBackdrop />
    </div>
  );
}
