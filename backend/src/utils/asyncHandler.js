/** Transmet les rejets de promesse au middleware d'erreurs Express 4. */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
