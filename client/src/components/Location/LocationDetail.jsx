import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/authStore';
import { getLocation } from '../../api/locations';
import { getCurrentAmbiance, getAmbianceHistory, getQuietHours } from '../../api/ambiance';
import { getObservations } from '../../api/observations';
import { addFavorite, removeFavorite, getMyFavorites } from '../../api/users';
import ClassificationBadge from './ClassificationBadge';
import HistoryChart from './HistoryChart';
import QuietHours from './QuietHours';
import ObservationForm from '../Observation/ObservationForm';
import LoadingSpinner from '../UI/LoadingSpinner';
import ErrorMessage from '../UI/ErrorMessage';
import EmptyState from '../UI/EmptyState';

export default function LocationDetail() {
  const { name } = useParams();
  const { isAuthenticated } = useAuth();

  const [location, setLocation] = useState(null);
  const [ambiance, setAmbiance] = useState(null);
  const [history, setHistory] = useState(null);
  const [quietHours, setQuietHours] = useState(null);
  const [observations, setObservations] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [favoriteLoading, setFavoriteLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loc, amb, hist, quiet, obs] = await Promise.all([
        getLocation(name),
        getCurrentAmbiance(name).catch(() => null),
        getAmbianceHistory(name, '3h').catch(() => null),
        getQuietHours(name).catch(() => null),
        getObservations(name).catch(() => [])
      ]);
      setLocation(loc);
      setAmbiance(amb);
      setHistory(hist);
      setQuietHours(quiet);
      setObservations(obs);

      if (isAuthenticated) {
        const favData = await getMyFavorites().catch(() => ({ favorites: [] }));
        setIsFavorite(favData.favorites.includes(name));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [name, isAuthenticated]);

  useEffect(() => { load(); }, [load]);

  const toggleFavorite = async () => {
    setFavoriteLoading(true);
    try {
      if (isFavorite) {
        await removeFavorite(name);
        setIsFavorite(false);
      } else {
        await addFavorite(name);
        setIsFavorite(true);
      }
    } finally {
      setFavoriteLoading(false);
    }
  };

  if (loading) return <LoadingSpinner message="Chargement du lieu…" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;
  if (!location) return <EmptyState message="Lieu introuvable." />;

  return (
    <div className="detail-page">
      <div className="detail-header">
        <Link to="/" className="back-link">← Retour à la carte</Link>
        <div className="detail-title-row">
          <h1 className="detail-title">{location.displayName}</h1>
          {isAuthenticated && (
            <button
              className={`btn btn-sm ${isFavorite ? 'btn-favorite-active' : 'btn-secondary'}`}
              onClick={toggleFavorite}
              disabled={favoriteLoading}
            >
              {isFavorite ? '★ Favori' : '☆ Ajouter aux favoris'}
            </button>
          )}
        </div>
        <p className="detail-coords">
          {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
        </p>
      </div>

      <section className="detail-section">
        <h2 className="section-title">Ambiance actuelle</h2>
        {ambiance ? (
          <div className="ambiance-summary">
            <ClassificationBadge
              classification={ambiance.isFresh ? ambiance.classification : null}
              scale={ambiance.isFresh ? ambiance.scale : null}
              trend={ambiance.isFresh ? ambiance.trend : null}
            />
            {ambiance.isFresh ? (
              <div className="ambiance-stats">
                <span>{ambiance.averageDb} dB (moyenne {ambiance.window?.replace('min', ' min') || '120 min'})</span>
                <span>{ambiance.measurementCount} mesure{ambiance.measurementCount > 1 ? 's' : ''}</span>
                {ambiance.scale && <p className="ambiance-desc">{ambiance.scale.description}</p>}
              </div>
            ) : (
              <p className="stale-notice">
                Dernière mesure il y a plus de 120 minutes. Les données peuvent ne pas refléter l'ambiance actuelle.
              </p>
            )}
          </div>
        ) : (
          <EmptyState message="Impossible de récupérer l'ambiance." />
        )}
      </section>

      <section className="detail-section">
        <h2 className="section-title">Historique sonore (3 dernières heures)</h2>
        <HistoryChart slots={history?.slots} />
      </section>

      <section className="detail-section">
        <h2 className="section-title">Créneaux calmes (24 dernières heures)</h2>
        <QuietHours quietHours={quietHours?.quietHours} />
      </section>

      {isAuthenticated && (
        <section className="detail-section">
          <h2 className="section-title">Soumettre une observation</h2>
          <ObservationForm locationName={name} onSubmitted={load} />
        </section>
      )}

      <section className="detail-section">
        <h2 className="section-title">Observations récentes</h2>
        {observations.length === 0 ? (
          <EmptyState message="Aucune observation pour ce lieu." />
        ) : (
          <ul className="observations-list">
            {observations.slice(0, 10).map((obs) => (
              <li key={obs._id} className="observation-item">
                <div className="obs-row">
                  <span className="obs-vibe">{obs.vibe}</span>
                  <span className="obs-proximity">{obs.proximity}</span>
                  <span className="obs-date">
                    {new Date(obs.timestamp).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
                {obs.notes && <p className="obs-notes">{obs.notes}</p>}
                {obs.author?.email && (
                  <p className="obs-author">par {obs.author.email}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
