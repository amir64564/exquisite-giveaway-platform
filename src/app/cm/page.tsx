"use client";

import React from "react";
import { CmOperationsView } from "@/components/cm/CmOperationsView";
import { TeamOnly } from "@/components/cm/TeamOnly";

export default function CmPage() {
  return (
    <TeamOnly>
      <div data-compas-section="CM">
        <CmOperationsView />
      </div>
    </TeamOnly>
  );
}
