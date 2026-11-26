// lib/client/src/index.js — client UI for @weda90/dsh-session-export (T04).

const React = require('react');
const { useState, useEffect, useRef } = React;

const inject = ['slots'];

const FORMATS = [
  { key: 'html', label: 'HTML' },
  { key: 'md', label: 'Markdown' },
  { key: 'json', label: 'JSON' },
];

// SVG helper — flat outline, stroke currentColor (follows --ink), zero runtime dependency.
function svg(children, size = 16) {
  return React.createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 2,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      'aria-hidden': true,
      style: { display: 'block', flexShrink: 0 },
    },
    ...children,
  );
}

// Tray + panah turun (export / simpan file)
function IconExport() {
  return svg([
    React.createElement('path', { key: 'a', d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }),
    React.createElement('polyline', { key: 'b', points: '7 10 12 15 17 10' }),
    React.createElement('line', { key: 'c', x1: 12, y1: 15, x2: 12, y2: 3 }),
  ]);
}

// Spinner busy (busur berputar via animateTransform, no CSS keyframes needed)
function IconSpinner() {
  return svg([
    React.createElement('path', { key: 'a', d: 'M21 12a9 9 0 1 1-6.2-8.56', opacity: 0.9 },
      React.createElement('animateTransform', {
        attributeName: 'transform',
        type: 'rotate',
        from: '0 12 12',
        to: '360 12 12',
        dur: '0.8s',
        repeatCount: 'indefinite',
      }),
    ),
  ]);
}

// Per-format icons (14px)
function IconHtml() { return svg([ React.createElement('polyline', { key: 'a', points: '16 18 22 12 16 6' }), React.createElement('polyline', { key: 'b', points: '8 6 2 12 8 18' }) ], 14); }
function IconMd() { return svg([ React.createElement('rect', { key: 'a', x: 3, y: 5, width: 18, height: 14, rx: 2 }), React.createElement('path', { key: 'b', d: 'M7 15V9l3 3 3-3v6M17 9v6m0 0-2-2m2 2 2-2' }) ], 14); }
function IconJson() { return svg([ React.createElement('path', { key: 'a', d: 'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1' }), React.createElement('path', { key: 'b', d: 'M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1' }) ], 14); }

const FORMAT_ICONS = { html: IconHtml, md: IconMd, json: IconJson };

function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function apply(ctx) {
  const ExportButton = function ExportButton() {
    const [open, setOpen] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const ref = React.useRef(null);

    useEffect(() => {
      function onDocumentPointerDown(e) {
        if (!open || !ref.current) return;
        if (!ref.current.contains(e.target)) {
          setOpen(false);
        }
      }
      document.addEventListener('mousedown', onDocumentPointerDown);
      return () => document.removeEventListener('mousedown', onDocumentPointerDown);
    }, [open]);

    function getSessionId() {
      // 1. Try URL pathname: /session/<id>
      const parts = window.location.pathname.split('/');
      const i = parts.indexOf('session');
      if (i >= 0 && i + 1 < parts.length) return parts[i + 1];
      // 2. Fall back to localStorage: dsh.sessions.current
      try {
        const cur = localStorage.getItem('dsh.sessions.current');
        if (cur) {
          const parsed = JSON.parse(cur);
          if (parsed && parsed.sessionId) return parsed.sessionId;
        }
      } catch (e) {
        // ignore parse errors
      }
      return null;
    }

    async function doExport(format) {
      setOpen(false);
      setBusy(true);
      try {
        const res = await fetch('/api/session-export', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId: getSessionId(), format }),
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error);
        // Web fallback: if no filePath returned (or host says download), blob-download
        if (!data.filePath) {
          const mime = format === 'json' ? 'application/json' : format === 'md' ? 'text/markdown' : 'text/html';
          downloadBlob(data.filename, data.content, mime);
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[dsh-session-export] export failed', e);
      } finally {
        setBusy(false);
      }
    }

    return React.createElement(
      'div',
      { ref: ref, style: { position: 'relative', display: 'inline-block', verticalAlign: 'middle' } },
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => setOpen((v) => !v),
          disabled: busy,
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            width: 32,
            height: 32,
            padding: 0,
            border: '1px solid var(--line, #c9d2dd)',
            borderRadius: 8,
            background: 'var(--panel, #e8ecf1)',
            color: 'var(--ink, #111827)',
            cursor: busy ? 'not-allowed' : 'pointer',
            opacity: busy ? 0.7 : 1,
            transition: 'background .15s, border-color .15s',
            outline: 'none',
            userSelect: 'none',
          },
          title: busy ? 'Exporting…' : 'Export session',
          'aria-label': 'Export session',
          'aria-haspopup': 'menu',
          'aria-expanded': open,
        },
        busy ? React.createElement(IconSpinner) : React.createElement(IconExport),
      ),
      open
        ? React.createElement(
            'div',
            {
              style: {
                position: 'absolute',
                bottom: '100%',
                right: 0,
                top: 'auto',
                marginBottom: 6,
                background: 'var(--panel, #e8ecf1)',
                border: '1px solid var(--line, #c9d2dd)',
                borderRadius: 8,
                boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                padding: '4px 0',
                minWidth: 130,
                zIndex: 50,
                fontFamily: 'system-ui, -apple-system, sans-serif',
                color: 'var(--ink, #111827)',
              },
              onMouseDown: (e) => e.stopPropagation(),
            },
            FORMATS.map((f) => {
              const Icon = FORMAT_ICONS[f.key];
              return React.createElement(
                'button',
                {
                  key: f.key,
                  type: 'button',
                  onClick: () => doExport(f.key),
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    width: '100%',
                    padding: '8px 14px',
                    fontSize: '13px',
                    color: 'var(--ink, #111827)',
                    textAlign: 'left',
                    background: 'transparent',
                    border: 'none',
                    cursor: busy ? 'not-allowed' : 'pointer',
                    outline: 'none',
                  },
                  onMouseEnter: (e) => { e.currentTarget.style.background = 'var(--hover, #f2f5f9)'; },
                  onMouseLeave: (e) => { e.currentTarget.style.background = 'transparent'; },
                },
                Icon ? React.createElement(Icon) : null,
                f.label,
              );
            }),
          )
        : null,
    );
  };

  ctx.slots.inject('conversation.input.right', function () {
    return ctx.slots.register(
      {
        name: 'conversation.input.right',
        id: 'dsh-session-export',
        order: 50,
      },
      ExportButton,
    );
  });
}

// exports wired by the bundle wrapper (bundle-client.mjs)
