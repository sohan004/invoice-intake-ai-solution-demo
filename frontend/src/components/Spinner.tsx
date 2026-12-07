export function Spinner({ large = false }: { large?: boolean }) {
  return (
    <span
      className={`spinner${large ? ' spinner-large' : ''}`}
      role="status"
      aria-label="Loading"
    />
  );
}
