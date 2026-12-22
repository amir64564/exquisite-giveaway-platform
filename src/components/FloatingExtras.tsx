"use client";

import React from "react";
import { usePathname } from "next/navigation";

/** Keeps the floating helpers from covering form controls on the create page on small screens. */
export function FloatingExtras({ children }: { children: React.ReactNode }) {
  return usePathname() === "/create" ? <div className="hidden lg:block">{children}</div> : <>{children}</>;
}
