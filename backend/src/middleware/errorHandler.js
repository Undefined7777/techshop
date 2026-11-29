const mongoose = require('mongoose');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const notFound = (req, _res, next) => next(AppError.notFound(`Route introuvable : ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let error = err;

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, [v.message]]));
    error = AppError.badRequest('Données invalides', details);
  } else if (err instanceof mongoose.Error.CastError) {
    error = AppError.badRequest(`Valeur invalide pour ${err.path}`);
  } else if (err && err.code === 11000) {
    error = AppError.conflict('Cette ressource existe déjà', err.keyValue);
  } else if (err && err.type === 'entity.parse.failed') {
    error = AppError.badRequest('JSON mal formé');
  } else if (err && typeof err.type === 'string' && err.type.startsWith('Stripe')) {
    // Refus ou panne du prestataire de paiement : message lisible plutôt qu'un 500 opaque.
    if (!env.isTest) console.error('[stripe]', err.type, err.code || '', err.message);
    error = new AppError(
      502,
      env.isProduction
        ? 'Le service de paiement a refusé la demande. Réessayez plus tard.'
        : `Erreur Stripe : ${err.message}`,
    );
  }

  const statusCode = error instanceof AppError ? error.statusCode : 500;
  if (statusCode >= 500 && !env.isTest) {
    console.error('[error]', err);
  }

  res.status(statusCode).json({
    error: {
      message: statusCode >= 500 && env.isProduction ? 'Erreur interne du serveur' : error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  });
};

module.exports = { notFound, errorHandler };
