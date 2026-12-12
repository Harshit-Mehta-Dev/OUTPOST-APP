const Joi = require('joi');

// Profile images may be stored as compact data URLs. Keep the accepted image
// formats narrow (no SVG) and cap the payload to protect API/database memory.
const profilePicture = Joi.string().max(1_400_000).allow('').custom((value, helpers) => {
  if (!value) return value;
  if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && value.length <= 1024) return value;
  } catch (_) {
    // Return a schema validation error below for malformed URLs.
  }
  return helpers.error('string.uri');
});

const syncUser = {
  body: Joi.object().keys({
    email: Joi.string().email().max(255).required(),
    username: Joi.string().min(3).max(50).pattern(/^[a-zA-Z0-9_\-\s]+$/).required()
  }).unknown(true)
};

const registerUser = {
  body: Joi.object().keys({
    email: Joi.string().email().max(255).required(),
    username: Joi.string().min(3).max(50).pattern(/^[a-zA-Z0-9_\-\s]+$/).required(),
    password: Joi.string().min(8).max(128).required()
  }).unknown(true)
};

const loginUser = {
  body: Joi.object().keys({
    email: Joi.string().email().max(255).required(),
    password: Joi.string().max(128).required()
  }).unknown(true)
};

const updateProfile = {
  body: Joi.object().keys({
    email: Joi.string().email().max(255).required(),
    username: Joi.string().min(3).max(50).pattern(/^[a-zA-Z0-9_\-\s]+$/),
    profilePictureUrl: profilePicture,
    currentPassword: Joi.string().max(128),
    newPassword: Joi.string().min(8).max(128)
  }).with('newPassword', 'currentPassword').unknown(true)
};

module.exports = {
  syncUser,
  registerUser,
  loginUser,
  updateProfile
};
