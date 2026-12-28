'use client'
import { useLocale } from '@/hooks/useLocale'
import { useStores } from '@/hooks/useStores'
import { useT } from '@/lib/i18n'

export default function StoresSection() {
  const locale = useLocale()
  const { data: stores } = useStores(locale)
  const t = useT(locale)

  if (!stores || stores.length === 0) return null

  return (
    <section className="py-16 bg-[var(--white)]">
      <div className="wrapper">

        <div className="flex items-end justify-between mb-10">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span className="w-6 h-px bg-[var(--gold)]" />
              <span className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)]">
                {locale === 'ru' ? 'Посетите нас' : locale === 'uz' ? 'Bizga tashrif buyuring' : 'Visit Us'}
              </span>
            </div>
            <h2 className="font-serif text-3xl md:text-4xl font-normal text-[var(--black)]">{t.home.ourStores}</h2>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {stores.map((store, i) => (
            <div key={store.id} className="border border-[var(--gray-border)] p-8 relative overflow-hidden group hover:border-[var(--black)] transition-colors duration-300">

              <span className="absolute top-4 right-6 font-serif text-8xl font-normal text-[var(--gray-border)] select-none leading-none">
                0{i + 1}
              </span>

              <div className="relative z-10">
                <div className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)] mb-3">
                  {locale === 'ru' ? `Магазин ${i + 1}` : locale === 'uz' ? `Do'kon ${i + 1}` : `Store ${i + 1}`}
                </div>

                <h3 className="font-serif text-2xl font-normal text-[var(--black)] mb-2">
                  {store.name}
                </h3>

                <p className="text-sm text-[var(--gray)] leading-relaxed mb-1">{store.city}</p>
                <p className="text-sm text-[var(--gray)] leading-relaxed mb-6">{store.address}</p>

                <div className="flex items-center gap-2 mb-6">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs font-medium text-[var(--black)]">
                    {locale === 'ru' ? 'Открыто' : locale === 'uz' ? 'Ochiq' : 'Open Now'}
                  </span>
                  <span className="text-xs text-[var(--gray)]">· {store.hours}</span>
                </div>

                <a href={`tel:${store.phone}`} className="flex items-center gap-2 text-xs text-[var(--black)] hover:text-[var(--rose-text)] transition-colors mb-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.99 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.9 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 8.91a16 16 0 0 0 5.99 5.99l1.07-1.07a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                  {store.phone}
                </a>
                {store.contactPerson && (
                  <p className="text-2xs text-[var(--gray)] mb-6">{store.contactPerson}</p>
                )}

                <a
                  href={`https://maps.google.com/?q=${store.lat},${store.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost text-[var(--black)]"
                >
                  {t.stores.directions}
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="ml-1">
                    <path d="m5 12h14M12 5l7 7-7 7"/>
                  </svg>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
