const AppError = require('../utils/AppError');

/**
 * Valide req[source] avec un schéma zod. Les données nettoyées (types convertis,
 * valeurs par défaut appliquées) sont exposées dans req.validated[source].
 */
const validate =
  (schema, source = 'body') =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(AppError.badRequest('Données invalides', result.error.flatten().fieldErrors));
    }
    req.validated = { ...(req.validated || {}), [source]: result.data };
    return next();
  };

module.exports = validate;
