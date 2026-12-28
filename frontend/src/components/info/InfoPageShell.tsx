import type { ReactNode } from 'react'

interface Props {
  eyebrow: string
  title: string
  children: ReactNode
}

/**
 * Общая «оболочка» для статичных информационных страниц (оплата, доставка,
 * возврат, размерная сетка) — те же eyebrow/заголовок-serif, что и на
 * /about, чтобы не создавать визуально отдельный стиль для 4 страниц,
 * которые больше никогда не понадобится усложнять.
 */
export default function InfoPageShell({ eyebrow, title, children }: Props) {
  return (
    <div className="min-h-screen bg-[var(--white)]">
      <div className="wrapper py-16 md:py-24">
        <div className="mb-12 max-w-2xl">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-6 h-px bg-[var(--gold)]" />
            <span className="text-2xs font-medium tracking-widest uppercase text-[var(--gold-text)]">{eyebrow}</span>
          </div>
          <h1 className="font-serif text-4xl md:text-5xl font-normal text-[var(--black)]">{title}</h1>
        </div>
        <div className="max-w-2xl space-y-10">{children}</div>
      </div>
    </div>
  )
}
