import Link from 'next/link'

/**
 * Раньше не было своего not-found.tsx — notFound() (например, для
 * несуществующей категории/товара) падал на дефолтную неоформленную
 * страницу Next.js вместо страницы сайта.
 *
 * Примечание: not-found.tsx (в отличие от error.tsx) не получает params
 * от сегмента — locale здесь достоверно взять неоткуда (сюда же попадают
 * и запросы без валидного /{locale} вовсе), поэтому текст сознательно
 * дан на трёх языках сразу, без выбора одного.
 */
export default function LocaleNotFound() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <p className="text-2xs tracking-widest uppercase text-[var(--gold-text)] mb-3">404</p>
        <h1 className="font-serif text-2xl mb-3 text-[var(--black)]">
          Страница не найдена · Sahifa topilmadi · Page not found
        </h1>
        <p className="text-sm text-[var(--gray)] mb-8">
          Возможно, ссылка устарела или товар был удалён.
        </p>
        <Link href="/" className="btn-black">На главную · Bosh sahifaga · Home</Link>
      </div>
    </div>
  )
}
