import { h } from './dom.js';

/* A turn is just a labeled vertical slice of the transcript: request bubble,
   then the events in the order they happened. */
export function Turn({ id, label, children = [], dim = false }) {
  const article = h('article', {
    class: dim ? 'turn dim' : 'turn',
    id,
    'data-label': label,
  });
  article.append(...children);
  return article;
}
