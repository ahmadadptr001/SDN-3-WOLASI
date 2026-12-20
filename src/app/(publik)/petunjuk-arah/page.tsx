import { publicMetadata } from '@/lib/metadata'
import { getSite } from '@/lib/supabase'
import { Directions } from '@/components/directions'
import 'leaflet/dist/leaflet.css'
import './map.css'

export function generateMetadata() {
  return publicMetadata('petunjuk-arah', 'Petunjuk Arah')
}

export default async function DirectionsPage() {
  const { school } = await getSite()
  const { name, latitude, longitude } = school
  return (
    <Directions
      name={name}
      address={school.address + ', ' + school.region}
      latitude={latitude}
      longitude={longitude}
      phone={school.phone}
      logo={school.logo}
    />
  )
}
