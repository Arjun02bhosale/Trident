const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  // Same message for unknown email and wrong password, so accounts can't be enumerated.
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Incorrect email or password');
  }

  await user.populate('organisations', 'name slug order');
  res.json({ token: signToken(user), user });
});

const me = asyncHandler(async (req, res) => {
  await req.user.populate('organisations', 'name slug order');
  res.json({ user: req.user });
});

module.exports = { login, me };
