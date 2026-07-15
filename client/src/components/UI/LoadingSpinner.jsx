export default function LoadingSpinner({ message = 'Chargement…' }) {
  return (
    <div className="state-container">
      <div className="spinner" />
      <p className="state-text">{message}</p>
    </div>
  );
}
