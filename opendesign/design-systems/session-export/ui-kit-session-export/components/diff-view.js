import { esc } from './dom.js';

/* Unified diff parser: same rules as `git diff`, so the export can consume
   tool output directly. One row = one visual line. */
export function parseDiff(source) {
  const rows = [];
  let oldLine = 0;
  let newLine = 0;
  const lines = source.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();

  for (const line of lines) {
    const hunk = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)/);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
      rows.push({ t: 'h', x: line });
      continue;
    }
    const sign = line[0];
    if (sign === '\\') continue; /* "\ No newline at end of file" */
    const code = line.slice(1);
    if (sign === '-') rows.push({ t: 'd', o: oldLine++, x: code });
    else if (sign === '+') rows.push({ t: 'a', n: newLine++, x: code });
    else rows.push({ t: 'c', o: oldLine++, n: newLine++, x: code });
  }
  return rows;
}

export function diffStats(rows) {
  return {
    add: rows.filter((r) => r.t === 'a').length,
    del: rows.filter((r) => r.t === 'd').length,
  };
}

function cell(row, side) {
  if (!row) return '<div class="c e"><i></i><code></code></div>';
  return `<div class="c ${row.t === 'c' ? '' : row.t}"><i>${row[side] ?? ''}</i><code>${esc(row.x)}</code></div>`;
}

function draw(node, split) {
  const rows = node.rows;
  node.classList.toggle('split', split);
  node.style.removeProperty('--w');

  if (!split) {
    node.innerHTML =
      '<div class="dw">' +
      rows
        .map((row) =>
          row.t === 'h'
            ? `<div class="r h"><span>${esc(row.x)}</span></div>`
            : `<div class="r ${row.t === 'c' ? '' : row.t}"><i>${row.o ?? ''}</i><i>${row.n ?? ''}</i><b>${{
                a: '+',
                d: '-',
                c: '',
              }[row.t]}</b><code>${esc(row.x)}</code></div>`
        )
        .join('') +
      '</div>';
    return;
  }

  let left = '';
  let right = '';
  let i = 0;
  while (i < rows.length) {
    const row = rows[i];
    if (row.t === 'h') {
      left += `<div class="r h"><span>${esc(row.x)}</span></div>`;
      right += '<div class="r h"><span>&nbsp;</span></div>';
      i += 1;
    } else if (row.t === 'c') {
      left += cell(row, 'o');
      right += cell(row, 'n');
      i += 1;
    } else {
      const dels = [];
      const adds = [];
      while (rows[i] && rows[i].t === 'd') dels.push(rows[i++]);
      while (rows[i] && rows[i].t === 'a') adds.push(rows[i++]);
      for (let k = 0; k < Math.max(dels.length, adds.length); k += 1) {
        left += cell(dels[k], 'o');
        right += cell(adds[k], 'n');
      }
    }
  }

  node.innerHTML =
    '<div class="sp2"><div class="pane"><div class="dw">' +
    left +
    '</div></div><div class="pane"><div class="dw">' +
    right +
    '</div></div></div>';

  /* equal scroll width on both halves, then mirror the scroll offset */
  const [a, b] = node.querySelectorAll('.pane');
  node.style.setProperty('--w', `${Math.max(a.firstChild.scrollWidth, b.firstChild.scrollWidth)}px`);
  [
    [a, b],
    [b, a],
  ].forEach(([source, target]) =>
    source.addEventListener('scroll', () => {
      if (target.scrollLeft !== source.scrollLeft) target.scrollLeft = source.scrollLeft;
    })
  );
}

export function DiffView({ patch }) {
  const node = document.createElement('div');
  node.className = 'diffbox';
  node.rows = parseDiff(patch);
  const stats = diffStats(node.rows);
  draw(node, false);
  return { node, add: stats.add, del: stats.del, draw: (split) => draw(node, split) };
}
