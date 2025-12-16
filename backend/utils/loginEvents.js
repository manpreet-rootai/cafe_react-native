const clients = [];
const recent = [];
const MAX_RECENT = 100;

function addLoginEvent(event) {
  // Filter out unwanted roles or sources
  try {
    const role = (event.role || '').toString().toLowerCase();
    const email = (event.email || '').toString().toLowerCase();
    // Do not display admin, member, trainer, or any 'cassia' related accounts
    const blockedRoles = new Set(['admin', 'member', 'trainer']);
    if (blockedRoles.has(role)) {
      return;
    }
    if (email.includes('cassia')) {
      return;
    }
  } catch (_) {
    // If filtering fails, continue safely
  }
  const payload = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  recent.unshift(payload);
  if (recent.length > MAX_RECENT) recent.pop();
  const data = `data: ${JSON.stringify({ type: 'login', payload })}\n\n`;
  clients.forEach((res) => {
    try {
      res.write(data);
    } catch (e) {
      // ignore write errors
    }
  });
}

function getRecentLogins(limit = 50) {
  return recent.slice(0, limit);
}

function subscribe(req, res) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders && res.flushHeaders();

  // Send initial ping
  res.write('event: ping\n');
  res.write(`data: ${JSON.stringify({ ts: Date.now() })}\n\n`);

  clients.push(res);

  req.on('close', () => {
    const idx = clients.indexOf(res);
    if (idx !== -1) clients.splice(idx, 1);
    try { res.end(); } catch (e) {}
  });
}

module.exports = {
  addLoginEvent,
  getRecentLogins,
  subscribe,
};


