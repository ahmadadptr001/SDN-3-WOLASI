import { z } from 'zod'
import { topics } from './topics'

const text = z.string().trim().min(1)
const count = z.number().int().nonnegative()
const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const url = z.url({ protocol: /^https$/ })
const schoolSchema = z.object({
  npsn: z.literal('40402013'),
  name: text,
  tagline: text,
  intro: text,
  address: text,
  region: text,
  email: z.email(),
  phone: z.string().regex(/^[0-9+ -]+$/),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accreditation: text,
  accreditation_year: count,
  land_sqm: count,
  semester: text,
  students: z.array(count).length(6),
  groups: z.array(count).length(6),
  teachers: count,
  staff: count,
  certified: count,
  graduates: count,
  classrooms: count,
  school_type: text.default('Sekolah dasar negeri'),
  authority: text.default('Pemerintah Daerah'),
  founding_year: count.default(1977),
  logo: id.nullable().default(null),
  principal_image: id.nullable().default(null),
  show_welcome: z.boolean().default(true),
  principal_name: z.string().nullish(),
  welcome_message: z.string().nullish(),
  schedule: text,
  curriculum: text,
  admission_url: url.nullable(),
  admission_note: text.nullable(),
})

const facilitySchema = z.object({
  slug: id,
  title: text,
  image: id,
  intro: text,
  body: z.array(text).min(1),
  metric: text,
  icon: z.enum(['books', 'monitor', 'class', 'tree', 'wifi']),
})
const gallerySchema = z.object({
  image: id,
  title: text,
  category: text,
  alt: text,
  is_illustration: z.boolean().default(true),
})
const postSchema = z.object({
  slug: id,
  title: text,
  image: id,
  category: text,
  date: z.iso.date(),
  excerpt: text,
  body: z.array(text).min(1),
  sources: z.array(z.tuple([text, url])),
})
const workSchema = postSchema.omit({ sources: true }).extend({
  date: z.iso.date().nullable(),
  creator: text,
  creator_type: z.enum(['Murid', 'Guru', 'Sekolah']),
  url: url.nullable(),
  attachment: id.nullable(),
  is_example: z.boolean(),
})
const teamSchema = z.object({ name: text, role: text, image: id.nullable() })

export const siteSchema = z.object({
  school: schoolSchema,
  facilities: z.array(facilitySchema),
  gallery: z.array(gallerySchema),
  posts: z.array(postSchema),
  works: z.array(workSchema).default([]),
  pages: z.record(id, z.record(z.string(), z.unknown())).default({}),
  team: z.array(teamSchema),
  accreditations: z.array(
    z.object({
      year: count,
      decree: text,
      rating: text,
      score: count.nullable(),
      issued_on: z.iso.date().nullable(),
      valid_until: z.iso.date().nullable(),
    }),
  ),
})

export type Site = z.infer<typeof siteSchema>
export type School = Site['school']
export type Facility = Site['facilities'][number]
export type Work = Site['works'][number]
export type Photo = Site['gallery'][number]
export type Article = Site['posts'][number]

export const questionSchema = z.object({
  name: text
    .min(2)
    .max(80)
    .regex(/^[^<>\r\n]+$/),
  email: z.string().trim().toLowerCase().pipe(z.email().max(200)),
  topic: z.enum(topics),
  message: text
    .min(15)
    .max(1500)
    .refine((s) => !/\d{16,}/.test(s)),
  consent: z.literal(true),
  website: z.literal(''),
})
