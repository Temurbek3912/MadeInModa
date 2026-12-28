import type { Metadata } from 'next'
import TrackPageClient from './TrackPageClient'

export const metadata: Metadata = {
  title: 'Отследить заказ',
  robots: { index: false, follow: false },
}

export default function TrackPage() {
  return <TrackPageClient />
}
