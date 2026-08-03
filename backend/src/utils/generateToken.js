const jwt = require('jsonwebtoken');

/**
 * Sign a JWT for a given user id.
 */
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  });
};

/**
 * Sign a token and also set it as an httpOnly cookie on the response.
 * Returns the token so it can additionally be sent in the JSON body.
 */
const sendTokenCookie = (res, userId) => {
  const token = generateToken(userId);
  const days = Number(process.env.JWT_COOKIE_EXPIRES_DAYS || 30);

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: days * 24 * 60 * 60 * 1000,
  });

  return token;
};

module.exports = { generateToken, sendTokenCookie };
