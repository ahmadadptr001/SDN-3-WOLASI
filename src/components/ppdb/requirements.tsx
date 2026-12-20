'use client'
import { useState } from 'react'
import { FileCheck2 } from 'lucide-react'
import {
  defaultRequirements,
  trackDetails,
  trackKeys,
  tracks,
  type Period,
  type Track,
  requirementsFor,
} from '@/lib/ppdb/model'

export function Requirements({ period }: { period: Period | null }) {
  const options = period?.tracks ?? trackKeys
  const [selected, setTrack] = useState<Track>(options[0])
  const track = options.includes(selected) ? selected : options[0]
  const requirements = requirementsFor(period ?? { requirements: defaultRequirements }, track)
  return (
    <section className="spmb-req">
      {period ? <h3>Berkas per jalur</h3> : <h3>Panduan berkas per jalur</h3>}
      <div className="spmb-tabs" role="group" aria-label="Persyaratan per jalur">
        {options.map((key) => (
          <button key={key} type="button" aria-pressed={key === track} onClick={() => setTrack(key)}>
            {tracks[key]}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p>{trackDetails[track]}</p>
        <ul>
          {requirements.map((r) => (
            <li key={r.key}>
              <FileCheck2 size={18} />
              {r.label}
            </li>
          ))}
        </ul>
      </div>
      <small>PDF, JPG, PNG, atau WebP · Maksimal 4 MB per berkas</small>
    </section>
  )
}
