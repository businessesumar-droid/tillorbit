"use client";

// Catches errors in the root layout itself (rare — most errors are
// caught by the (app)-level error.tsx instead, which keeps the
// sidebar visible). Must render its own <html>/<body> since it
// replaces the root layout entirely when triggered.
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-sm space-y-4 rounded-lg border bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="text-sm text-gray-500">
            TillOrbit hit an unexpected problem. Try again, or reload the page.
          </p>
          <button
            type="button"
            onClick={reset}
            className="w-full rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
