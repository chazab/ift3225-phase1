const express = require('express');
const Observation = require('../models/Observation');
const jwtAuth = require('../middlewares/jwtAuth');
const { isNonEmptyString, parseTimestamp } = require('../utils/validation');
const { invalidateCache, currentAmbianceCacheKey } = require('../utils/cache');

const router = express.Router();

// GET /observations?location=...
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.location) filter.location = req.query.location;
    const observations = await Observation
      .find(filter)
      .populate('author', 'email')
      .sort({ timestamp: -1 });
    res.json(observations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /observations — authentification JWT requise
router.post('/', jwtAuth, async (req, res) => {
  try {
    const { location, proximity, vibe, notes, timestamp } = req.body || {};

    if (!isNonEmptyString(location)) {
      return res.status(400).json({ error: 'location doit être une chaîne non vide' });
    }
    if (!isNonEmptyString(proximity)) {
      return res.status(400).json({ error: 'proximity doit être une chaîne non vide' });
    }
    if (!isNonEmptyString(vibe)) {
      return res.status(400).json({ error: 'vibe doit être une chaîne non vide' });
    }
    if (notes !== undefined && typeof notes !== 'string') {
      return res.status(400).json({ error: 'notes doit être une chaîne de caractères' });
    }

    const parsedTimestamp = parseTimestamp(timestamp);
    if (!parsedTimestamp.ok) {
      return res.status(400).json({ error: 'timestamp doit être une date ISO 8601 valide' });
    }

    const observation = new Observation({
      location: location.trim(),
      proximity: proximity.trim(),
      vibe: vibe.trim(),
      notes: notes === undefined ? undefined : notes.trim(),
      timestamp: parsedTimestamp.date,
      author: req.user.userId
    });
    await observation.save();
    invalidateCache(currentAmbianceCacheKey(observation.location));
    res.status(201).json(observation);
  } catch (err) {
    if (err.name === 'ValidationError' || err.name === 'CastError') {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
