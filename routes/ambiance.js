const express = require('express');
const Measurement = require('../models/Measurement');
const Observation = require('../models/Observation');
const { buildCurrentAmbiance, buildQuietHours, buildHistorySlots } = require('../services/ambianceService');

const router = express.Router();

const FRESHNESS_MS = 120 * 60 * 1000;

// GET /ambiance/:location/current
// La fenêtre de calcul correspond au seuil de fraîcheur (120 min) :
// isFresh = true ↔ classification non nulle (cohérence carte/détail).
router.get('/:location/current', async (req, res) => {
  try {
    const { location } = req.params;
    const since = new Date(Date.now() - FRESHNESS_MS);

    const measurements = await Measurement.find({
      location,
      timestamp: { $gte: since }
    });

    const lastMeasurement = await Measurement.findOne({ location }).sort({ timestamp: -1 });
    const lastMeasurementAt = lastMeasurement ? lastMeasurement.timestamp : null;

    const lastObservation = await Observation.findOne({
      location,
      timestamp: { $gte: since }
    }).sort({ timestamp: -1 });

    res.json(buildCurrentAmbiance({ location, measurements, lastMeasurementAt, lastObservation }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /ambiance/:location/quiet-hours
router.get('/:location/quiet-hours', async (req, res) => {
  try {
    const { location } = req.params;
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const result = await Measurement.aggregate([
      { $match: { location, timestamp: { $gte: since } } },
      {
        $group: {
          _id: { $hour: '$timestamp' },
          avgDb: { $avg: '$value' },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(buildQuietHours(location, result));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /ambiance/:location/history?last=3h
router.get('/:location/history', async (req, res) => {
  try {
    const { location } = req.params;
    const lastParam = req.query.last || '3h';

    const match = lastParam.match(/^(\d+)(h|m)$/);
    if (!match) {
      return res.status(400).json({ error: 'Paramètre last invalide. Format attendu : ex. 3h, 90m' });
    }

    const amount = parseInt(match[1]);
    const unit = match[2];
    const durationMs = unit === 'h' ? amount * 60 * 60 * 1000 : amount * 60 * 1000;
    const since = new Date(Date.now() - durationMs);

    const result = await Measurement.aggregate([
      { $match: { location, timestamp: { $gte: since } } },
      {
        $group: {
          _id: {
            slot: {
              $subtract: [
                { $toLong: '$timestamp' },
                { $mod: [{ $toLong: '$timestamp' }, 30 * 60 * 1000] }
              ]
            }
          },
          avgDb: { $avg: '$value' },
          minDb: { $min: '$value' },
          maxDb: { $max: '$value' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.slot': 1 } }
    ]);

    res.json(buildHistorySlots(location, since, result));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
