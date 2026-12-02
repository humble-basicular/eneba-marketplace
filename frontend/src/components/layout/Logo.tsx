import { Link } from 'react-router-dom';

// Own mark + text wordmark. Eneba's real logo is not copied (assignment rule);
// this only borrows the idea of a colourful mark next to a bold lowercase name.
export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="Home">
      <svg className="logo__mark" viewBox="0 0 40 40" aria-hidden="true">
        <defs>
          <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#FAD318" />
            <stop offset="0.5" stopColor="#E76A8C" />
            <stop offset="1" stopColor="#63E3C2" />
          </linearGradient>
        </defs>
        <path d="M20 3 37 20 20 37 3 20Z" fill="url(#logo-g)" />
        <path d="M20 13 27 20 20 27 13 20Z" fill="#4618AC" />
      </svg>
      <span className="logo__text">eneba</span>
      <span className="sr-only"> style marketplace</span>
    </Link>
  );
}
