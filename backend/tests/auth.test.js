const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

function invokeProtect(req) {
  return new Promise((resolve) => {
    protect(req, {}, (err) => resolve(err || null));
  });
}

describe('Auth middleware JWT algorithm pinning', () => {
  const secret = 'phase1-test-jwt-secret-value';

  it('accepts a valid HS256 token', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindById = User.findById;
    process.env.JWT_SECRET = secret;
    User.findById = async (id) => ({ _id: id, role: 'student' });

    try {
      const token = jwt.sign({ id: '507f1f77bcf86cd799439011' }, secret, {
        algorithm: 'HS256',
        expiresIn: '1h',
      });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const err = await invokeProtect(req);

      assert.equal(err, null);
      assert.equal(req.user._id, '507f1f77bcf86cd799439011');
      assert.equal(req.user.role, 'student');
    } finally {
      process.env.JWT_SECRET = originalSecret;
      User.findById = originalFindById;
    }
  });

  it('rejects a token signed with a disallowed algorithm (HS384)', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindById = User.findById;
    process.env.JWT_SECRET = secret;
    User.findById = async () => {
      throw new Error('User.findById should not be called for rejected algorithm');
    };

    try {
      const token = jwt.sign({ id: '507f1f77bcf86cd799439011' }, secret, {
        algorithm: 'HS384',
        expiresIn: '1h',
      });
      const req = { headers: { authorization: `Bearer ${token}` } };
      const err = await invokeProtect(req);

      assert.ok(err);
      assert.equal(err.name, 'JsonWebTokenError');
    } finally {
      process.env.JWT_SECRET = originalSecret;
      User.findById = originalFindById;
    }
  });

  it('rejects an unsigned alg:none token', async () => {
    const originalSecret = process.env.JWT_SECRET;
    const originalFindById = User.findById;
    process.env.JWT_SECRET = secret;
    User.findById = async () => {
      throw new Error('User.findById should not be called for unsigned token');
    };

    try {
      const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const payload = Buffer.from(JSON.stringify({ id: '507f1f77bcf86cd799439011' })).toString('base64url');
      const req = { headers: { authorization: `Bearer ${header}.${payload}.` } };
      const err = await invokeProtect(req);

      assert.ok(err);
      assert.equal(err.name, 'JsonWebTokenError');
    } finally {
      process.env.JWT_SECRET = originalSecret;
      User.findById = originalFindById;
    }
  });
});
