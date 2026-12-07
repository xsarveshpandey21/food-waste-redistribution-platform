function sendSuccess(res, data = null, message = 'OK', status = 200) {
  return res.status(status).json({ success: true, data, message });
}

// Parse page/limit from a query object with sane bounds
function getPagination(query, defaultLimit = 10, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

// List contract shared with the client: { items, page, limit, total, pages }
function paginated(items, total, { page, limit }) {
  return { items, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

module.exports = { sendSuccess, getPagination, paginated };
