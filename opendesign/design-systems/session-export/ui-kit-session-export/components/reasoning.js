import { h, rich } from './dom.js';

/* Collapsed by default once the answer is known; open while it explains an
   active decision. Label always carries the duration. */
export function Reasoning({ seconds, text, open = false }) {
  const details = h('details', { class: 'think', 'data-ev': 'think' }, [
    h('summary', { text: `Reasoning (${seconds} dtk)` }),
    h('p', {}, [rich(text)]),
  ]);
  details.open = open;
  return details;
}
