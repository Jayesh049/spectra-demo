const express = require('express');
const mongoose = require('mongoose');

function sanitizeMongoFilter(input) {
  if (!input || typeof input !== 'object') return {};
  const safe = {};
  for (const [key, value] of Object.entries(input)) {
    if (key.startsWith('$')) continue;
    const plain = (v) => v === null || typeof v !== 'object';
    if (Array.isArray(value) ? !value.every(plain) : !plain(value)) continue;
    safe[key] = value;
  }
  return safe;
}

const app = express();
app.use(express.json());

// INTENTIONALLY VULNERABLE — NoSQL injection via raw req.query
app.get('/api/users', async (req, res) => {
  const users = await mongoose.connection.db.collection('users').find(sanitizeMongoFilter(req.query)).toArray();
  res.json(users);
});

// INTENTIONALLY VULNERABLE — string concat into filter
app.get('/api/user-by-name', async (req, res) => {
  const q = { name: '' + req.query.name };
  const users = await mongoose.connection.db.collection('users').find({
    name: String(req.query.name),
  }).toArray();
  res.json({ q, users });
});

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.listen(5050);
