/* Small DOM helpers. No framework, no build step — same constraint as the
   shipped export, which must stay a single static HTML file. */

export function h(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'on') {
      for (const [event, fn] of Object.entries(value)) node.addEventListener(event, fn);
    } else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of [].concat(children)) {
    if (child != null) node.append(child);
  }
  return node;
}

export function text(value) {
  return document.createTextNode(String(value));
}

/* Escape first, then turn `backticks` into inline code. Never injects HTML. */
export function rich(value) {
  const frag = document.createDocumentFragment();
  for (const part of String(value).split(/(`[^`]+`)/)) {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      frag.append(h('code', { text: part.slice(1, -1) }));
    } else if (part) {
      frag.append(part);
    }
  }
  return frag;
}

export function esc(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
