"use client";

import React from "react";
import { CreateGiveawayWizard } from "@/components/cm/CreateGiveawayWizard";
import { TeamOnly } from "@/components/cm/TeamOnly";

export default function CreatePage() {
  return (
    <TeamOnly>
      <CreateGiveawayWizard />
    </TeamOnly>
  );
}
