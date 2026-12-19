const express = require('express');
const auth = require('./auth');
const groups = require('./groups');

const app = express();
app.use(express.json());

app.use(auth.router);                 // POST /login (public)
app.use(auth.requireAuth, groups);    // everything below needs a valid token

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// Central error handler: every error ends up here as { error: "message" }
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body' });
  if (err.status) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});

module.exports = app;
