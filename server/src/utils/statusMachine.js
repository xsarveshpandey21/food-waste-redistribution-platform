const ApiError = require('./ApiError');

// Allowed transitions: from -> [to...]. Anything else is rejected with HTTP 409.
const TRANSITIONS = {
  donation: {
    draft: ['available', 'cancelled'],
    available: ['reserved', 'cancelled', 'expired'],
    reserved: ['collected', 'available', 'cancelled'],
    collected: ['completed'],
    completed: [],
    cancelled: [],
    expired: [],
  },
  request: {
    pending: ['accepted', 'rejected', 'cancelled'],
    accepted: ['in_progress', 'cancelled'],
    // -> accepted: the volunteer cancelled before pickup, so the task returns to the pool
    in_progress: ['completed', 'cancelled', 'accepted'],
    rejected: [],
    completed: [],
    cancelled: [],
  },
  delivery: {
    assigned: ['picked_up', 'cancelled'],
    picked_up: ['delivered'],
    delivered: [],
    cancelled: [],
  },
};

const STATUSES = Object.fromEntries(
  Object.entries(TRANSITIONS).map(([k, v]) => [k, Object.keys(v)]),
);

function canTransition(entity, from, to) {
  const map = TRANSITIONS[entity];
  if (!map) throw new Error(`Unknown entity ${entity}`);
  return Array.isArray(map[from]) && map[from].includes(to);
}

function assertTransition(entity, from, to) {
  if (!canTransition(entity, from, to)) {
    throw ApiError.conflict(`Illegal ${entity} status transition: ${from} -> ${to}`);
  }
}

module.exports = { TRANSITIONS, STATUSES, canTransition, assertTransition };
