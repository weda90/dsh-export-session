import { h } from './dom.js';

const FILTERS = [
  { key: 'think', label: 'Reasoning', swatch: 'is-think' },
  { key: 'tool', label: 'Aksi tool', swatch: 'is-tool' },
  { key: 'diff', label: 'Perubahan file', swatch: 'is-diff' },
  { key: 'term', label: 'Terminal', swatch: 'is-term' },
];

/* The rail is generated from the transcript, so the export stays a single
   source of truth: add a turn, the outline follows. */
export function Rail({ title, meta, turns, files, shortcuts, onNavigate, onFilter }) {
  const outline = h(
    'ul',
    { class: 'ol' },
    turns.map((turn) =>
      h('li', {}, [
        h(
          'button',
          {
            'data-go': turn.id,
            on: { click: () => onNavigate(turn.id) },
          },
          [
            turn.label,
            h(
              'div',
              { class: 'ticks' },
              turn.events.map((event) => h('i', { class: `t-${event}` }))
            ),
          ]
        ),
      ])
    )
  );

  const filters = h(
    'div',
    { class: 'filters' },
    FILTERS.map((filter) =>
      h('label', {}, [
        h('input', {
          type: 'checkbox',
          checked: true,
          'data-f': filter.key,
          on: { change: (event) => onFilter(filter.key, event.target.checked) },
        }),
        h('span', { class: `swatch ${filter.swatch}`, text: '■' }),
        filter.label,
      ])
    )
  );

  const fileList = h(
    'ul',
    { class: 'files' },
    files.map((file) =>
      h('li', {}, [
        h('a', { href: `#${file.id}` }, [
          h('span', { text: file.path }),
          h('span', { class: 'n' }, [
            h('span', { class: 'ad', text: `+${file.add}` }),
            ' ',
            h('span', { class: 'dl', text: `-${file.del}` }),
          ]),
        ]),
      ])
    )
  );

  const keys = h(
    'ul',
    { class: 'keys' },
    shortcuts.map((shortcut) =>
      h('li', {}, [
        shortcut.label,
        h(
          'span',
          {},
          shortcut.keys.flatMap((key, index) => [
            index > 0 ? ' ' : '',
            h('kbd', { text: key }),
          ])
        ),
      ])
    )
  );

  return h(
    'aside',
    { class: 'rail', id: 'rail', 'aria-label': 'Navigasi sesi' },
    [
      h('h1', { text: title }),
      h('p', { class: 'meta', text: meta }),
      h('h2', { text: 'Alur sesi' }),
      outline,
      h('h2', { text: 'Tampilkan' }),
      filters,
      h('h2', { text: 'File berubah' }),
      fileList,
      h('h2', { text: 'Shortcut' }),
      keys,
    ]
  );
}
