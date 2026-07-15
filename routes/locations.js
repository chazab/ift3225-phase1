const express = require('express');
const Location = require('../models/Location');
const { isNonEmptyString } = require('../utils/validation');

const router = express.Router();

// GET /locations
router.get('/', async (req, res) => {
  try {
    const locations = await Location.find().sort({ displayName: 1 });
    res.json(locations);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /locations/:name
router.get('/:name', async (req, res) => {
  try {
    const location = await Location.findOne({ name: req.params.name });
    if (!location) return res.status(404).json({ error: 'Lieu introuvable' });
    res.json(location);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /locations
router.post('/', async (req, res) => {
  try {
    const { name, displayName, latitude, longitude } = req.body || {};
    if (!isNonEmptyString(name)) {
      return res.status(400).json({ error: 'name requis' });
    }
    if (!isNonEmptyString(displayName)) {
      return res.status(400).json({ error: 'displayName requis' });
    }
    if (typeof latitude !== 'number' || !Number.isFinite(latitude)) {
      return res.status(400).json({ error: 'latitude doit être un nombre valide' });
    }
    if (typeof longitude !== 'number' || !Number.isFinite(longitude)) {
      return res.status(400).json({ error: 'longitude doit être un nombre valide' });
    }
    const location = new Location({
      name: name.trim(),
      displayName: displayName.trim(),
      latitude,
      longitude
    });
    await location.save();
    res.status(201).json(location);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Ce lieu existe déjà' });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
