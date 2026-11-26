import { h } from './dom.js';

export function SummaryFooter({ text }) {
  return h('footer', { class: 'sum', text });
}
