import { h } from './dom.js';

/* Header anatomy: glyph · action name · target · spacer · [stat] · [action] ·
   status pill · duration. The body is any block component (diff or terminal). */
export function ToolCard({
  event,
  glyph,
  name,
  target,
  status,
  tone = 'ok',
  seconds,
  diffStat,
  action,
  children = [],
}) {
  const header = h('header', {}, [
    h('span', { text: glyph }),
    h('b', { text: name }),
    h('code', { text: target }),
    h('span', { class: 'sp' }),
  ]);

  if (diffStat) {
    header.append(
      h('span', { class: 'stat' }, [
        h('span', { class: 'ad', text: `+${diffStat.add}` }),
        ' ',
        h('span', { class: 'dl', text: `-${diffStat.del}` }),
      ])
    );
  }

  if (action) {
    header.append(
      h('button', {
        class: 'btn copy',
        'data-cmd': action.command,
        text: action.label || 'Salin',
      })
    );
  }

  header.append(h('span', { class: `st ${tone}`, text: status }));
  if (seconds) header.append(h('span', { text: seconds }));

  const card = h('section', { class: 'tool', 'data-ev': event }, [header]);
  card.append(...children);
  return card;
}
