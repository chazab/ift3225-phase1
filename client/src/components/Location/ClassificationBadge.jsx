const CLASS_META = {
  calme:  { color: '#22c55e', bg: '#dcfce7', label: 'Calme' },
  modéré: { color: '#f97316', bg: '#ffedd5', label: 'Modéré' },
  animé:  { color: '#ef4444', bg: '#fee2e2', label: 'Animé' }
};

export default function ClassificationBadge({ classification, scale, trend }) {
  if (!classification) {
    return <span className="badge badge-gray">Aucune donnée récente</span>;
  }
  const meta = CLASS_META[classification] || { color: '#6b7280', bg: '#f3f4f6', label: classification };
  return (
    <span className="badge-group">
      <span
        className="badge"
        style={{ backgroundColor: meta.bg, color: meta.color, borderColor: meta.color }}
        title={scale ? `${scale.description} (${scale.range})` : ''}
      >
        {meta.label}
        {scale && <span className="badge-range"> · {scale.range}</span>}
      </span>
      {trend && (
        <span className="badge-trend" title={`${trend.deltaDb > 0 ? '+' : ''}${trend.deltaDb} dB vs habituel`}>
          {trend.label}
        </span>
      )}
    </span>
  );
}
