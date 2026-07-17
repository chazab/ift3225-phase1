import { useCallback, useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../contexts/authStore';
import { getMyObservations, getMyFavorites, removeFavorite } from '../../api/users';
import { getLocations } from '../../api/locations';
import ObservationForm from '../Observation/ObservationForm';
import LoadingSpinner from '../UI/LoadingSpinner';
import ErrorMessage from '../UI/ErrorMessage';
import EmptyState from '../UI/EmptyState';

export default function AccountPage() {
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [observations, setObservations] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [obs, favData, locs] = await Promise.all([
        getMyObservations(),
        getMyFavorites(),
        getLocations()
      ]);
      setObservations(obs);
      setFavorites(favData.favorites || []);
      setLocations(locs);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/connexion');
      return;
    }
    load();
  }, [isAuthenticated, load, navigate]);

  const handleRemoveFavorite = async (loc) => {
    await removeFavorite(loc);
    setFavorites((f) => f.filter((x) => x !== loc));
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  if (!isAuthenticated) return null;
  if (loading) return <LoadingSpinner message="Chargement du compte…" />;
  if (error) return <ErrorMessage message={error} onRetry={load} />;

  const myLocations = [...new Set(observations.map((o) => o.location))];
  const locationLabels = new Map(locations.map((loc) => [loc.name, loc.displayName]));

  return (
    <div className="account-page">
      <section className="account-section account-header">
        <h1 className="account-title">Mon compte</h1>
        <div className="account-identity">
          <span className="account-email">{user.email}</span>
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Déconnexion
          </button>
        </div>
      </section>

      <section className="account-section">
        <h2 className="section-title">Récapitulatif de mes contributions</h2>
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-number">{observations.length}</span>
            <span className="stat-label">observation{observations.length > 1 ? 's' : ''}</span>
          </div>
          <div className="stat-card">
            <span className="stat-number">{myLocations.length}</span>
            <span className="stat-label">lieu{myLocations.length > 1 ? 'x' : ''} observé{myLocations.length > 1 ? 's' : ''}</span>
          </div>
          <div className="stat-card">
            <span className="stat-number">{favorites.length}</span>
            <span className="stat-label">favori{favorites.length > 1 ? 's' : ''}</span>
          </div>
        </div>
      </section>

      <section className="account-section">
        <h2 className="section-title">Mes lieux</h2>
        {myLocations.length === 0 ? (
          <EmptyState message="Aucun lieu observé pour l'instant." />
        ) : (
          <ul className="location-chips">
            {myLocations.map((loc) => (
              <li key={loc}>
                <Link to={`/lieux/${loc}`} className="location-chip">{locationLabels.get(loc) || loc}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="account-section">
        <h2 className="section-title">Mes favoris</h2>
        {favorites.length === 0 ? (
          <EmptyState message="Aucun lieu en favori." />
        ) : (
          <ul className="favorites-list">
            {favorites.map((loc) => (
              <li key={loc} className="favorite-item">
                <Link to={`/lieux/${loc}`} className="favorite-link">{locationLabels.get(loc) || loc}</Link>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => handleRemoveFavorite(loc)}
                >
                  Retirer
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="account-section">
        <div className="section-header-row">
          <h2 className="section-title">Soumettre une observation</h2>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setShowForm((v) => !v)}
          >
            {showForm ? 'Masquer' : 'Nouvelle observation'}
          </button>
        </div>
        {showForm && <ObservationForm onSubmitted={() => { load(); setShowForm(false); }} />}
      </section>

      <section className="account-section">
        <h2 className="section-title">Mes observations</h2>
        {observations.length === 0 ? (
          <EmptyState message="Aucune observation soumise pour l'instant." />
        ) : (
          <ul className="observations-list">
            {observations.map((obs) => (
              <li key={obs._id} className="observation-item">
                <div className="obs-row">
                  <Link to={`/lieux/${obs.location}`} className="obs-location">{obs.location}</Link>
                  <span className="obs-vibe">{obs.vibe}</span>
                  <span className="obs-proximity">{obs.proximity}</span>
                  <span className="obs-date">
                    {new Date(obs.timestamp).toLocaleString('fr-CA', { dateStyle: 'short', timeStyle: 'short' })}
                  </span>
                </div>
                {obs.notes && <p className="obs-notes">{obs.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
