// تشخیص command از متن.
function parseCommand(text) {
  const raw = typeof text === 'string' ? text.trim() : '';
  if (!raw.startsWith('/')) return null;
  const [head, ...rest] = raw.split(/\s+/);
  const command = head.slice(1).split('@')[0].toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return command ? { command, args: rest.slice(0, 20), raw } : null;
}
module.exports = { parseCommand };
