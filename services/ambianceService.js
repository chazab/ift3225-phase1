const { classify } = require('../utils/classify');
const { computeTrend } = require('../utils/trend');

// Fonctions pures : prennent des données déjà chargées depuis MongoDB et
// retournent la forme JSON exacte des réponses /ambiance. Aucune dépendance
// à Mongoose ni à une connexion DB — testables directement (voir tests/).

function buildCurrentAmbiance({ location, measurements, lastMeasurementAt, lastObservation, baselineAvg = null, baselineCount = 0 }) {
  const avgDb = measurements.length
    ? measurements.reduce((sum, m) => sum + m.value, 0) / measurements.length
    : null;

  const roundedAvg = avgDb !== null ? Math.round(avgDb * 10) / 10 : null;
  const scale = classify(roundedAvg);
  const isFresh = measurements.length > 0;
  const trend = computeTrend(roundedAvg, baselineAvg, baselineCount);

  return {
    location,
    window: '120min',
    freshnessThreshold: '120min',
    measurementCount: measurements.length,
    averageDb: roundedAvg,
    classification: scale ? scale.label : null,
    scale: scale || null,
    lastMeasurementAt,
    isFresh,
    lastObservation: lastObservation || null,
    trend
  };
}

function buildQuietHours(location, hourlyRows) {
  const hourlyStats = hourlyRows.map(h => {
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

  return { location, threshold: 45, quietHours, allHours: hourlyStats };
}

function buildHistorySlots(location, since, slotRows) {
  const slots = slotRows.map(s => {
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

  return { location, since, slotDuration: '30min', slots };
}

module.exports = { buildCurrentAmbiance, buildQuietHours, buildHistorySlots };
