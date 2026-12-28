'use client'
import { useLocale } from '@/hooks/useLocale'
import { useStores } from '@/hooks/useStores'

export default function StoresPageClient() {
  const locale = useLocale()
  const { data: stores, isLoading } = useStores(locale)

  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-16">
        <div className="mb-12">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-6 h-px bg-[var(--gold)]" />
            <span className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)]">
              {locale === 'ru' ? 'Фергана, Узбекистан' : locale === 'uz' ? 'Farg\'ona, O\'zbekiston' : 'Fergana, Uzbekistan'}
            </span>
          </div>
          <h1 className="font-serif text-4xl font-normal">
            {locale === 'ru' ? 'Наши магазины' : locale === 'uz' ? 'Bizning do\'konlar' : 'Our Stores'}
          </h1>
        </div>

        {isLoading ? (
          <div className="grid md:grid-cols-2 gap-8">
            {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-72 skeleton" />)}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-8">
            {stores?.map((store, i) => (
              <div key={store.id} className="border border-[var(--gray-border)] p-10 relative overflow-hidden">
                <span className="absolute top-4 right-6 font-serif text-9xl text-[var(--gray-border)] leading-none select-none">0{i + 1}</span>
                <div className="relative z-10">
                  <p className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)] mb-4">Made in Moda</p>
                  <h2 className="font-serif text-3xl font-normal mb-4">{store.name}</h2>
                  <p className="text-sm text-[var(--gray)] mb-1">{store.city}</p>
                  <p className="text-sm text-[var(--gray)] mb-6">{store.address}</p>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-xs">{store.hours}</span>
                  </div>
                  <a href={`tel:${store.phone}`} className="block text-xs text-[var(--black)] hover:text-[var(--rose-text)] transition-colors">{store.phone}</a>
                  {store.contactPerson && (
                    <p className="text-2xs text-[var(--gray)] mb-8">{store.contactPerson}</p>
                  )}
                  <a
                    href={`https://maps.google.com/?q=${store.lat},${store.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline py-3 px-6 text-xs"
                  >
                    {locale === 'ru' ? 'Как добраться' : locale === 'uz' ? 'Yo\'nalish' : 'Get Directions'}
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
