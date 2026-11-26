import { h, rich } from './components/dom.js';
import { Turn } from './components/turn.js';
import { UserMessage } from './components/user-message.js';
import { Reasoning } from './components/reasoning.js';
import { ToolCard } from './components/tool-card.js';
import { TerminalBlock } from './components/terminal-block.js';
import { DiffView } from './components/diff-view.js';
import { Rail } from './components/rail.js';
import { Topbar } from './components/topbar.js';
import { SummaryFooter } from './components/summary-footer.js';
import { session } from './data/sample-session.js';

const app = document.getElementById('app');
const diffViews = [];
const files = new Map();
let split = false;
let query = '';

function eventKind(event) {
  if (event.type === 'reasoning') return 'think';
  if (event.type === 'tool') return 'tool';
  if (event.type === 'diff') return 'diff';
  if (event.type === 'terminal') return 'term';
  return null;
}

function renderEvent(event) {
  if (event.type === 'reasoning') {
    return Reasoning({ seconds: event.seconds, text: event.text, open: event.open });
  }
  if (event.type === 'say') {
    return h('p', { class: 'say' }, [rich(event.text)]);
  }
  if (event.type === 'tool') {
    return ToolCard({
      event: 'tool',
      glyph: event.glyph,
      name: event.name,
      target: event.target,
      status: event.status,
      seconds: event.seconds,
    });
  }
  if (event.type === 'terminal') {
    return ToolCard({
      event: 'term',
      glyph: '▶',
      name: 'bash',
      target: event.command,
      status: event.exit,
      tone: event.tone,
      seconds: event.seconds,
      action: { command: event.command, label: 'Salin' },
      children: [TerminalBlock({ lines: event.lines })],
    });
  }
  if (event.type === 'diff') {
    const view = DiffView({ patch: event.patch });
    view.node.id = `diff-${diffViews.length}`;
    diffViews.push(view);

    const known = files.get(event.file);
    if (known) {
      known.add += view.add;
      known.del += view.del;
    } else {
      files.set(event.file, { id: view.node.id, add: view.add, del: view.del });
    }

    return ToolCard({
      event: 'diff',
      glyph: '✎',
      name: 'edit',
      target: event.file,
      status: event.status,
      diffStat: { add: view.add, del: view.del },
      children: [view.node],
    });
  }
  return null;
}

const main = h('main', {});
const doc = h('div', { class: 'doc' });

const turnNodes = session.turns.map((turn) => {
  const node = Turn({
    id: turn.id,
    label: turn.label,
    children: [
      UserMessage({ time: turn.time, text: turn.request }),
      ...turn.events.map(renderEvent).filter(Boolean),
    ],
  });
  doc.append(node);
  return node;
});

if (session.footer && turnNodes.length) {
  turnNodes[turnNodes.length - 1].append(SummaryFooter({ text: session.footer }));
}

const topbar = Topbar({
  onSearch: (value) => {
    query = value.trim().toLowerCase();
    let hits = 0;
    turnNodes.forEach((node) => {
      const match = !query || node.textContent.toLowerCase().includes(query);
      node.classList.toggle('dim', !match);
      if (query && match) hits += 1;
    });
    topbar.count.textContent = query ? `${hits} turn cocok` : '';
  },
  onMode: () => {
    split = !split;
    topbar.mode.setAttribute('aria-pressed', String(split));
    topbar.mode.textContent = split ? 'Unified diff' : 'Split diff';
    diffViews.forEach((view) => view.draw(split));
  },
  onTheme: () => {
    const root = document.documentElement;
    const current = root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    root.dataset.theme = current === 'dark' ? 'light' : 'dark';
  },
  onMenu: () => setRailOpen(!rail.classList.contains('open')),
});

main.append(topbar.node, doc);

const rail = Rail({
  title: session.title,
  meta: session.meta,
  turns: session.turns.map((turn) => ({
    id: turn.id,
    label: turn.label,
    events: turn.events.map(eventKind).filter(Boolean),
  })),
  files: [...files.entries()].map(([path, stat]) => ({ path, ...stat })),
  shortcuts: session.shortcuts,
  onNavigate: (id) => {
    document.getElementById(id).scrollIntoView();
    setRailOpen(false);
  },
  onFilter: (key, visible) => document.body.classList.toggle(`hide-${key}`, !visible),
});

app.append(rail, main);

/* On phones the rail is a drawer: close it on scrim click or Escape, and keep
   it out of the tab order while closed. The breakpoint comes from the token. */
const mobileQuery = matchMedia(
  `(max-width: ${getComputedStyle(document.documentElement).getPropertyValue('--bp-mobile').trim()})`
);

function syncRailState() {
  rail.inert = mobileQuery.matches && !rail.classList.contains('open');
}

function setRailOpen(open) {
  rail.classList.toggle('open', open);
  syncRailState();
}

mobileQuery.addEventListener('change', syncRailState);
syncRailState();

rail.querySelector('.files').addEventListener('click', () => setRailOpen(false));

document.addEventListener('click', (event) => {
  if (!rail.classList.contains('open')) return;
  if (event.target.closest('.rail') || event.target.closest('.menu-btn')) return;
  setRailOpen(false);
});

/* mark the turn currently being read */
const spy = new IntersectionObserver(
  (entries) =>
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      rail.querySelectorAll('.ol button').forEach((button) =>
        button.setAttribute('aria-current', String(button.dataset.go === entry.target.id))
      );
    }),
  { rootMargin: '-20% 0px -70% 0px' }
);
turnNodes.forEach((node) => spy.observe(node));

document.addEventListener('click', (event) => {
  const button = event.target.closest('.copy');
  if (!button) return;
  try {
    navigator.clipboard.writeText(button.dataset.cmd).then(() => {
      button.textContent = 'Disalin';
      setTimeout(() => {
        button.textContent = 'Salin';
      }, 1200);
    });
  } catch (_) {
    /* clipboard unavailable: leave the label untouched */
  }
});

document.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.closest?.('input')) {
    if (event.key === 'Escape') event.target.blur();
    return;
  }
  if (event.key === 'Escape') {
    setRailOpen(false);
    return;
  }
  const current = Math.max(
    0,
    turnNodes.findIndex((node) => node.getBoundingClientRect().bottom > 120)
  );
  if (event.key === 'j') turnNodes[Math.min(current + 1, turnNodes.length - 1)].scrollIntoView();
  else if (event.key === 'k') turnNodes[Math.max(current - 1, 0)].scrollIntoView();
  else if (event.key === 'r') {
    const details = [...rail.ownerDocument.querySelectorAll('details.think')];
    const open = details.some((detail) => !detail.open);
    details.forEach((detail) => {
      detail.open = open;
    });
  } else if (event.key === 'd') topbar.mode.click();
  else if (event.key === 't') topbar.theme.click();
  else if (event.key === '/') {
    event.preventDefault();
    topbar.search.focus();
  }
});
