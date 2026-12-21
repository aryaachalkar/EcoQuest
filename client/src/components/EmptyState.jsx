export default function EmptyState({ icon = '🌱', title, message, action = null }) {
  return (
    <div className="state-box">
      <div className="state-icon" aria-hidden="true">
        {icon}
      </div>
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}
