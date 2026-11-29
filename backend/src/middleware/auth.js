const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

const extractToken = (req) => {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
};

/**
 * Renseigne req.user si un JWT valide est présent. Un jeton absent est
 * accepté (visiteur), un jeton invalide est rejeté pour éviter les
 * comportements silencieusement différents côté client.
 */
const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw AppError.unauthorized('Session expirée ou invalide');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw AppError.unauthorized('Utilisateur introuvable');
  req.user = user;
  return next();
});

const requireAuth = [
  optionalAuth,
  (req, _res, next) => (req.user ? next() : next(AppError.unauthorized())),
];

const requireAdmin = [
  ...requireAuth,
  (req, _res, next) => (req.user.role === 'admin' ? next() : next(AppError.forbidden())),
];

module.exports = { signToken, optionalAuth, requireAuth, requireAdmin };
