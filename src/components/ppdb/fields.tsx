import { AlertCircle, CheckCircle2, LoaderCircle, Check } from 'lucide-react'
import { relationships, julyText, ageAtJuly, tracks, type Track, type Family } from '@/lib/ppdb/model'
import { dateToday } from '@/lib/dashboard/catalog'
import { dateText } from '@/lib/format'
import type { ResponseData } from './request'

export function Notice({ result }: { result?: Pick<ResponseData, 'ok' | 'message'> }) {
  if (!result) return null
  const Icon = result.ok ? CheckCircle2 : AlertCircle
  return (
    <div className="spmb-notice" role={result.ok ? 'status' : 'alert'} data-issue={!result.ok}>
      <Icon size={18} aria-hidden />
      <span>{result.message}</span>
    </div>
  )
}

export function ProgressIcon() {
  return <LoaderCircle className="spmb-spinner" aria-label="Memproses" size={18} />
}

export const headings = ['Calon murid', 'Orang tua atau wali', 'Periksa data', 'Kirim berkas']
export function RegistrationProgress({ step }: { step: number }) {
  return (
    <ol className="spmb-progress" aria-label="Langkah pendaftaran">
      {headings.map((name, i) => (
        <li key={name} aria-current={i === step ? 'step' : undefined} data-done={i < step}>
          <span aria-hidden>{i < step ? <Check size={16} /> : i + 1}</span>
          {name}
        </li>
      ))}
    </ol>
  )
}

function validateField(key: keyof Family, text: string) {
  const value = text.trim()
  if (!value) return 'Lengkapi kolom ini.'
  if (/[<>]/.test(value)) return 'Jangan gunakan tanda kurung sudut.'
  if (key === 'child_name' || key === 'guardian_name') {
    if (value.length < 2 || !/[\p{L}]/u.test(value) || /\d{6,}/.test(value))
      return 'Masukkan nama lengkap tanpa nomor identitas.'
  }
  if (key === 'address' && (value.length < 8 || /\d{12,}/.test(value)))
    return 'Lengkapi alamat tanpa menyertakan nomor identitas.'
  if (key === 'birth_place' && value.length < 2) return 'Masukkan tempat lahir.'
  if (key === 'birth_date' && value >= dateToday()) return 'Tanggal lahir harus sebelum hari ini.'
  if (key === 'phone' && !/^(?:\+?62|0)[1-9]\d{7,12}$/.test(value.replace(/[()\s-]/g, '')))
    return 'Periksa nomor telepon wali. Gunakan awalan 0 atau +62.'
  if (key === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    return 'Masukkan alamat email wali yang aktif.'
  return ''
}

export function FamilyFields({
  family,
  year,
  onChange,
  part = 'both',
}: {
  family: Family
  year: number
  onChange: (family: Family) => void
  part?: 'child' | 'guardian' | 'both'
}) {
  const bind = (key: keyof Family) => ({
    value: family[key],
    id: 'ppdb-' + key,
    required: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      e.currentTarget.setCustomValidity(validateField(key, e.currentTarget.value))
      onChange({ ...family, [key]: e.currentTarget.value })
    },
  })
  const age = ageAtJuly(family.birth_date, year)
  return (
    <div className="spmb-fields">
      {part !== 'guardian' && (
        <>
          <label className="spmb-wide">
            Nama lengkap calon murid
            <input
              {...bind('child_name')}
              autoComplete="off"
              minLength={2}
              maxLength={120}
              placeholder="Sesuai akta kelahiran"
            />
          </label>
          <label>
            Tempat lahir
            <input {...bind('birth_place')} minLength={2} maxLength={90} placeholder="Kabupaten atau kota" />
          </label>
          <label>
            Tanggal lahir
            <input {...bind('birth_date')} type="date" min="1900-01-01" max={dateToday()} />
          </label>
          {family.birth_date && (
            <p className="spmb-wide spmb-age" role="status">
              {age ? julyText(family.birth_date, year) + '.' : 'Periksa kembali tanggal lahir.'}
              {age && age.total < 72 ? ' Hubungi panitia untuk ketentuan usia dan dokumen pengecualian.' : ''}
            </p>
          )}
          <label className="spmb-wide">
            Jenis kelamin
            <select {...bind('gender')}>
              <option value="">Pilih jenis kelamin</option>
              <option value="L">Laki-laki</option>
              <option value="P">Perempuan</option>
            </select>
          </label>
          <div className="spmb-field spmb-wide">
            <label htmlFor="ppdb-address">Alamat domisili</label>
            <textarea
              {...bind('address')}
              rows={3}
              aria-describedby="address-help"
              minLength={8}
              maxLength={450}
              placeholder="Jalan, RT/RW, desa, kecamatan, dan kabupaten"
            />
            <small id="address-help">Jangan tulis NIK atau nomor KK di kolom ini.</small>
          </div>
        </>
      )}
      {part !== 'child' && (
        <>
          <label className="spmb-wide">
            Nama lengkap orang tua atau wali
            <input {...bind('guardian_name')} autoComplete="name" minLength={2} maxLength={120} />
          </label>
          <label>
            Hubungan dengan murid
            <select {...bind('relationship')}>
              <option value="">Pilih hubungan</option>
              {relationships.map((label) => (
                <option key={label}>{label}</option>
              ))}
            </select>
          </label>
          <div className="spmb-field">
            <label htmlFor="ppdb-phone">Nomor telepon wali</label>
            <input
              {...bind('phone')}
              type="tel"
              inputMode="tel"
              aria-describedby="phone-help"
              autoComplete="tel"
              minLength={9}
              maxLength={30}
              placeholder="08…"
            />
            <small id="phone-help">Gunakan nomor yang aktif.</small>
          </div>
          <div className="spmb-field spmb-wide">
            <label htmlFor="ppdb-email">Email wali</label>
            {part === 'guardian' ? (
              <input
                {...bind('email')}
                type="email"
                autoComplete="email"
                maxLength={254}
                spellCheck={false}
                placeholder="nama@contoh.id"
                aria-describedby="email-help"
              />
            ) : (
              <input
                type="text"
                value={family.email || 'Belum tercatat'}
                id="ppdb-email"
                aria-describedby="email-help"
                readOnly
              />
            )}
            <small id="email-help">
              {part === 'guardian'
                ? 'Gunakan email yang aktif untuk pemulihan PIN. Periksa ejaannya sebelum menyimpan.'
                : 'Hubungi panitia jika email pemulihan perlu diperbarui.'}
            </small>
          </div>
        </>
      )}
    </div>
  )
}

export function FamilySummary({ family, track }: { family: Family; track: Track }) {
  return (
    <dl className="spmb-details">
      {[
        ['Jalur', tracks[track]],
        ['Calon murid', family.child_name],
        ['Tempat, tanggal lahir', family.birth_place + ', ' + dateText(family.birth_date)],
        ['Jenis kelamin', family.gender === 'L' ? 'Laki-laki' : 'Perempuan'],
        ['Domisili', family.address],
        ['Orang tua atau wali', family.guardian_name + ' (' + family.relationship + ')'],
        ['Telepon', family.phone.startsWith('62') ? '+' + family.phone : family.phone],
        ['Email wali', family.email || 'Belum tercatat'],
      ].map(([label, text]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  )
}
