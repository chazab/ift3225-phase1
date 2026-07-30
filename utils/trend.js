const MIN_BASELINE_COUNT = 3;
const DELTA_THRESHOLD_DB = 3;

// Compare la moyenne actuelle à la moyenne historique du même créneau horaire.
// Retourne null plutôt qu'un badge trompeur quand il n'y a pas assez de
// données de référence (même logique que classify(): pas de donnée → null).
function computeTrend(currentAvg, baselineAvg, baselineCount) {
  if (currentAvg === null || currentAvg === undefined) return null;
  if (baselineAvg === null || baselineAvg === undefined) return null;
  if (baselineCount < MIN_BASELINE_COUNT) return null;

  const deltaDb = Math.round((currentAvg - baselineAvg) * 10) / 10;

  let label;
  if (deltaDb <= -DELTA_THRESHOLD_DB) label = 'plus calme que d\'habitude';
  else if (deltaDb >= DELTA_THRESHOLD_DB) label = 'plus animé que d\'habitude';
  else label = 'dans la moyenne';

  return { label, deltaDb };
}

module.exports = { computeTrend, MIN_BASELINE_COUNT, DELTA_THRESHOLD_DB };
