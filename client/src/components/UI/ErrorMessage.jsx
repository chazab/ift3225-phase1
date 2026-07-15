export default function ErrorMessage({ message, onRetry }) {
  return (
    <div className="state-container">
      <p className="state-error">Erreur : {message}</p>
      {onRetry && (
        <button className="btn btn-secondary" onClick={onRetry}>
          Réessayer
        </button>
      )}
    </div>
  );
}
