import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

function createToken(userId) {
  return jwt.sign({ sub: userId }, process.env.JWT_SECRET || 'dev-secret', { expiresIn: '7d' });
}

function sendAuthResponse(res, user) {
  const token = createToken(user.id);

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  return res.json({ token, user });
}

router.post('/register', async (req, res) => {
  const { name, email, password, bio = '', avatarUrl = '' } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email and password are required' });
  }

  if (String(password).length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });

  if (existingUser) {
    return res.status(409).json({ message: 'Email is already in use' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    passwordHash,
    bio: String(bio).trim(),
    avatarUrl: String(avatarUrl).trim(),
    role: 'author'
  });

  return sendAuthResponse(res, user.toJSON());
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+passwordHash');

  if (!user || !user.passwordHash) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const passwordMatches = await bcrypt.compare(String(password), user.passwordHash);

  if (!passwordMatches) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  return sendAuthResponse(res, user.toJSON());
});

router.get('/me', requireAuth, async (req, res) => {
  return res.json({ user: req.user });
});

router.patch('/profile', requireAuth, async (req, res) => {
  const { name, bio, avatarUrl, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user.id).select('+passwordHash');

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  if (typeof name === 'string' && name.trim()) {
    user.name = name.trim();
  }

  if (typeof bio === 'string') {
    user.bio = bio.trim();
  }

  if (typeof avatarUrl === 'string') {
    user.avatarUrl = avatarUrl.trim();
  }

  if (newPassword) {
    if (!currentPassword) {
      return res.status(400).json({ message: 'Current password is required to change the password' });
    }

    const passwordMatches = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!passwordMatches) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
  }

  await user.save();
  return res.json({ user: user.toJSON() });
});

router.post('/logout', (_req, res) => {
  res.clearCookie('token');
  return res.json({ message: 'Signed out' });
});

export { router as authRouter };
