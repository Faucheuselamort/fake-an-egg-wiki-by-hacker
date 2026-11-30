// Logo : un œuf avec une moustache de déguisement (le principe du jeu : se faire passer pour un œuf)
export default function Oeuf({ className = 'oeuf' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 60 72" aria-hidden="true">
      <defs>
        <linearGradient id="coquille" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c8ffd4" />
          <stop offset="1" stopColor="#1fd65a" />
        </linearGradient>
      </defs>
      <path d="M30 2C15 2 4 26 4 44c0 15 11.5 26 26 26s26-11 26-26C56 26 45 2 30 2z" fill="url(#coquille)" />
      <ellipse cx="20" cy="22" rx="5" ry="8" fill="#fff" opacity=".45" />
      <circle cx="22" cy="40" r="3.4" fill="#021004" />
      <circle cx="38" cy="40" r="3.4" fill="#021004" />
      <path d="M17 51c4-4 9-4 13-1 4-3 9-3 13 1-4 1-8 3-13 1-5 2-9 0-13-1z" fill="#021004" />
    </svg>
  );
}
