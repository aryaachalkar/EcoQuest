export default function ErrorBanner({
  title = 'Something went wrong',
  message,
  errors = [],
  onRetry = null,
}) {
  return (
    <div className="alert alert-error" role="alert">
      <div>
        <strong>{title}</strong>
        {message && <p>{message}</p>}
        {Array.isArray(errors) && errors.length > 0 && (
          <ul className="alert-list">
            {errors.map((err, index) => (
              <li key={`${err.field || 'err'}-${index}`}>{err.msg || String(err)}</li>
            ))}
          </ul>
        )}
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
