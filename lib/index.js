// lib/index.js — host orchestrator skeleton for @weda90/dsh-session-export.
//
// Cordis plugins export an `apply(ctx)` callback. T01 registers the
// /api/session-export route so DSH can confirm the plugin is wired on boot.
// Real export contract (request { sessionId, format, saveTo }) in T02–T04.
//
// `connection` is declared in `inject` so the Cordis context proxy allows
// reading `ctx.connection` (plain property access is blocked without it).

const inject = ["connection"];

export function apply(ctx) {
  const connection = ctx && ctx.connection;
  if (!connection || !connection.fetch) {
    // Host isn't ready yet; route registration is best-effort for T01.
    return { name: '@weda90/dsh-session-export', version: '0.1.0' };
  }

  // Skeleton route: answers 200 so DSH can confirm the plugin is wired.
  // Real contract (request { sessionId, format, saveTo }) implemented in T02–T04.
  connection.fetch.register({
    path: '/api/session-export',
    methods: ['POST'],
    requestBody: 'buffered',
    async fetch(request) {
      const url = new URL(request.url);
      return new Response(
        JSON.stringify({
          ok: true,
          plugin: '@weda90/dsh-session-export',
          route: url.pathname,
          note: 'skeleton — real export implemented in T02–T04',
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    },
  });

  return { name: '@weda90/dsh-session-export', version: '0.1.0' };
}

export { inject };
