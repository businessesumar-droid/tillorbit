"use client";

import { useEffect, useState } from "react";

const SHORTCUTS: { keys: string; description: string }[] = [
  { keys: "⌘K / Ctrl+K", description: "Open quick search — jump to any page" },
  { keys: "F2", description: "Open the pay panel (on the till)" },
  { keys: "F4", description: "Hold the current bill (on the till)" },
  { keys: "Esc", description: "Close any open panel or popup" },
  { keys: "?", description: "Show this list of shortcuts" },
];

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
}

export function ShortcutsHelp() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "?" && !isTypingTarget(e.target) && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
      <button
        aria-label="Close shortcuts"
        className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150"
        onClick={() => setOpen(false)}
      />
      <div className="relative z-10 w-full max-w-sm animate-in fade-in zoom-in-95 duration-150">
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
          <div className="border-b border-border px-4 py-3">
            <h2 className="font-medium">Keyboard shortcuts</h2>
          </div>
          <div className="space-y-1 p-3">
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex items-center justify-between gap-3 px-2 py-1.5 text-sm">
                <span className="text-muted-foreground">{s.description}</span>
                <kbd className="shrink-0 rounded border border-border bg-muted px-1.5 py-0.5 text-xs font-medium whitespace-nowrap">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
