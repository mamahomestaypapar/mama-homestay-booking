// Popup "sedang memuatkan" sepenuh skrin
export default function Loading({ text = 'Sedang memuatkan…' }) {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-card">
        <img src="/logo.png" alt="" className="loading-logo" />
        <div className="spinner" aria-hidden="true" />
        <div className="loading-text">{text}</div>
      </div>
    </div>
  );
}
