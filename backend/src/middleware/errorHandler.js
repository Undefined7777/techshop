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
