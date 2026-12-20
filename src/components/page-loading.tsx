export function LoadingScreen() {
  return (
    <div id="page-loading" className="page-loading" role="status" aria-atomic="true">
      <div className="page-loading-content">
        <svg viewBox="0 0 100 76" width="100" height="76" fill="none" aria-hidden="true">
          <ellipse cx="50" cy="69" rx="29" ry="3" fill="#17243a" opacity=".08" />
          <path
            d="M14 22Q34 20 50 30Q66 20 86 22V59Q66 57 50 64Q34 57 14 59Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <g stroke="#e88d99" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M50 27Q37 17 19 17V54Q37 54 50 60Q63 54 81 54V17Q63 17 50 27Z" fill="white" />
            <path d="M50 27V60" />
            <path d="M26 29Q35 30 43 34M26 37Q35 38 43 42M26 45L37 47M57 34Q65 30 74 29M57 42Q65 38 74 37M57 50L68 47" />
            <path className="page-loading-leaf" d="M50 27Q61 15 77 12V50Q62 51 50 60Z" fill="#ffedf0" />
          </g>
          <path d="M7 6V16M2 11H12M87 3V11M83 7H91" stroke="#e9a449" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <span>Memuat halaman…</span>
        <span className="page-loading-track" aria-hidden="true" />
      </div>
    </div>
  )
}
