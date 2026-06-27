"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Window } from "@tauri-apps/api/window";
import { isDesktop } from "@/lib/desktop";
import { cn } from "@/lib/utils";

export function Titlebar() {
  const [mounted, setMounted] = useState(false);
  const [appWindow, setAppWindow] = useState<Window | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!isDesktop()) return;

    let unlisten: (() => void) | undefined;

    void import("@tauri-apps/api/window").then(async (mod) => {
      const win = mod.getCurrentWindow();
      setAppWindow(win);
      document.documentElement.classList.add("tauri-desktop");
      document.body.classList.add("tauri-desktop");

      setIsMaximized(await win.isMaximized());

      unlisten = await win.onResized(async () => {
        setIsMaximized(await win.isMaximized());
      });
    });

    return () => {
      unlisten?.();
      document.documentElement.classList.remove("tauri-desktop");
      document.body.classList.remove("tauri-desktop");
    };
  }, []);

  if (!mounted || !isDesktop()) return null;

  const handleMinimize = () => void appWindow?.minimize();
  const handleMaximize = () => void appWindow?.toggleMaximize();
  const handleClose = () => void appWindow?.close();

  return (
    <header
      data-tauri-drag-region
      className="tauri-titlebar fixed inset-x-0 top-0 z-[9999] flex h-11 select-none items-stretch justify-between border-b border-white/[0.06] bg-[#07080c]/95 text-white backdrop-blur-xl"
    >
      <div
        data-tauri-drag-region
        className="flex min-w-0 flex-1 items-center gap-2.5 px-4 text-xs font-semibold tracking-[0.2em] text-white/50 uppercase"
      >
        <span
          data-tauri-drag-region
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-500 to-indigo-500 text-[10px] font-bold text-white shadow-lg shadow-cyan-500/20"
        >
          Φ
        </span>
        <span data-tauri-drag-region className="truncate font-semibold tracking-normal text-white/75 normal-case">
          Irshad
        </span>
      </div>

      <div className="flex h-full shrink-0 items-stretch">
        <TitlebarButton label="Minimize" onClick={handleMinimize} className="hover:bg-white/[0.08]">
          <path strokeLinecap="round" d="M5 12h14" />
        </TitlebarButton>

        <TitlebarButton
          label={isMaximized ? "Restore" : "Maximize"}
          onClick={handleMaximize}
          className="hover:bg-white/[0.08]"
        >
          {isMaximized ? (
            <>
              <rect x="7" y="9" width="10" height="8" rx="1" />
              <path d="M9 7h8v8" />
            </>
          ) : (
            <rect x="6" y="6" width="12" height="12" rx="1.5" />
          )}
        </TitlebarButton>

        <TitlebarButton label="Close" onClick={handleClose} className="hover:bg-red-600 hover:text-white">
          <path strokeLinecap="round" d="M7 7l10 10M17 7L7 17" />
        </TitlebarButton>
      </div>
    </header>
  );
}

function TitlebarButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex h-11 w-12 items-center justify-center text-white/55 transition-colors duration-150",
        className,
      )}
    >
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
        {children}
      </svg>
    </button>
  );
}
