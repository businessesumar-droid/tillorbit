"use client";

import { Logo } from "@/components/logo";

// Catches errors in the root layout itself (rare — most errors are
// caught by the (app)-level error.tsx instead, which keeps the
// sidebar visible). Must render its own <html>/<body> since it
// replaces the root layout entirely when triggered, so it can't use
// the Geist font variables or Tailwind theme the normal layout sets
// up — kept intentionally plain/inline for that reason.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f172a",
          padding: "1rem",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "24rem",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "1.5rem",
          }}
        >
          <Logo markClassName="size-9" wordmarkClassName="text-xl font-semibold text-white" />
          <div
            style={{
              width: "100%",
              background: "white",
              borderRadius: "1rem",
              padding: "2rem",
              textAlign: "center",
              boxShadow: "0 25px 50px -12px rgb(0 0 0 / 0.4)",
            }}
          >
            <h1 style={{ fontSize: "1.25rem", fontWeight: 600 }}>Something went wrong</h1>
            <p style={{ marginTop: "0.5rem", fontSize: "0.875rem", color: "#64748b" }}>
              TillOrbit hit an unexpected problem. Try again, or reload the page.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{
                marginTop: "1.5rem",
                width: "100%",
                borderRadius: "0.5rem",
                background: "#4f46e5",
                color: "white",
                padding: "0.5rem 1rem",
                fontSize: "0.875rem",
                fontWeight: 500,
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
