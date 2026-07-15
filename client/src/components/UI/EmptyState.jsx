export default function EmptyState({ message = 'Aucune donnée disponible.' }) {
  return (
    <div className="state-container">
      <p className="state-text">{message}</p>
    </div>
  );
}
