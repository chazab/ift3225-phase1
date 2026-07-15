require('dotenv').config();
const mongoose = require('mongoose');
const Device = require('./models/Device');
const Measurement = require('./models/Measurement');
const Observation = require('./models/Observation');
const Location = require('./models/Location');

const LOCATIONS = [
  { name: 'bib-udem',            displayName: 'Bibliothèque des lettres et sciences humaines', latitude: 45.5048, longitude: -73.6168 },
  { name: 'pavillon-jean-talon', displayName: 'Pavillon Jean-Talon',                            latitude: 45.5039, longitude: -73.6158 },
  { name: 'cafe-copernic',       displayName: 'Café Copernic',                                  latitude: 45.5022, longitude: -73.6149 }
];

const DEVICES = [
  { name: 'Capteur Nord',   location: 'bib-udem',            apiKey: 'seed-api-key-001' },
  { name: 'Capteur Sud',    location: 'bib-udem',            apiKey: 'seed-api-key-002' },
  { name: 'Capteur Jean-T', location: 'pavillon-jean-talon', apiKey: 'seed-api-key-003' },
  { name: 'Capteur Copern', location: 'cafe-copernic',       apiKey: 'seed-api-key-004' }
];

function randomBetween(min, max) {
  return Math.round((Math.random() * (max - min) + min) * 10) / 10;
}

function hoursAgo(h) {
  return new Date(Date.now() - h * 60 * 60 * 1000);
}

async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connecté à MongoDB');

  const locationNames = LOCATIONS.map(l => l.name);
  await Device.deleteMany({ location: { $in: locationNames } });
  await Measurement.deleteMany({ location: { $in: locationNames } });
  await Observation.deleteMany({ location: { $in: locationNames } });
  await Location.deleteMany({ name: { $in: locationNames } });
  console.log('Collections vidées');

  await Location.insertMany(LOCATIONS);
  console.log(`${LOCATIONS.length} lieux créés`);

  await Device.insertMany(DEVICES);
  console.log(`${DEVICES.length} devices créés`);

  const measurements = [];
  for (const loc of locationNames) {
    for (let i = 0; i < 20; i++) {
      measurements.push({
        type: 'audio',
        value: randomBetween(35, 75),
        location: loc,
        timestamp: hoursAgo(24 - i * 1.2),
        receivedAt: new Date()
      });
    }
  }
  await Measurement.insertMany(measurements);
  console.log(`${measurements.length} measurements insérés`);

  const observations = [
    { location: 'bib-udem',            proximity: 'proche', vibe: 'calme',    notes: 'Peu de monde, silence respecté',     timestamp: hoursAgo(22) },
    { location: 'bib-udem',            proximity: 'loin',   vibe: 'animé',    notes: 'Groupes de travail bruyants',         timestamp: hoursAgo(16) },
    { location: 'bib-udem',            proximity: 'proche', vibe: 'studieux', notes: 'Étudiants concentrés, ambiance zen',  timestamp: hoursAgo(10) },
    { location: 'pavillon-jean-talon', proximity: 'loin',   vibe: 'calme',    notes: 'Fin de journée, peu d\'occupants',   timestamp: hoursAgo(4)  },
    { location: 'cafe-copernic',       proximity: 'proche', vibe: 'animé',    notes: 'Période d\'examens, salle comble',   timestamp: hoursAgo(0.5) }
  ];
  await Observation.insertMany(observations.map(o => ({ ...o, receivedAt: new Date() })));
  console.log(`${observations.length} observations insérées`);

  await mongoose.disconnect();
  console.log('Seed terminé.');
}

seed().catch(err => {
  console.error(err);
  process.exit(1);
});
