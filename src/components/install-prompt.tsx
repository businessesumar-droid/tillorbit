"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "tillorbit_install_dismissed";

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/**
 * On iPhone/iPad, Apple only lets Safari install a website as an app
 * — Chrome, Firefox, and Edge on iOS all use Safari's engine under the
 * hood, but Apple blocks every one of them from offering "Add to Home
 * Screen" as a real install. Any other iOS browser's user agent string
 * includes its own marker (CriOS for Chrome, FxiOS for Firefox,
 * EdgiOS for Edge, OPT for Opera) even though it still says "Safari"
 * elsewhere in the string, so checking for those markers is the only
 * reliable way to tell them apart.
 */
function isIosNonSafari(): boolean {
  return /CriOS|FxiOS|EdgiOS|OPT\//i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [showIosSwitchToSafari, setShowIosSwitchToSafari] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (localStorage.getItem(DISMISSED_KEY) === "1" || isStandalone()) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser-only signals (localStorage, user agent, display-mode) that can't be known during SSR; this is the one-time setup for whether to show the banner at all.
    setDismissed(false);

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    if (isIos()) {
      if (isIosNonSafari()) {
        setShowIosSwitchToSafari(true);
      } else {
        setShowIosHint(true);
      }
    }

    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  function dismiss() {
    setDismissed(true);
    localStorage.setItem(DISMISSED_KEY, "1");
  }

  async function install() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    dismiss();
  }

  if (dismissed || (!deferredPrompt && !showIosHint && !showIosSwitchToSafari)) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-90 animate-in slide-in-from-bottom duration-300 sm:bottom-4 sm:left-auto sm:right-4 sm:max-w-sm">
      <div className="flex items-start gap-3 border-t border-border bg-card p-4 shadow-2xl sm:rounded-xl sm:border">
        <Download className="mt-0.5 size-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium">Install TillOrbit</p>
          {showIosSwitchToSafari ? (
            <p className="mt-0.5 text-muted-foreground">
              On iPhone/iPad, only <span className="font-medium text-foreground">Safari</span>{" "}
              can install an app like this — it&apos;s an Apple rule, not something this browser
              is doing wrong. Open this same page in Safari, then tap{" "}
              <Share className="mx-0.5 inline size-3.5 align-text-bottom" /> Share →
              &quot;Add to Home Screen&quot;.
            </p>
          ) : showIosHint ? (
            <p className="mt-0.5 text-muted-foreground">
              Tap <Share className="mx-0.5 inline size-3.5 align-text-bottom" /> Share, then
              &quot;Add to Home Screen&quot; — it opens like a real app, no app store needed.
            </p>
          ) : (
            <p className="mt-0.5 text-muted-foreground">
              Add it to your home screen or desktop — opens like a real app, updates itself
              automatically.
            </p>
          )}
          {!showIosHint && !showIosSwitchToSafari && (
            <button
              type="button"
              onClick={install}
              className="mt-2 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-white hover:bg-primary/90"
            >
              Install
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={dismiss}
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
