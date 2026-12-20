import NextImage, { type ImageProps } from 'next/image'

// Gambar unggahan sudah dikompresi di server. Hindari salinan tetap dari konten yang dapat ditarik.
export default function SiteImage({ src, alt, ...props }: ImageProps) {
  return (
    <NextImage
      src={src}
      alt={alt}
      {...props}
      unoptimized={(typeof src === 'string' && src.startsWith('/media/')) || props.unoptimized}
    />
  )
}
