import { notFound } from 'next/navigation'
import { SUPPORTED_LOCALES, type Locale } from '@/core/domain'
import Header from '@/components/layout/Header'
import Footer from '@/components/layout/Footer'
import CartDrawer from '@/components/layout/CartDrawer'
import ContactButton from '@/components/ContactButton'
import Analytics from '@/components/Analytics'
import CookieConsentBanner from '@/components/CookieConsentBanner'
import SeasonalDecor from '@/components/theme/SeasonalDecor'
import MusicPlayer from '@/components/theme/MusicPlayer'
import { DecorProvider } from '@/components/theme/decor/DecorProvider'
import FooterDecor from '@/components/theme/decor/FooterDecor'
import HtmlLang from '@/components/layout/HtmlLang'

export function generateStaticParams() {
  return SUPPORTED_LOCALES.map((locale) => ({ locale }))
}

interface Props {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params
  if (!SUPPORTED_LOCALES.includes(locale as Locale)) {
    notFound()
  }

  return (
    <DecorProvider>
      {/* 31.10.2026: `<html lang>` в разметке от сервера всегда `ru` (корневой layout не знает языка страницы),
          поэтому язык выставляется здесь: скрипт срабатывает при разборе страницы (до гидратации — для читалок
          и автоперевода), `HtmlLang` обновляет его при переходе между языками. `locale` уже проверен выше
          по списку SUPPORTED_LOCALES, в скрипт попадает только одно из трёх значений. */}
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(locale)}` }} />
      <HtmlLang locale={locale as Locale} />
      <Header />
      <main>{children}</main>
      <FooterDecor />
      <Footer />
      <CartDrawer />
      <ContactButton />
      <Analytics />
      <CookieConsentBanner />
      <SeasonalDecor />
      <MusicPlayer />
    </DecorProvider>
  )
}
