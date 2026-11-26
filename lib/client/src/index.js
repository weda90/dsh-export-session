// lib/client/src/index.js — client UI for @weda90/dsh-session-export (T01).
//
// Registers a dummy "Export" button into the conversation input right slot so
// a visibly clickable button appears beside the model selector in the chat
// input bar. Real export flow is wired in T02–T04; this click is a no-op
// placeholder.

const React = require('react');

const inject = ['slots'];

function apply(ctx) {
  const ExportButton = function ExportButton() {
    return React.createElement(
      'button',
      {
        type: 'button',
        onClick: function () {
          console.log('[dsh-session-export] dummy Export button clicked');
        },
      },
      'Export',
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
