const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Observation = require('../models/Observation');
const jwtAuth = require('../middlewares/jwtAuth');
const { isNonEmptyString } = require('../utils/validation');

const router = express.Router();

// POST /users/register
router.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!isNonEmptyString(email)) {
      return res.status(400).json({ error: 'email requis' });
    }
    if (!isNonEmptyString(password) || password.length < 6) {
      return res.status(400).json({ error: 'mot de passe requis (minimum 6 caractères)' });
    }
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({ error: 'Email déjà utilisé' });
    }
    const passwordHash = await User.hashPassword(password);
    const user = new User({ email: email.toLowerCase().trim(), passwordHash });
    await user.save();
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.status(201).json({ token, user: { id: user._id, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /users/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
      return res.status(400).json({ error: 'email et mot de passe requis' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user || !(await user.verifyPassword(password))) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({ token, user: { id: user._id, email: user.email } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /users/me
router.get('/me', jwtAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-passwordHash');
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /users/me/observations
router.get('/me/observations', jwtAuth, async (req, res) => {
  try {
    const observations = await Observation
      .find({ author: req.user.userId })
      .sort({ timestamp: -1 });
    res.json(observations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /users/me/favorites
router.get('/me/favorites', jwtAuth, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('favorites');
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
    res.json({ favorites: user.favorites });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /users/me/favorites/:location
router.post('/me/favorites/:location', jwtAuth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $addToSet: { favorites: req.params.location } },
      { new: true }
    ).select('favorites');
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
    res.json({ favorites: user.favorites });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /users/me/favorites/:location
router.delete('/me/favorites/:location', jwtAuth, async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user.userId,
      { $pull: { favorites: req.params.location } },
      { new: true }
    ).select('favorites');
    if (!user) return res.status(404).json({ error: 'Utilisateur introuvable' });
    res.json({ favorites: user.favorites });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
