'use client'

interface Props {
  title: string
  subtitle?: string
  onOpenMobileMenu?: () => void
}

export default function AdminTopbar({ title, subtitle, onOpenMobileMenu }: Props) {
  return (
    <div className="bg-white border-b border-[#E8E8E8] px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between sticky top-0 z-20 gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden flex-shrink-0 w-10 h-10 flex items-center justify-center text-[#0A0A0A] -ml-1"
            aria-label="Открыть меню"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-[#0A0A0A] truncate">{title}</h1>
          <p className="text-sm text-[#767676] truncate hidden sm:block">{subtitle}</p>
        </div>
      </div>
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="flex-shrink-0 text-sm text-[#767676] border border-[#E8E8E8] rounded-md px-3 py-2 hover:border-[#0A0A0A] hover:text-[#0A0A0A] transition-colors whitespace-nowrap"
      >
        ↗ Сайт
      </a>
    </div>
  )
}
