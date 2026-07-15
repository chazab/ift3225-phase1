require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const devicesRouter      = require('./routes/devices');
const measurementsRouter = require('./routes/measurements');
const observationsRouter = require('./routes/observations');
const ambianceRouter     = require('./routes/ambiance');
const usersRouter        = require('./routes/users');
const locationsRouter    = require('./routes/locations');

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());

app.use('/devices',      devicesRouter);
app.use('/measurements', measurementsRouter);
app.use('/observations', observationsRouter);
app.use('/ambiance',     ambianceRouter);
app.use('/users',        usersRouter);
app.use('/locations',    locationsRouter);

app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});

const PORT = process.env.PORT || 3000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('Connecté à MongoDB');
    app.listen(PORT, () => console.log(`Serveur démarré sur le port ${PORT}`));
  })
  .catch(err => {
    console.error('Erreur de connexion MongoDB :', err.message);
    process.exit(1);
  });
