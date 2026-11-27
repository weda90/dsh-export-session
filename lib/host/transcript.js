// lib/host/transcript.js — fetch session transcript from DSH host
//
// Uses ctx.sessionQuery (provided by dsh-session-query-sqlite) to read
// the replay-validated session log and metadata.

/**
 * Fetch a session transcript by ID.
 * @param {Object} ctx - Cordis context with sessionQuery injected
 * @param {string} sessionId - Session ID to fetch
 * @returns {Promise<{session: Object, title: string, events: Array}>}
 */
export async function fetchTranscript(ctx, sessionId) {
  const sessionQuery = ctx.sessionQuery;
  if (!sessionQuery) {
    throw new Error('sessionQuery not available in host context');
  }

  // Read session metadata
  const [session, title] = await Promise.all([
    sessionQuery.readSession(sessionId),
    sessionQuery.readTitle(sessionId),
  ]);

  if (!session) {
    throw new Error(`Session not found: ${sessionId}`);
  }

  // Read the full event log
  const { events } = await sessionQuery.readSession(sessionId);

  return {
    session: {
      id: session.id,
      cwd: session.cwd,
      workspacePath: session.workspacePath,
      projectRoot: session.projectRoot,
      root: session.root,
      createdAt: session.createdAt,
    },
    title,
    events,
  };
}

/**
 * Extract model info from events.
 * Model is found in the latest request/header event.
 * @param {Array} events - Session events
 * @returns {Object} Model info { provider, model, maxTokens }
 */
export function extractModelInfo(events) {
  // Find the latest request/header event
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.type === 'request/header' && event.data?.header?.config) {
      const config = event.data.header.config;
      return {
        provider: config.provider,
        model: config.model,
        maxTokens: config.maxTokens,
      };
    }
  }
  return { provider: 'unknown', model: 'unknown', maxTokens: 0 };
}