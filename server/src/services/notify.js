const { Notification } = require('../models');

/**
 * Create one in-app notification per user. Never throws: a failed notification must not
 * roll back the business action that triggered it.
 */
async function notify(userIds, { title, message, type = 'system', link }) {
  const ids = [...new Set([].concat(userIds).filter(Boolean).map(String))];
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map((userId) => ({ userId, title, message, type, link })));
  } catch (err) {
    console.error('[notify] failed:', err.message);
  }
}

module.exports = { notify };
