"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Titlebar } from "@/components/layout/titlebar";
import { isDesktop } from "@/lib/desktop";

type Props = {
  children: ReactNode;
};

/** Wraps the app in a clipped frame on Tauri so content respects rounded window corners. */
export function DesktopShell({ children }: Props) {
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    setDesktop(isDesktop());
  }, []);

  if (!desktop) {
    return <>{children}</>;
  }

  return (
    <div className="desktop-shell">
      <Titlebar />
      <div className="desktop-shell__content">{children}</div>
    </div>
  );
}
