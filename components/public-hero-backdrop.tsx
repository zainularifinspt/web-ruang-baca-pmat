import styles from "./public-hero-backdrop.module.css";

type HeroPage = "home" | "katalog" | "scopus" | "presensi";

function Figure({ page }: { page: Exclude<HeroPage, "home"> }) {
  return (
    <svg viewBox="-110 -110 220 220" fill="none" stroke="currentColor" strokeWidth="1" className={styles.figure}>
      {page === "katalog" && (
        <g transform="translate(16 12) scale(.9)">
          {Array.from({ length: 13 }, (_, i) => (
            <rect key={i} x="-38" y="-86" width="78" height="112" rx="4" transform={`rotate(${i * 9 - 55} -38 26)`} />
          ))}
        </g>
      )}
      {page === "scopus" && (
        <g transform="translate(12 0) rotate(-24) scale(.94)">
          <circle r="70" />
          {[18, 36, 52, 64].map(rx => <ellipse key={rx} rx={rx} ry="70" />)}
          <ellipse rx="100" ry="22" />
          <ellipse rx="70" ry="38" />
          <circle cx="100" r="4" fill="currentColor" />
        </g>
      )}
      {page === "presensi" && (
        <>
          <circle r="79" />
          {Array.from({ length: 60 }, (_, i) => (
            <path key={i} d={i % 5 ? "M0 -69v5" : "M0 -69v12"} transform={`rotate(${6 * i})`} />
          ))}
          <path d="M-30 -18L0 0L41 -32" strokeWidth="3" strokeLinecap="round" />
          <circle r="5" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

export function PublicHeroBackdrop({ page }: { page: HeroPage }) {
  return (
    <div aria-hidden="true" className={`${styles.backdrop} ${styles[page]}`}>
      <div className={styles.waves} />
      {page !== "home" && <Figure page={page} />}
    </div>
  );
}
