const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const express = require('express');
const mongoose = require('mongoose');

const USERS = [
  { _id: '1', name: 'alice', role: 'user', password: 'demo-user-1' },
  { _id: '2', name: 'admin', role: 'admin', password: 'demo-user-2' },
];

const recordedFilters = [];

function matchesWhereExpr(doc, expr) {
  // Emulate a Mongo $where string cleanly without dynamic code evaluation:
  // plain equality ("this.name == 'alice'") checks equality; boolean injection ("|| '1'=='1'") matches all docs.
  const trimmed = String(expr).trim();
  const simpleEq = /^this\.([A-Za-z_]\w*)\s*===?\s*'([^']*)'$/.exec(trimmed);
  if (simpleEq) {
    return String(doc[simpleEq[1]]) === simpleEq[2];
  }
  if (/\|\|\s*'?1'?\s*===?\s*'?1'?/.test(trimmed) || /'\s*\|\|\s*'/.test(trimmed)) {
    return true;
  }
  return false;
}

function matchesFieldCondition(actual, condition) {
  if (condition && typeof condition === 'object' && !Array.isArray(condition)) {
    if ('$ne' in condition) return actual !== condition.$ne;
    if ('$gt' in condition) return actual > condition.$gt;
    if ('$lt' in condition) return actual < condition.$lt;
    if ('$in' in condition && Array.isArray(condition.$in)) return condition.$in.includes(actual);
    return false;
  }
  return actual === condition;
}

function matchesFilter(doc, filter) {
  if (!filter || typeof filter !== 'object') return false;
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$where') {
      if (!matchesWhereExpr(doc, val)) return false;
      continue;
    }
    if (!matchesFieldCondition(doc[key], val)) return false;
  }
  return true;
}

function hasDangerousMongoOperator(filter) {
  if (!filter || typeof filter !== 'object') return false;
  for (const [key, val] of Object.entries(filter)) {
    if (key.startsWith('$')) return true;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) return true;
  }
  return false;
}

const mockDb = {
  collection(name) {
    assert.equal(name, 'users');
    return {
      find(filter) {
        recordedFilters.push(structuredClone(filter));
        const matched = USERS.filter((doc) => matchesFilter(doc, filter)).map(({ password: _p, ...pub }) => pub);
        return {
          async toArray() {
            return matched;
          },
        };
      },
    };
  },
};

let server;
let baseUrl;

const EXPECTED_TO_FAIL = process.env.STRICT_SECURITY_TESTS
  ? false
  : 'Expected to fail on unpatched baseline; passes once SPECTRA remediates NoSQL injection';

test.before(async () => {
  Object.defineProperty(mongoose.connection, 'db', {
    value: mockDb,
    configurable: true,
    writable: true,
  });

  const origListen = express.application.listen;
  express.application.listen = function (_port, ...rest) {
    const httpServer = http.createServer(this);
    server = httpServer;
    const cb = typeof rest[rest.length - 1] === 'function' ? rest.pop() : undefined;
    return httpServer.listen(0, '127.0.0.1', cb);
  };

  try {
    require('../server');
  } finally {
    express.application.listen = origListen;
  }

  assert.ok(server, 'server should be created when loading server.js');
  if (!server.listening) {
    await once(server, 'listening');
  }
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (server && server.listening) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('GET /api/health returns ok: true', async () => {
  const res = await fetch(`${baseUrl}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body, { ok: true });
});

test('GET /api/users returns matching user for benign query', async () => {
  recordedFilters.length = 0;
  const res = await fetch(`${baseUrl}/api/users?name=alice`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.length, 1);
  assert.equal(body[0].name, 'alice');
});

test('GET /api/user-by-name returns matching user for benign query', async () => {
  recordedFilters.length = 0;
  const res = await fetch(`${baseUrl}/api/user-by-name?name=alice`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.users.length, 1);
  assert.equal(body.users[0].name, 'alice');
});

test(
  'GET /api/users neutralises or rejects operator-injection (?password[$ne]=x)',
  { todo: EXPECTED_TO_FAIL },
  async () => {
    recordedFilters.length = 0;
    const res = await fetch(`${baseUrl}/api/users?password[$ne]=x`);
    if (res.status === 400) return;
    assert.equal(res.status, 200);
    const filter = recordedFilters.at(-1);
    assert.equal(
      hasDangerousMongoOperator(filter),
      false,
      `Expected operator injection to be stripped or rejected, got filter: ${JSON.stringify(filter)}`
    );
  }
);

test(
  'GET /api/user-by-name neutralises or rejects $where JavaScript injection',
  { todo: EXPECTED_TO_FAIL },
  async () => {
    recordedFilters.length = 0;
    const payload = encodeURIComponent("' || '1'=='1");
    const res = await fetch(`${baseUrl}/api/user-by-name?name=${payload}`);
    if (res.status === 400) return;
    assert.equal(res.status, 200);
    const body = await res.json();
    const filter = recordedFilters.at(-1);
    assert.equal('$where' in (filter ?? {}), false, 'Expected $where operator to be eliminated');
    assert.equal(body.users.length, 0, 'Injected name query must not return admin/all users');
  }
);
