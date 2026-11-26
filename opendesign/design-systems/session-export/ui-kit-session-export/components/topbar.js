import { h } from './dom.js';

export function Topbar({ onSearch, onMode, onTheme, onMenu }) {
  const search = h('input', {
    type: 'search',
    class: 'search',
    placeholder: 'Cari di sesi ( / )',
    'aria-label': 'Cari di sesi',
    on: { input: (event) => onSearch(event.target.value) },
  });
  const count = h('span', { class: 'btn count' });
  const mode = h('button', {
    class: 'btn mode-btn',
    'aria-pressed': 'false',
    text: 'Split diff',
    on: { click: onMode },
  });
  const theme = h('button', { class: 'btn theme-btn', text: 'Tema', on: { click: onTheme } });
  const menu = h('button', {
    class: 'btn menu-btn',
    'aria-label': 'Buka navigasi',
    text: 'Menu',
    on: { click: onMenu },
  });

  const node = h('div', { class: 'top' }, [
    menu,
    search,
    h('div', { class: 'top-actions' }, [count, mode, theme]),
  ]);
  return { node, search, count, mode, theme };
}
