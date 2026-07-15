const express = require('express');
const Measurement = require('../models/Measurement');
const Observation = require('../models/Observation');
const { classify } = require('../utils/classify');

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

    const avgDb = measurements.length
      ? measurements.reduce((sum, m) => sum + m.value, 0) / measurements.length
      : null;

    const roundedAvg = avgDb !== null ? Math.round(avgDb * 10) / 10 : null;
    const scale = classify(roundedAvg);
    const isFresh = measurements.length > 0;

    const lastMeasurement = await Measurement.findOne({ location }).sort({ timestamp: -1 });
    const lastMeasurementAt = lastMeasurement ? lastMeasurement.timestamp : null;

    const lastObservation = await Observation.findOne({
      location,
      timestamp: { $gte: since }
    }).sort({ timestamp: -1 });

    res.json({
      location,
      window: '120min',
      freshnessThreshold: '120min',
      measurementCount: measurements.length,
      averageDb: roundedAvg,
      classification: scale ? scale.label : null,
      scale: scale || null,
      lastMeasurementAt,
      isFresh,
      lastObservation: lastObservation || null
    });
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

    const hourlyStats = result.map(h => {
      const avg = Math.round(h.avgDb * 10) / 10;
      const scale = classify(avg);
      return {
        hour: h._id,
        averageDb: avg,
        measurementCount: h.count,
        isQuiet: h.avgDb < 45,
        classification: scale ? scale.label : null,
        scale: scale || null
      };
    });

    const quietHours = hourlyStats.filter(h => h.isQuiet);

    res.json({
      location,
      threshold: 45,
      quietHours,
      allHours: hourlyStats
    });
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

    const slots = result.map(s => {
      const avg = Math.round(s.avgDb * 10) / 10;
      return {
        slotStart: new Date(s._id.slot),
        averageDb: avg,
        minDb: s.minDb,
        maxDb: s.maxDb,
        measurementCount: s.count,
        classification: classify(avg) ? classify(avg).label : null
      };
    });

    res.json({ location, since, slotDuration: '30min', slots });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
