// tests/fixtures/sample-session.js — Sample DSH session for normalization tests
//
// Based on the research spike data from docs/research/dsh-api-spike.md
// Represents a session with user input, assistant responses with reasoning,
// tool calls, and tool results.

export const sampleSession = {
  id: 'session-1188c1ae-d4ce-42aa-8b3a-123456789012',
  cwd: '/home/user/project',
  createdAt: 1795568000000,
};

export const sampleTitle = 'Test Session: Export Feature';

export const sampleEvents = [
  // request/header - contains model info
  {
    seq: 1,
    time: 1795568000000,
    type: 'request/header',
    data: {
      header: {
        config: {
          provider: 'freellmapi',
          model: 'auto',
          maxTokens: 16384,
        },
      },
    },
  },

  // Injected system messages (should be filtered out)
  {
    seq: 2,
    time: 1795568010000,
    type: 'user/message',
    data: {
      source: { kind: 'agent-instructions' },
      message: { content: 'You are a helpful assistant...' },
    },
  },
  {
    seq: 3,
    time: 1795568015000,
    type: 'user/message',
    data: {
      source: { kind: 'runtime-context' },
      message: { content: 'Current directory: /home/user/project' },
    },
  },
  {
    seq: 4,
    time: 1795568020000,
    type: 'user/message',
    data: {
      source: { kind: 'skill-catalog' },
      message: { content: 'Available skills: ...' },
    },
  },

  // Real user message (should be kept)
  {
    seq: 5,
    time: 1795568030000,
    type: 'user/message',
    data: {
      source: { kind: 'user' },
      message: {
        content: [
          { type: 'text', text: 'Hello, can you help me create a simple Node.js HTTP server?' },
        ],
      },
    },
  },

  // Assistant response with reasoning and tool call
  {
    seq: 6,
    time: 1795568040000,
    type: 'assistant/message',
    data: {
      turn: 1,
      step: 1,
      message: {
        role: 'assistant',
        content: [
          {
            type: 'reasoning',
            text: 'The user wants a simple Node.js HTTP server. I should provide a basic example using the built-in http module.',
          },
          {
            type: 'text',
            text: 'Sure! Here\'s a simple Node.js HTTP server:',
          },
          {
            type: 'tool-call',
            name: 'write_file',
            input: {
              path: 'server.js',
              content: "const http = require('http');\n\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});\n\nserver.listen(3000, () => {\n  console.log('Server running at http://localhost:3000/');\n});\n",
            },
          },
        ],
      },
    },
  },

  // Tool result for the write_file call
  {
    seq: 7,
    time: 1795568050000,
    type: 'tool/result',
    data: {
      call: {
        name: 'write_file',
        input: {
          path: 'server.js',
          content: "const http = require('http');\n\nconst server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});\n\nserver.listen(3000, () => {\n  console.log('Server running at http://localhost:3000/');\n});\n",
        },
      },
      result: {
        content: 'File written successfully to server.js',
        isError: false,
      },
    },
  },

  // Another user message
  {
    seq: 8,
    time: 1795568060000,
    type: 'user/message',
    data: {
      source: { kind: 'user' },
      message: {
        content: [
          { type: 'text', text: 'Great! Now can you add a route for /health that returns JSON?' },
        ],
      },
    },
  },

  // Assistant response with tool call to edit the file
  {
    seq: 9,
    time: 1795568070000,
    type: 'assistant/message',
    data: {
      turn: 2,
      step: 1,
      message: {
        role: 'assistant',
        content: [
          {
            type: 'reasoning',
            text: 'The user wants to add a /health route. I need to modify the server.js file to handle this route.',
          },
          {
            type: 'text',
            text: 'I\'ll add a /health route that returns JSON.',
          },
          {
            type: 'tool-call',
            name: 'edit_file',
            input: {
              path: 'server.js',
              oldText: "const server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});",
              newText: "const server = http.createServer((req, res) => {\n  if (req.url === '/health') {\n    res.writeHead(200, { 'Content-Type': 'application/json' });\n    res.end(JSON.stringify({ status: 'ok' }));\n    return;\n  }\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});",
            },
          },
        ],
      },
    },
  },

  // Tool result for edit_file - with error
  {
    seq: 10,
    time: 1795568080000,
    type: 'tool/result',
    data: {
      call: {
        name: 'edit_file',
        input: {
          path: 'server.js',
          oldText: "const server = http.createServer((req, res) => {\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});",
          newText: "const server = http.createServer((req, res) => {\n  if (req.url === '/health') {\n    res.writeHead(200, { 'Content-Type': 'application/json' });\n    res.end(JSON.stringify({ status: 'ok' }));\n    return;\n  }\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});",
        },
      },
      result: {
        content: 'Error: oldText not found in file',
        isError: true,
      },
    },
  },

  // Another assistant message without tool calls (just text)
  {
    seq: 11,
    time: 1795568090000,
    type: 'assistant/message',
    data: {
      turn: 3,
      step: 1,
      message: {
        role: 'assistant',
        content: [
          {
            type: 'reasoning',
            text: 'The edit failed because the oldText didn\'t match exactly. Let me read the file first to get the exact content.',
          },
          {
            type: 'text',
            text: 'The edit failed because the content didn\'t match exactly. Let me read the file first.',
          },
        ],
      },
    },
  },

  // Injected message (should be filtered out)
  {
    seq: 12,
    time: 1795568100000,
    type: 'user/message',
    data: {
      source: { kind: 'model-selection' },
      message: { content: 'Model changed to auto' },
    },
  },

  // User message with just string content (not array)
  {
    seq: 13,
    time: 1795568110000,
    type: 'user/message',
    data: {
      source: { kind: 'user' },
      message: {
        content: 'Can you just show me the final code?',
      },
    },
  },

  // Final assistant response
  {
    seq: 14,
    time: 1795568120000,
    type: 'assistant/message',
    data: {
      turn: 4,
      step: 1,
      message: {
        role: 'assistant',
        content: [
          {
            type: 'text',
            text: 'Here\'s the complete server.js with the /health route:',
          },
          {
            type: 'tool-call',
            name: 'read_file',
            input: { path: 'server.js' },
          },
        ],
      },
    },
  },

  // Tool result for read_file
  {
    seq: 15,
    time: 1795568130000,
    type: 'tool/result',
    data: {
      call: {
        name: 'read_file',
        input: { path: 'server.js' },
      },
      result: {
        content: "const http = require('http');\n\nconst server = http.createServer((req, res) => {\n  if (req.url === '/health') {\n    res.writeHead(200, { 'Content-Type': 'application/json' });\n    res.end(JSON.stringify({ status: 'ok' }));\n    return;\n  }\n  res.writeHead(200, { 'Content-Type': 'text/plain' });\n  res.end('Hello World\\n');\n});\n\nserver.listen(3000, () => {\n  console.log('Server running at http://localhost:3000/');\n});\n",
        isError: false,
      },
    },
  },

  // Assistant verifies the server by running it (terminal example)
  {
    seq: 16,
    time: 1795568140000,
    type: 'assistant/message',
    data: {
      turn: 5,
      step: 1,
      message: {
        role: 'assistant',
        content: [
          {
            type: 'text',
            text: "Let me run the server to verify it works.",
          },
          {
            type: 'tool-call',
            name: 'bash',
            input: { command: 'node server.js' },
          },
        ],
      },
    },
  },

  // Tool result for bash
  {
    seq: 17,
    time: 1795568150000,
    type: 'tool/result',
    data: {
      call: {
        name: 'bash',
        input: { command: 'node server.js' },
      },
      result: {
        content: "Server running at http://localhost:3000/\n",
        isError: false,
      },
    },
  },
];

export const sampleModelInfo = {
  provider: 'freellmapi',
  model: 'auto',
  maxTokens: 16384,
};

export const expectedNormalized = {
  schema: 'dsh-session-export/1',
  session: {
    id: 'session-1188c1ae-d4ce-42aa-8b3a-123456789012',
    title: 'Test Session: Export Feature',
    model: 'freellmapi/auto',
    workspace: '/home/user/project',
  },
  // messages array will be validated in the test
};