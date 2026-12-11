/** Helado de la marca en trazos simples: marcador de foto faltante. */
export function ConeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M20 34h24l-10 24a2 2 0 0 1-4 0z" fill="#d9a066" />
      <path d="M24 38l14 8M22 44l16-6M28 52l8-6" stroke="#b07a42" strokeWidth="1.5" fill="none" />
      <circle cx="26" cy="27" r="9" fill="#fbd5e6" />
      <circle cx="38" cy="27" r="9" fill="#f5ce3e" />
      <circle cx="32" cy="18" r="9" fill="#e81f76" />
    </svg>
  );
}
