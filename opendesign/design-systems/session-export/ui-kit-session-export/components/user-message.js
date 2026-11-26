import { h, rich } from './dom.js';

export function UserMessage({ who = 'Kamu', time, text }) {
  return h('div', { class: 'user' }, [
    h('small', { text: `${who}, ${time}` }),
    rich(text),
  ]);
}
