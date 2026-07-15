import EmptyState from '../UI/EmptyState';

function formatHour(h) {
  return `${String(h).padStart(2, '0')}h00–${String(h + 1).padStart(2, '0')}h00`;
}

export default function QuietHours({ quietHours }) {
  if (!quietHours || quietHours.length === 0) {
    return <EmptyState message="Aucun créneau calme détecté dans les dernières 24 heures." />;
  }

  return (
    <ul className="quiet-list">
      {quietHours.map((h) => (
        <li key={h.hour} className="quiet-item">
          <span className="quiet-hour">{formatHour(h.hour)}</span>
          <span className="quiet-db">{h.averageDb} dB</span>
          {h.scale && (
            <span className="quiet-scale" title={h.scale.description}>
              {h.scale.range}
            </span>
          )}
          <span className="quiet-count">{h.measurementCount} mesure{h.measurementCount > 1 ? 's' : ''}</span>
        </li>
      ))}
    </ul>
  );
}
