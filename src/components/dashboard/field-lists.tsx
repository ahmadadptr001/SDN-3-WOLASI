'use client'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { type Field, type Row, type Value } from '@/lib/dashboard/catalog'
import { grade, sum } from '@/lib/format'

export function Repeating({
  field,
  value,
  change,
}: {
  field: Field
  value?: Value
  change: (next: Value) => void
}) {
  const { kind, labels = [], name, label } = field
  const isLine = kind === 'lines'
  const rows: string[][] = Array.isArray(value)
    ? isLine
      ? (value as string[]).map((item) => [item])
      : (value as string[][])
    : []
  function apply(next: string[][]) {
    change(isLine ? next.map((row) => row[0]) : next)
  }
  function move(index: number, offset: number) {
    const next = [...rows]
    ;[next[index], next[index + offset]] = [next[index + offset], next[index]]
    apply(next)
  }
  const singular =
    name === 'social'
      ? 'kanal'
      : kind === 'links'
        ? 'sumber'
        : kind === 'timeline'
          ? 'peristiwa'
          : kind === 'lines'
            ? 'langkah'
            : name === 'questions'
              ? 'pertanyaan'
              : 'bagian'
  return (
    <div className="dash-field dash-repeat" id={'field-' + name}>
      <div className="dash-label">
        {label}
        {field.optional && <span> (opsional)</span>}
      </div>
      {field.hint && <small>{field.hint}</small>}
      {rows.map((row, i) => (
        <div key={i} className={'repeat-unit repeat-' + kind}>
          <div className="repeat-head">
            <strong>
              {singular} {i + 1}
            </strong>
            <div className="dash-row-actions">
              <button
                type="button"
                className="dash-icon"
                disabled={i === 0}
                aria-label={'Naikkan ' + singular + ' ' + (i + 1)}
                onClick={() => move(i, -1)}
              >
                <ArrowUp size={15} />
              </button>
              <button
                type="button"
                className="dash-icon"
                disabled={i === rows.length - 1}
                aria-label={'Turunkan ' + singular + ' ' + (i + 1)}
                onClick={() => move(i, 1)}
              >
                <ArrowDown size={15} />
              </button>
              <button
                type="button"
                className="dash-icon"
                aria-label={'Hapus ' + singular + ' ' + (i + 1)}
                disabled={!field.optional && rows.length === 1}
                onClick={() => apply(rows.filter((_, n) => n !== i))}
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
          {labels.map((title, j) => {
            const id = name + '-' + i + '-' + j
            const set = (text: string) =>
              apply(rows.map((arr, k) => (k !== i ? arr : arr.map((cell, l) => (l === j ? text : cell)))))
            return (
              <div key={id} className="dash-field">
                <label htmlFor={id}>{title}</label>
                {(kind === 'sections' || kind === 'timeline') && j === labels.length - 1 ? (
                  <textarea
                    rows={4}
                    maxLength={5000}
                    required
                    id={id}
                    value={row[j]}
                    onChange={(e) => set(e.target.value)}
                  />
                ) : (
                  <input
                    id={id}
                    value={row[j]}
                    maxLength={name === 'social' && j === 0 ? 50 : kind === 'links' ? 1800 : 5000}
                    onChange={(e) => set(e.target.value)}
                    type={kind === 'links' && j === 1 ? 'url' : 'text'}
                    required
                  />
                )}
              </div>
            )
          })}
        </div>
      ))}
      {rows.length < (field.max ?? 40) && (
        <button className="dash-btn" type="button" onClick={() => apply([...rows, labels.map(() => '')])}>
          <Plus size={16} />
          Tambah {singular}
        </button>
      )}
    </div>
  )
}
export function ClassStats({ data, change }: { data: Row; change: (name: string, value: Value) => void }) {
  const keys = ['students', 'groups'] as const
  const labels = ['Murid', 'Rombel']
  return (
    <div className="dash-classes">
      <h2>Rincian per kelas</h2>
      <p>Total murid dan rombongan belajar dihitung otomatis.</p>
      <table>
        <thead>
          <tr>
            <th>Kelas</th>
            <th>Murid</th>
            <th>Rombel</th>
          </tr>
        </thead>
        <tbody>
          {grade.map((name, i) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {keys.map((key, k) => {
                const values = data[key] as number[]
                return (
                  <td key={key}>
                    <input
                      aria-label={labels[k] + ' kelas ' + name}
                      type="number"
                      required
                      min={0}
                      max={9999}
                      value={values[i]}
                      onChange={(e) => {
                        const next = [...values]
                        const val = e.target.value
                        if (val === '') {
                          change(
                            key,
                            values.map((v, j) => (j === i ? '' : String(v))),
                          )
                          return
                        }
                        next[i] = Number(val)
                        change(key, next)
                      }}
                    />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Jumlah</th>
            {keys.map((key) => (
              <td key={key}>{sum((data[key] as number[]).map(Number))}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
