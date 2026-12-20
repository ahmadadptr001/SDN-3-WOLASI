import Image from '@/components/site-image'
import { ChevronDown } from 'lucide-react'
import { photo } from '@/lib/format'
import type { School, Site } from '@/lib/schema'

import { welcomeContent } from '@/lib/welcome'

export function PrincipalLetter({ school, team }: { school: School; team: Site['team'] }) {
  const { name, example, picture, paragraphs, fold, isDraft } = welcomeContent(school, team)
  return (
    <section className="principal-letter" id="sambutan" aria-labelledby="principal-title">
      <figure className="principal-card">
        {picture ? (
          <div className="principal-portrait">
            <Image
              src={photo(picture)}
              alt={example ? 'Ilustrasi kepala sekolah' : name || 'Kepala sekolah'}
              fill
              quality={85}
              sizes="(max-width: 740px) 230px, (max-width:1050px) 24vw, 290px"
              fetchPriority="low"
            />
          </div>
        ) : (
          <Image
            className="principal-crest"
            src={photo(school.logo || 'tut-wuri')}
            alt=""
            width={96}
            height={96}
          />
        )}
        <figcaption>
          <strong>{name || 'Kepala Sekolah'}</strong>
          <span>{name ? 'Kepala Sekolah' : school.name}</span>
        </figcaption>
      </figure>
      <div className="letter-body">
        <h2 id="principal-title">Sambutan Kepala Sekolah</h2>
        {paragraphs.slice(0, fold).map((p, i) => (
          <p key={i} className={i === 0 && fold === 2 ? 'salutation' : undefined}>
            {p}
          </p>
        ))}
        {paragraphs.length > fold && (
          <details>
            <summary>
              <span className="read-letter">Baca sambutan lengkap</span>
              <span className="fold-letter">Ringkas sambutan</span>
              <ChevronDown size={17} />
            </summary>
            <div>
              {paragraphs.slice(fold).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </details>
        )}
        {isDraft && !example && <small className="letter-note">Draf sambutan untuk ditinjau.</small>}
      </div>
    </section>
  )
}
