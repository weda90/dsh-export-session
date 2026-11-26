import { h } from './dom.js';

/* lines = array of rows; each row is an array of { c?, t } segments where
   c is one of p | g | r1 | y | d | b | cmd. Plain text is always escaped by
   textContent, so tool output can never inject markup. */
export function TerminalBlock({ lines }) {
  const pre = h('pre', { class: 'term' });
  lines.forEach((row, index) => {
    if (index > 0) pre.append('\n');
    for (const segment of row) {
      if (segment.c) pre.append(h('span', { class: segment.c, text: segment.t }));
      else pre.append(segment.t);
    }
  });
  return pre;
}
