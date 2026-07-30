const express = require('express');
const Measurement = require('../models/Measurement');
const Observation = require('../models/Observation');
const { buildCurrentAmbiance, buildQuietHours, buildHistorySlots } = require('../services/ambianceService');
const { getCache, setCache, currentAmbianceCacheKey } = require('../utils/cache');

const router = express.Router();

const FRESHNESS_MS = 120 * 60 * 1000;
const CURRENT_CACHE_TTL_MS = 30 * 1000;

// GET /ambiance/:location/current
// La fenêtre de calcul correspond au seuil de fraîcheur (120 min) :
// isFresh = true ↔ classification non nulle (cohérence carte/détail).
router.get('/:location/current', async (req, res) => {
  try {
    const { location } = req.params;
    const cacheKey = currentAmbianceCacheKey(location);
    const cached = getCache(cacheKey);
    if (cached) return res.json(cached);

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

    // Baseline pour la tendance : moyenne historique du même créneau horaire,
    // hors fenêtre courante. $hour est calculé en UTC par Mongo (pas de
    // timezone précisée) — on utilise donc getUTCHours() pour rester cohérent
    // avec le même calcul que /quiet-hours.
    const currentHour = new Date().getUTCHours();
    const baselineSince = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const baselineResult = await Measurement.aggregate([
      {
        $match: {
          location,
          timestamp: { $gte: baselineSince, $lt: since },
          $expr: { $eq: [{ $hour: '$timestamp' }, currentHour] }
        }
      },
      { $group: { _id: null, avgDb: { $avg: '$value' }, count: { $sum: 1 } } }
    ]);
    const baselineAvg = baselineResult.length ? baselineResult[0].avgDb : null;
    const baselineCount = baselineResult.length ? baselineResult[0].count : 0;

    const result = buildCurrentAmbiance({ location, measurements, lastMeasurementAt, lastObservation, baselineAvg, baselineCount });
    setCache(cacheKey, result, CURRENT_CACHE_TTL_MS);
    res.json(result);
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
