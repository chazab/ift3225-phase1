const SCALES = {
  calme: {
    label: 'calme',
    description: 'Silence et murmures, idéal pour la concentration',
    range: '< 45 dB',
    color: 'green'
  },
  modéré: {
    label: 'modéré',
    description: 'Conversations normales, ambiance de bureau',
    range: '45–65 dB',
    color: 'orange'
  },
  animé: {
    label: 'animé',
    description: 'Ambiance bruyante, conversations actives',
    range: '≥ 65 dB',
    color: 'red'
  }
};

function classify(avgDb) {
  if (avgDb === null || avgDb === undefined) return null;
  if (avgDb < 45) return SCALES.calme;
  if (avgDb < 65) return SCALES.modéré;
  return SCALES.animé;
}

module.exports = { classify, SCALES };
