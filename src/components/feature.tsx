'use client'

import Image from '@/components/site-image'
import Link from '@/components/site-link'
import { useSlideshow } from './use-slideshow'
import { Compass } from 'lucide-react'
import { photo } from '@/lib/format'
import { AccreditationSeal } from './accreditation'
import { useSwipe } from './use-swipe'
import { HomeMotion } from './motion'

type HeroProps = {
  interval: number
  rating: string
  year: number
  name: string
  greeting: string
  lead: string
  button: string
  slides: { image: string; alt: string }[]
}

export function Hero({ rating, year, name, greeting, lead, button, slides, interval }: HeroProps) {
  const words = name.trim().split(/\s+/)
  const ending = words.pop()
  const { index, ready, section, loaded, failed, move } = useSlideshow<HTMLElement>(slides.length, interval)
  const swipe = useSwipe(move)
  return (
    <>
      <HomeMotion ready={ready} />
      <section ref={section} className="hero" aria-label="Sorotan sekolah" {...swipe}>
        <div className="hero-art" aria-live="off" data-count={slides.length} data-seconds={interval}>
          {slides.map(
            (s, i) =>
              (ready || i === 0 || i === index) && (
                <div
                  className={'hero-picture picture-' + s.image + (i === index ? ' current' : '')}
                  aria-hidden={i !== index}
                  key={s.image}
                >
                  <Image
                    src={photo(s.image)}
                    fill
                    quality={i === 0 ? 85 : 75}
                    sizes="(max-width:740px) and (max-resolution:1.25dppx) 156vw, (max-width:740px) 94vw, (max-width:1100px) 1140px, 83vw"
                    alt={s.alt}
                    onLoad={() => loaded(i)}
                    onError={() => failed(i)}
                    {...(i === 0
                      ? { preload: true, fetchPriority: 'high' as const }
                      : { loading: 'eager' as const, fetchPriority: 'low' as const })}
                  />
                </div>
              ),
          )}
          <div className="hero-blend" />
        </div>
        <div className="wrap hero-body">
          <div className="hero-content">
            <div className="hero-text">
              <div className="welcome">{greeting}</div>
              <h1>
                {words.join(' ')} <span>{ending}</span>
              </h1>
              <p>{lead}</p>
            </div>
            <div className="hero-actions">
              <Link className="btn primary" href="/profil">
                <Compass size={20} />
                {button}
              </Link>
            </div>
          </div>
          <AccreditationSeal rating={rating} year={year} />
        </div>
      </section>
    </>
  )
}
