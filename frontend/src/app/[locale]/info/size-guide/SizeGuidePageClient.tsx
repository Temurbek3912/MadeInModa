'use client'
import { useLocale } from '@/hooks/useLocale'
import InfoPageShell from '@/components/info/InfoPageShell'

const CLOTHING_ROWS = [
  { ru: '40', letter: 'XS', eu: '38', us: '4' },
  { ru: '42', letter: 'S', eu: '40', us: '6' },
  { ru: '44', letter: 'M', eu: '42', us: '8' },
  { ru: '46', letter: 'L', eu: '44', us: '10' },
  { ru: '48', letter: 'XL', eu: '46', us: '12' },
  { ru: '50', letter: 'XXL', eu: '48', us: '14' },
  { ru: '52', letter: 'XXXL', eu: '50', us: '16' },
]

const SHOE_ROWS = [
  { ru: '35', eu: '35', us: '5' },
  { ru: '36', eu: '36', us: '6' },
  { ru: '37', eu: '37', us: '6.5' },
  { ru: '38', eu: '38', us: '7.5' },
  { ru: '39', eu: '39', us: '8.5' },
  { ru: '40', eu: '40', us: '9' },
  { ru: '41', eu: '41', us: '10' },
]

function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto border border-[var(--gray-border)]">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-[var(--gray-border)] bg-[var(--cream)]">
            {head.map(h => (
              <th key={h} className="px-4 py-3 text-left font-medium tracking-wider uppercase text-2xs text-[var(--gray)]">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-[var(--gray-border)] last:border-0">
              {row.map((cell, j) => (
                <td key={j} className="px-4 py-3">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function SizeGuidePageClient() {
  const locale = useLocale()

  const copy = {
    ru: {
      eyebrow: 'Покупателям',
      title: 'Таблица размеров',
      clothingTitle: 'Размеры одежды',
      shoesTitle: 'Размеры обуви',
      note: 'Соответствие размеров ориентировочное и может немного отличаться в зависимости от бренда и модели. Точные замеры (обхват груди/талии/бёдер) указаны в описании конкретного товара — если сомневаетесь, уточните у менеджера перед заказом.',
    },
    uz: {
      eyebrow: 'Xaridorlar uchun',
      title: "O'lcham jadvali",
      clothingTitle: "Kiyim o'lchamlari",
      shoesTitle: "Poyabzal o'lchamlari",
      note: "O'lchamlar taxminiy va brend/modelga qarab biroz farq qilishi mumkin. Aniq o'lchamlar (ko'krak/bel/son) mahsulot tavsifida ko'rsatilgan — shubhangiz bo'lsa, buyurtmadan oldin menejerdan so'rang.",
    },
    en: {
      eyebrow: 'Shopping',
      title: 'Size Guide',
      clothingTitle: 'Clothing Sizes',
      shoesTitle: 'Shoe Sizes',
      note: 'Size conversions are approximate and may vary slightly by brand and style. Exact measurements (bust/waist/hips) are listed in each product description — if unsure, ask our manager before ordering.',
    },
  }[locale]

  return (
    <InfoPageShell eyebrow={copy.eyebrow} title={copy.title}>
      <div>
        <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-4">{copy.clothingTitle}</h2>
        <Table
          head={['RU', locale === 'en' ? 'Letter' : 'Буква', 'EU', 'US']}
          rows={CLOTHING_ROWS.map(r => [r.ru, r.letter, r.eu, r.us])}
        />
      </div>

      <div>
        <h2 className="font-serif text-2xl font-normal text-[var(--black)] mb-4">{copy.shoesTitle}</h2>
        <Table
          head={['RU', 'EU', 'US']}
          rows={SHOE_ROWS.map(r => [r.ru, r.eu, r.us])}
        />
      </div>

      <p className="text-xs text-[var(--gray)] leading-relaxed">{copy.note}</p>
    </InfoPageShell>
  )
}
