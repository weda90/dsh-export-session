// lib/host/serializers/json.js — JSON serializer for internal model
//
// Produces deterministic, diff-friendly JSON output suitable for
// programmatic consumption and storage.

/**
 * Serialize internal model to JSON string.
 * @param {Object} model - Internal model (dsh-session-export/1 schema)
 * @param {Object} [options] - Export options
 * @param {boolean} [options.hideToolIO] - hide tool input/output fields
 * @returns {string} JSON string with deterministic key ordering
 */
export function serializeJson(model, options = {}) {
  const ordered = orderKeys(stripToolIO(model, options));
  return JSON.stringify(ordered, null, 2);
}

/**
 * Return a deep copy of the model with tool input/output removed when
 * options.hideToolIO is set. Without the option the model is returned as-is
 * (orderKeys never mutates its input).
 * @param {Object} model - Internal model
 * @param {Object} options - Export options
 * @returns {Object} Model possibly without tool input/output
 */
function stripToolIO(model, options) {
  if (options.hideToolIO !== true) {
    return model;
  }
  const copy = JSON.parse(JSON.stringify(model));
  for (const msg of copy.messages || []) {
    for (const block of msg.blocks || []) {
      if (block.type === 'tool_call') {
        delete block.input;
        delete block.output;
      }
    }
  }
  return copy;
}

/**
 * Recursively order object keys for deterministic serialization.
 * Arrays are preserved as-is, objects get sorted keys.
 * @param {*} value - Value to order
 * @returns {*} Value with ordered keys
 */
function orderKeys(value) {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(orderKeys);
  }

  // Sort keys alphabetically for deterministic output
  const ordered = {};
  for (const key of Object.keys(value).sort()) {
    ordered[key] = orderKeys(value[key]);
  }
  return ordered;
}