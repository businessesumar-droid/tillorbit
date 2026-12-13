// Vitest alias target for "server-only" (see vitest.config.mts). That
// package throws unless resolved under Next's "react-server" condition,
// which Vitest never sets — so importing any server-only module from a
// test fails immediately otherwise. Tests run as trusted server code
// too, so a no-op stub here is safe; it doesn't weaken the real
// Next.js/webpack build, which still uses the real package.
export {};
