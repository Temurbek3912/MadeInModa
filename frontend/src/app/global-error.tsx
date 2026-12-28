'use client'

interface Props {
  error: Error & { digest?: string }
  reset: () => void
}

/**
 * Ловит ошибки, произошедшие ВЫШЕ [locale]/error.tsx — то есть в самом
 * корневом layout (app/layout.tsx). Такое встречается редко, но без этого
 * файла подобная ошибка обходит вообще любую границу и даёт полностью
 * пустой экран без <html>/<body> вообще. Next.js требует, чтобы этот файл
 * сам рендерил <html>/<body> — он заменяет корневой layout целиком.
 */
export default function GlobalError({ reset }: Props) {
  return (
    <html lang="ru">
      <body>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: 'system-ui, sans-serif' }}>
          <div style={{ textAlign: 'center', maxWidth: 420 }}>
            <h1 style={{ fontSize: 22, marginBottom: 12 }}>Сайт временно недоступен</h1>
            <p style={{ fontSize: 14, color: '#767676', marginBottom: 24 }}>
              Попробуйте обновить страницу через минуту.
            </p>
            <button
              onClick={reset}
              style={{ background: '#0A0A0A', color: '#fff', padding: '12px 24px', borderRadius: 6, border: 'none', fontSize: 14, cursor: 'pointer' }}
            >
              Попробовать снова
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
