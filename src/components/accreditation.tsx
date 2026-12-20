'use client'

import Link from '@/components/site-link'
import { useId } from 'react'
import Magnet from './react-bits/Magnet'

// A shallow scallop leaves a fine edge around the printed circle.
function scallopPath(count: number) {
  function point(i: number, r: number) {
    const angle = (i * Math.PI * 2) / count
    return [(100 + Math.cos(angle) * r).toFixed(2), (100 + Math.sin(angle) * r).toFixed(2)].join(' ')
  }
  const edge = Array.from(
    { length: count },
    (_, n) =>
      'C' +
      point(n + 0.19, 94) +
      ' ' +
      point(n + 0.18, 96.5) +
      ' ' +
      point(n + 0.5, 96.5) +
      'C' +
      point(n + 0.82, 96.5) +
      ' ' +
      point(n + 0.81, 94) +
      ' ' +
      point(n + 1, 94),
  )
  return 'M' + point(0, 94) + edge.join('') + 'Z'
}

const rim = scallopPath(24)

export function AccreditationSeal({
  rating,
  year,
  linked = true,
}: {
  rating: string
  year: number
  linked?: boolean
}) {
  const id = useId()
  const label = 'Akreditasi ' + rating + ' ' + year
  const seal = (
    <span className="seal-tilt">
      <svg viewBox="0 0 200 200" className="seal-graphic" aria-hidden="true">
        <defs>
          <path id={id} d="M 37 104 A 63 63 0 0 1 163 104" />
        </defs>
        <path d={rim} fill="white" stroke="white" strokeWidth="2" />
        <circle cx="100" cy="100" r="85" fill="none" stroke="currentColor" strokeWidth="2" />
        <g fill="currentColor" textAnchor="middle">
          <text fontWeight="750" fontSize="17" letterSpacing="2.3">
            <textPath href={'#' + id} startOffset="50%">
              AKREDITASI
            </textPath>
          </text>{' '}
          <text className="seal-grade" fontSize="100" fontWeight="780" x="100" y="136">
            {rating}
          </text>{' '}
          <text fontWeight="670" fontSize="19" letterSpacing="1.6" x="101" y="165">
            {year}
          </text>
        </g>
      </svg>
    </span>
  )
  return (
    <div className="seal">
      <Magnet
        padding={26}
        maxOffset={4}
        magnetStrength={14}
        tilt={3}
        scale={1.025}
        wrapperClassName="seal-magnet"
      >
        {linked ? (
          <Link className="seal-link" href="/profil/akreditasi" aria-label={label + ' — Lihat riwayat'}>
            {seal}
          </Link>
        ) : (
          <div role="img" aria-label={label}>
            {seal}
          </div>
        )}
      </Magnet>
    </div>
  )
}
