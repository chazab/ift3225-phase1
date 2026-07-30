import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import { useNavigate } from 'react-router-dom';
import 'leaflet/dist/leaflet.css';
import { getLocations } from '../../api/locations';
import { getCurrentAmbiance } from '../../api/ambiance';
import LoadingSpinner from '../UI/LoadingSpinner';
import ErrorMessage from '../UI/ErrorMessage';
import EmptyState from '../UI/EmptyState';

const FRESHNESS_MS = 120 * 60 * 1000;

const COLORS = {
  calme: '#22c55e',
  modéré: '#f97316',
  animé: '#ef4444',
  stale: '#9ca3af'
};

function formatWindow(windowLabel) {
  return windowLabel ? windowLabel.replace('min', ' min') : '120 min';
}

function markerColor(ambiance) {
  if (!ambiance) return COLORS.stale;
  const lastAt = ambiance.lastMeasurementAt;
  if (!lastAt || Date.now() - new Date(lastAt).getTime() > FRESHNESS_MS) return COLORS.stale;
  return COLORS[ambiance.classification] || COLORS.stale;
}

export default function MapView() {
  const [locations, setLocations] = useState([]);
  const [ambianceMap, setAmbianceMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const locs = await getLocations();
      setLocations(locs);
      const entries = await Promise.all(
        locs.map(async (loc) => {
          try {
            const data = await getCurrentAmbiance(loc.name);
            return [loc.name, data];
          } catch {
            return [loc.name, null];
          }
        })
      );
      setAmbianceMap(Object.fromEntries(entries));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingSpinner message="Chargement de la carte…" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (locations.length === 0) return <EmptyState message="Aucun lieu enregistré." />;

  const center = [locations[0].latitude, locations[0].longitude];

  return (
    <div className="map-wrapper">
      <div className="map-legend">
        <span className="legend-item" style={{ '--dot': COLORS.calme }}>Calme</span>
        <span className="legend-item" style={{ '--dot': COLORS.modéré }}>Modéré</span>
        <span className="legend-item" style={{ '--dot': COLORS.animé }}>Animé</span>
        <span className="legend-item" style={{ '--dot': COLORS.stale }}>Aucune mesure récente</span>
      </div>
      <MapContainer center={center} zoom={16} className="leaflet-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {locations.map((loc) => {
          const amb = ambianceMap[loc.name];
          const color = markerColor(amb);
          const isFresh = amb && amb.isFresh;
          return (
            <CircleMarker
              key={loc.name}
              center={[loc.latitude, loc.longitude]}
              radius={14}
              pathOptions={{ color, fillColor: color, fillOpacity: 0.85, weight: 2 }}
              eventHandlers={{ click: () => navigate(`/lieux/${loc.name}`) }}
            >
              <Popup>
                <strong>{loc.displayName}</strong>
                <br />
                {isFresh && amb.classification ? (
                  <>
                    Ambiance : <strong>{amb.classification}</strong>
                    <br />
                    {amb.averageDb} dB (moy. {formatWindow(amb.window)})
                    {amb.trend && (
                      <>
                        <br />
                        <em>{amb.trend.label}</em>
                      </>
                    )}
                  </>
                ) : (
                  <em>Aucune mesure dans les 120 dernières minutes</em>
                )}
                <br />
                <button
                  className="popup-link"
                  onClick={() => navigate(`/lieux/${loc.name}`)}
                >
                  Voir le détail →
                </button>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
