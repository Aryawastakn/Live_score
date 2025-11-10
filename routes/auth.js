const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { prisma } = require('../config/db');

const router = express.Router();

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user.id.toString(), username: user.username, email: user.email },
    secret,
    { expiresIn }
  );
}

router.post('/signup', async (req, res) => {
  try {
    const { username, email, password } = req.body || {};

    if (!username || !email || !password) {
      return res.status(400).json({ error: true, message: 'username, email and password are required' });
    }

    // Normalize input
    const normalizedEmail = email.toLowerCase().trim();
    const normalizedUsername = username.trim();

    console.log(`[Signup] Attempting to create user: ${normalizedUsername} (${normalizedEmail})`);

    // Check if user already exists
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: normalizedEmail },
          { username: normalizedUsername }
        ]
      }
    });

    if (existing) {
      const field = existing.email.toLowerCase() === normalizedEmail ? 'email' : 'username';
      console.log(`[Signup] User already exists: ${field}`);
      return res.status(409).json({ error: true, message: `${field} already exists` });
    }

    // Hash password with bcrypt
    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS || 10);
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    console.log('[Signup] Password hashed successfully');

    // Create user in database
    console.log('[Signup] Creating user in database...');
    const user = await prisma.user.create({
      data: {
        username: normalizedUsername,
        email: normalizedEmail,
        password: hashedPassword
      }
    });

    console.log(`[Signup] User created successfully with ID: ${user.id}`);

    // Verify the user was actually saved by querying it back
    const savedUser = await prisma.user.findUnique({
      where: { id: user.id }
    });

    if (!savedUser) {
      console.error('[Signup] ERROR: User was not found after creation!');
      return res.status(500).json({ error: true, message: 'User creation failed' });
    }

    console.log(`[Signup] Verified user in database: ID=${savedUser.id}, Email=${savedUser.email}, Username=${savedUser.username}`);

    const token = signToken(user);
    return res.status(201).json({
      success: true,
      user: { id: user.id, username: user.username, email: user.email },
      token
    });
  } catch (err) {
    console.error('[Signup] Error:', err.message);
    console.error('[Signup] Error code:', err.code);
    console.error('[Signup] Error meta:', err.meta);
    
    // Handle Prisma unique constraint violations
    if (err.code === 'P2002') {
      const field = err.meta?.target?.[0] || 'field';
      return res.status(409).json({ error: true, message: `${field} already exists` });
    }
    
    // Handle connection errors
    if (err.code === 'P1001' || err.code === 'P1002') {
      return res.status(503).json({ error: true, message: 'Database connection error. Please try again later.' });
    }
    
    return res.status(500).json({ error: true, message: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, username, password } = req.body || {};
    if ((!email && !username) || !password) {
      return res.status(400).json({ error: true, message: 'email or username and password are required' });
    }

    // Find user by email or username
    const user = await prisma.user.findFirst({
      where: email
        ? { email: String(email).toLowerCase().trim() }
        : { username: username.trim() }
    });

    if (!user) {
      return res.status(401).json({ error: true, message: 'Invalid credentials' });
    }

    // Verify password using bcrypt
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: true, message: 'Invalid credentials' });
    }

    const token = signToken(user);
    return res.json({
      success: true,
      user: { id: user.id, username: user.username, email: user.email },
      token
    });
  } catch (err) {
    return res.status(500).json({ error: true, message: err.message });
  }
});

// Debug route to check database connection and list users (remove in production)
router.get('/debug/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        createdAt: true
        // Note: password is excluded for security
      },
      orderBy: {
        createdAt: 'desc'
      }
    });
    
    return res.json({
      success: true,
      count: users.length,
      users: users
    });
  } catch (err) {
    console.error('[Debug] Error fetching users:', err.message);
    return res.status(500).json({ error: true, message: err.message });
  }
});

module.exports = router;


