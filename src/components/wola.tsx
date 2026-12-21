import { useId } from 'react'

// Wola, burung hantu kecil dengan buku merah dan topi wisuda.
export function Wola() {
  const id = useId()
  return (
    <svg className="wola" viewBox="0 0 88 88" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id + '-coat'} x1="26" y1="18" x2="67" y2="75" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff9963" />
          <stop offset=".54" stopColor="#e45530" />
          <stop offset="1" stopColor="#ad231e" />
        </linearGradient>
        <linearGradient id={id + '-hat'} x1="32" y1="4" x2="48" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#53617e" />
          <stop offset="1" stopColor="#15223e" />
        </linearGradient>
      </defs>
      <path d="M19 53c-4 22 7 29 25 29s29-7 25-29" fill="#9e2419" />
      <path d="M25 55c-2 16 0 23 19 23s21-7 19-23" fill="#ffe0bd" />
      <g className="wola-head">
        <path
          d="M15 36c-3-4-4-10-2-15 10 5 16-2 31-2s21 7 31 2c2 5 1 11-2 15 11 22-9 32-29 32S4 58 15 36"
          fill={'url(#' + id + '-coat)'}
        />
        <path d="M44 37C31 20 12 33 17 50c3 10 14 12 27 15 13-3 24-5 27-15 5-17-14-30-27-13" fill="#fff6e6" />
        <g className="wola-eyes">
          {[31, 57].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="45" rx="7.9" ry="8.8" fill="#222b43" />
              <circle cx={x - 2} cy="41.8" r="2.8" fill="#fff" />
              <circle cx={x + 3} cy="48.5" r="1.2" fill="#94b6d8" />
            </g>
          ))}
        </g>
        <path d="M39 53q5-6 10 0-5 11-10 0" fill="#ffb323" />
        <path d="M39 53q5 3 10 0-5 11-10 0" fill="#e58121" />
        <path d="M22 53l4 1m36 0 4-1" stroke="#ffad94" strokeWidth="3.4" strokeLinecap="round" />
        <g transform="rotate(-9 44 18)">
          <path d="M24 16h40v13c-11-5-29-5-40 0Z" fill="#17243e" />
          <path
            d="M42 3q2-1 4 0l30 10q3 1 0 3L46 26q-2 1-4 0L12 16q-3-2 0-3Z"
            fill={'url(#' + id + '-hat)'}
          />
          <path
            d="m44 14-23 3-2 12"
            stroke="#ffd066"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M18 23c-4 2-5 8-5 11q4 2 8 1c1-5 1-9-3-12" fill="#ffbd30" />
          <ellipse cx="44" cy="14" rx="4" ry="2.5" fill="#ffd35f" />
        </g>
      </g>
      <path
        d="M44 69c-5-5-12-6-20-6v14l20 5 20-5V63c-8 0-15 1-20 6"
        fill="#fff"
        stroke="#ffc598"
        strokeWidth="1.6"
      />
      <path d="m22 65 22 5 22-5v14l-22 5-22-5z" fill="#e31c38" />
      <path d="m44 70 22-5v14l-22 5z" fill="#be092a" />
      <path d="M44 71v12" stroke="#ff8293" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M16 56C6 66 12 80 26 77c5-1 6-7 0-10-5-2-8-6-10-11m56 0c10 10 4 24-10 21-5-1-6-7 0-10 5-2 8-6 10-11"
        fill={'url(#' + id + '-coat)'}
      />
    </svg>
  )
}
