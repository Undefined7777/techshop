const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');
const { CART_TOKEN_HEADER, mergeGuestCartIntoUser } = require('../services/cartService');

async function authResponse(req, res, user, status) {
  // Le panier constitué en tant qu'invité suit l'utilisateur après connexion.
  await mergeGuestCartIntoUser(req.get(CART_TOKEN_HEADER), user);
  res.status(status).json({ token: signToken(user), user });
}

async function register(req, res) {
  const { name, email, password } = req.validated.body;
  if (await User.exists({ email: email.toLowerCase() })) {
    throw AppError.conflict('Un compte existe déjà avec cet e-mail');
  }
  const user = await User.create({ name, email, password });
  await authResponse(req, res, user, 201);
}

async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw AppError.unauthorized('E-mail ou mot de passe incorrect');
  }
  await authResponse(req, res, user, 200);
}

async function me(req, res) {
  res.json({ user: req.user });
}

module.exports = { register, login, me };
