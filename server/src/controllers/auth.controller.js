const User = require('../models/User');
const { toPoint } = require('../models/shared');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { signToken } = require('../middleware/auth');

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, organizationName, address, lat, lng } = req.body;

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = new User({
    name,
    email,
    role,
    phone,
    organizationName,
    address: address || {},
    location: toPoint(lat, lng),
  });
  await user.setPassword(password);
  await user.save();

  sendSuccess(res, { token: signToken(user), user }, 'Registration successful', 201);
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  // Same message for unknown email and wrong password (no account enumeration)
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (user.isBlocked) {
    throw ApiError.forbidden('Your account has been blocked. Contact the administrator.');
  }

  sendSuccess(res, { token: signToken(user), user }, 'Login successful');
});

exports.me = asyncHandler(async (req, res) => {
  sendSuccess(res, { user: req.user });
});

// JWTs are stateless: the client discards the token. Endpoint exists for a uniform API.
exports.logout = asyncHandler(async (_req, res) => {
  sendSuccess(res, null, 'Logged out');
});
