"use client";

import { useEffect } from "react";
import { EntryGate } from "@/components/auth/entry-gate";
import { useMessenger } from "@/features/messaging/use-messenger";

export default function EntryPage() {
  const messenger = useMessenger();

  useEffect(() => {
    if (messenger.gateStatus === "ready") {
      window.location.replace("/");
    }
  }, [messenger.gateStatus]);

  return <EntryGate messenger={messenger} />;
}

