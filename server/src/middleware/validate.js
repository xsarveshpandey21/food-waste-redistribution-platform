const ApiError = require('../utils/ApiError');

// Validates req.body / req.query / req.params against Zod schemas and replaces them
// with the parsed (coerced, stripped) values.
function validate(schemas) {
  return (req, _res, next) => {
    const details = [];
    for (const key of ['params', 'query', 'body']) {
      if (!schemas[key]) continue;
      const result = schemas[key].safeParse(req[key] ?? {});
      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({ field: [key, ...issue.path].join('.'), message: issue.message });
        }
      } else {
        req[key] = result.data;
      }
    }
    if (details.length) return next(ApiError.unprocessable('Validation failed', details));
    next();
  };
}

module.exports = validate;
