'use client'

import { useState } from 'react'
export function Checklist({ steps }: { steps: string[] }) {
  const [checked, setChecked] = useState<number[]>([])
  return (
    <section className="checklist">
      <h2>Daftar persiapan</h2>
      <p>Centang hal yang sudah Anda siapkan. Pilihan hanya berlaku selama halaman ini terbuka.</p>
      <div className="check-progress" aria-live="polite">
        <progress aria-label="Persiapan selesai" value={checked.length} max={steps.length} />
        {checked.length} dari {steps.length} selesai
      </div>
      {steps.map((s, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={checked.includes(i)}
            onChange={(e) => setChecked(e.target.checked ? [...checked, i] : checked.filter((n) => n !== i))}
          />
          <span>{s}</span>
        </label>
      ))}
      {checked.length > 0 && (
        <button className="more" onClick={() => setChecked([])}>
          Atur ulang
        </button>
      )}
    </section>
  )
}
