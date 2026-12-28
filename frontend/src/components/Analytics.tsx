'use client'
import Script from 'next/script'
import { useCookieConsent } from '@/hooks/useCookieConsent'

/**
 * Фаза 2 бэклога, п.9 (2026-07): бесплатная аналитика (Google Analytics 4 +
 * Яндекс.Метрика — оба бесплатны без ограничений на такой объём трафика).
 * Не платный сервис, не новая инфраструктура — просто два скрипта.
 *
 * ID задаются в .env.local (NEXT_PUBLIC_GA_MEASUREMENT_ID /
 * NEXT_PUBLIC_YANDEX_METRIKA_ID) — если не заданы, соответствующий блок
 * просто не рендерится, сайт продолжает работать как раньше. Задаются
 * один раз при развёртывании (см. .env.local.example) — не то, что
 * владельцу магазина нужно трогать день в день.
 *
 * 2026-08-02: раньше грузилось безусловно, как только заданы ID — без
 * баннера согласия (см. CookieConsentBanner.tsx). Теперь ждём явного
 * согласия; если человек откажется или ещё не решил — скрипты не грузятся.
 */
export default function Analytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  const ymId = process.env.NEXT_PUBLIC_YANDEX_METRIKA_ID
  const { consent } = useCookieConsent()

  if (consent !== 'accepted') return null

  return (
    <>
      {gaId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${gaId}');
            `}
          </Script>
        </>
      )}

      {ymId && (
        <Script id="yandex-metrika-init" strategy="afterInteractive">
          {`
            (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
            m[i].l=1*new Date();
            for (var j = 0; j < document.scripts.length; j++) {if (document.scripts[j].src === r) { return; }}
            k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
            (window, document, "script", "https://mc.yandex.ru/metrika/tag.js", "ym");

            ym(${ymId}, "init", {
              clickmap: true,
              trackLinks: true,
              accurateTrackBounce: true,
              webvisor: true
            });
          `}
        </Script>
      )}
    </>
  )
}
