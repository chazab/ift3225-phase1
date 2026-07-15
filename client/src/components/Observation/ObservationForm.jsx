import { useState, useEffect } from 'react';
import { getLocations } from '../../api/locations';
import { submitObservation } from '../../api/observations';

const PROXIMITY_OPTIONS = ['proche', 'loin'];
const VIBE_OPTIONS = ['calme', 'studieux', 'modéré', 'animé', 'bruyant'];

export default function ObservationForm({ locationName, onSubmitted }) {
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({
    location: locationName || '',
    proximity: '',
    vibe: '',
    notes: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!locationName) {
      getLocations()
        .then(setLocations)
        .catch(() => {});
    }
  }, [locationName]);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await submitObservation({
        location: form.location,
        proximity: form.proximity,
        vibe: form.vibe,
        notes: form.notes || undefined,
        timestamp: new Date().toISOString()
      });
      setSuccess(true);
      setForm((f) => ({ ...f, proximity: '', vibe: '', notes: '' }));
      if (onSubmitted) onSubmitted();
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="obs-form" onSubmit={handleSubmit}>
      {!locationName && (
        <div className="form-group">
          <label className="form-label">Lieu</label>
          <select className="form-select" value={form.location} onChange={set('location')} required>
            <option value="">Sélectionner un lieu…</option>
            {locations.map((l) => (
              <option key={l.name} value={l.name}>{l.displayName}</option>
            ))}
          </select>
        </div>
      )}

      <div className="form-group">
        <label className="form-label">Proximité</label>
        <div className="form-radio-group">
          {PROXIMITY_OPTIONS.map((opt) => (
            <label key={opt} className="form-radio">
              <input
                type="radio"
                name="proximity"
                value={opt}
                checked={form.proximity === opt}
                onChange={set('proximity')}
                required
              />
              {opt}
            </label>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Ambiance perçue</label>
        <div className="form-radio-group">
          {VIBE_OPTIONS.map((opt) => (
            <label key={opt} className="form-radio">
              <input
                type="radio"
                name="vibe"
                value={opt}
                checked={form.vibe === opt}
                onChange={set('vibe')}
                required
              />
              {opt}
            </label>
          ))}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label">Notes (optionnel)</label>
        <textarea
          className="form-textarea"
          value={form.notes}
          onChange={set('notes')}
          placeholder="Décrivez l'ambiance en quelques mots…"
          rows={3}
        />
      </div>

      {error && <p className="form-error">{error}</p>}
      {success && <p className="form-success">Observation envoyée avec succès !</p>}

      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Envoi…' : 'Soumettre'}
      </button>
    </form>
  );
}
