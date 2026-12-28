import type { Metadata } from 'next'
import AccountPageClient from './AccountPageClient'

export const metadata: Metadata = {
  title: 'Личный кабинет',
  robots: { index: false, follow: false },
}

export default function AccountPage() {
  return <AccountPageClient />
}
