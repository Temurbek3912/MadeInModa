'use client'
import { Component, useState, useEffect, type ReactNode } from 'react'
import Image, { type ImageProps } from 'next/image'
import { resolveMediaUrl, BACKEND_ORIGIN } from '@/lib/media'

/**
 * 2026-08-28: раньше `<Image src={product.primaryImageUrl} />` вызывался
 * напрямую по всему проекту без защиты. Два разных случая давали
 * "пустую рамку вместо фото", о которой сообщил владелец:
 *
 *   1. У товара вообще нет изображений — `primaryImageUrl` в этом случае
 *      пустая строка (см. productMapper.ts: `sorted[0]?.url ?? ''`), а
 *      `next/image` с пустым `src` либо кидает ошибку в консоль, либо
 *      ничего не рендерит — визуально то же самое: пустая рамка.
 *   2. Изображение по URL реально недоступно (битая ссылка, файл исчез
 *      из volume и т.п.) — next/image показывает нативную иконку "битая
 *      картинка" браузера, что для премиального магазина не годится.
 *
 * SafeImage закрывает оба случая одним компонентом: пустой/undefined src
 * сразу показывает плейсхолдер, реальный src — показывает плейсхолдер по
 * `onError`. Используется ВЕЗДЕ, где раньше был "голый" `<Image>` для
 * товарных фото (ProductCard, страница товара, админка, корзина,
 * оформление заказа, подсказки поиска в шапке).
 *
 * Placeholder — не иконка "битой картинки" и не текст, а простая
 * SVG-вешалка в фирменных цветах (`--gray`/`--gray-light`) — уместно для
 * магазина одежды, не выглядит как техническая ошибка.
 *
 * 10.10.2026 — жалоба владельца (со скриншотами консоли): страница товара
 * падает целиком в экран "Что-то пошло не так" вместо просто сломанной
 * картинки. Причина НЕ в `onError` выше — тот ловит только сетевые сбои
 * загрузки УЖЕ отрендеренного `<img>`. Воспроизвёл вживую headless-браузером:
 * если хост картинки не указан в `images.remotePatterns` (next.config.js),
 * `next/image` не "тихо не грузит" её — он СИНХРОННО КИДАЕТ исключение
 * прямо во время рендера ("Invalid src prop ... hostname ... is not
 * configured"), и на сервере, и на клиенте. Это обычный JS-throw посреди
 * рендера компонента, `onError` для него физически не успевает сработать —
 * `onError` вызывается браузером ПОСЛЕ того, как `<img>` тег вообще попал в
 * DOM, а здесь он туда даже не доходит. React в таком случае поднимает
 * ошибку до ближайшего error boundary — ближайшим оказывался не этот
 * компонент, а целый `error.tsx` на уровне страницы, отсюда и падение всего
 * экрана из-за одной картинки. У владельца сейчас на скриншоте — старая
 * сборка с Unsplash-ссылками в демо-данных (`core/repositories/local/
 * storage/seedData.ts`), которые на его сети не резолвятся (тот же класс
 * проблемы, что уже был с фото в HeroSection 23.09 — см. CLAUDE.md). Но
 * сама уязвимость шире: ЛЮБОЙ будущий некорректный/неразрешённый URL
 * фото (опечатка в домене, забытый remotePatterns для нового хоста и т.п.)
 * уронит всю страницу точно так же, а не просто покажет плейсхолдер.
 * Фикс — `ImageErrorBoundary` ниже: обычный React error boundary класс,
 * оборачивающий именно `<Image>` (не весь SafeImage) — ловит ЛЮБОЙ
 * render-time throw из next/image, включая этот, и показывает тот же
 * плейсхолдер, не давая ошибке подняться выше одной карточки/фото. Не
 * дублирует список разрешённых хостов из next.config.js (это был бы риск
 * рассинхронизации) — ловит проблему на уровне самого React-дерева, какой
 * бы ни была точная причина throw.
 */
class ImageErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  componentDidCatch(error: unknown) {
    // eslint-disable-next-line no-console
    console.warn('SafeImage: next/image выбросил исключение при рендере, показан плейсхолдер.', error)
  }
  componentDidUpdate(prevProps: { onError: () => void }) {
    if (this.state.hasError) this.props.onError()
  }
  render() {
    if (this.state.hasError) return null
    return this.props.children
  }
}

type FillProps = Omit<ImageProps, 'src' | 'alt' | 'placeholder' | 'onError'> & {
  src: string | null | undefined
  alt: string
  /** Показать текст под иконкой (например, в админке "Нет фото") — по умолчанию без текста. */
  fallbackLabel?: string
  /**
   * Для декоративных/фоновых фото (например, hero-баннер главной страницы
   * поверх собственного градиентного фона) иконка-вешалка по центру
   * выглядела бы неуместно — просто ничего не рендерим, фон-градиент
   * секции остаётся виден сам по себе. По умолчанию false — для товарных
   * фото плейсхолдер-иконка как раз то, что нужно.
   */
  hideOnFail?: boolean
}

function HangerIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="34%"
      height="34%"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3.5a1.6 1.6 0 1 1 1.6 1.6" />
      <path d="M12 5.1v2.1" />
      <path d="M12 7.2 3.5 13a1.8 1.8 0 0 0 1 3.3h15a1.8 1.8 0 0 0 1-3.3L12 7.2z" />
      <path d="M7 16.3V18a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1.7" />
    </svg>
  )
}

export default function SafeImage({ src, alt, fallbackLabel, hideOnFail, className, ...rest }: FillProps) {
  const [failed, setFailed] = useState(false)

  // Новый src (напр. смена карточки в списке при виртуализации/переиспользовании
  // DOM-узла) должен снова дать шанс реальной картинке, а не залипать на
  // плейсхолдере от предыдущего товара.
  useEffect(() => setFailed(false), [src])

  const showPlaceholder = failed || !src

  if (showPlaceholder) {
    if (hideOnFail) return null
    return (
      <div className={`flex items-center justify-center bg-[var(--gray-light)] text-[var(--gray)] ${className ?? ''}`}>
        <HangerIcon />
        {fallbackLabel && <span className="sr-only">{fallbackLabel}</span>}
      </div>
    )
  }

  const resolvedSrc = resolveMediaUrl(src)

  /**
   * 16.10.2026 — НАСТОЯЩАЯ причина повторявшихся `/_next/image?url=http…
   * localhost:8000/media/….jpg → 400` в консоли владельца и старой жалобы
   * "загруженное фото не видно" (дважды "лечилась" симптоматически:
   * 29.09 — абсолютный host в БД, 10.10 — ErrorBoundary). Оптимизатор
   * `next/image` ходит за картинкой САМ, СЕРВЕРНЫМ запросом, и Next 16
   * категорически отказывается тянуть изображения с локальных/приватных
   * адресов (защита от SSRF): в логе сервера прямым текстом
   * "upstream image … hostname resolved to private IP ["127.0.0.1"] …
   * use images.dangerouslyAllowLocalIP". Backend в этом проекте — это
   * ВСЕГДА localhost (dev) или приватный адрес docker-сети (`backend`), то
   * есть оптимизатор НИКОГДА не мог отдать ни одно загруженное фото;
   * `onError` честно подставлял вешалку, и ошибка выглядела как "фото
   * недоступно", хотя файл лежал на месте и открывался напрямую.
   * Внутри Docker добавляется вторая причина: `localhost:8000` из
   * контейнера фронтенда — это сам контейнер фронтенда, а не backend.
   *
   * Решение: фото с backend `/media` не гонять через оптимизатор —
   * браузер грузит их напрямую (адрес `BACKEND_ORIGIN` он и так знает —
   * по нему же ходит API). Ничего не теряем: `ImageUploadService` ещё при
   * загрузке сам ужимает фото до 1200px / JPEG q82 (+ srcset-варианты), то
   * есть повторное сжатие в `next/image` избыточно. Флаг
   * `dangerouslyAllowLocalIP` сознательно НЕ включён — он бы ослабил
   * SSRF-защиту ради файлов, которым оптимизатор не нужен, и всё равно не
   * решил бы вторую (docker `localhost`) причину.
   * Внешние хосты (Unsplash, Cloudinary, Google-аватары) идут через
   * оптимизатор как раньше — там это работает и нужно.
   */
  const isBackendMedia = resolvedSrc.startsWith(`${BACKEND_ORIGIN}/media/`)

  return (
    <ImageErrorBoundary onError={() => setFailed(true)}>
      <Image
        src={resolvedSrc}
        alt={alt}
        className={className}
        unoptimized={isBackendMedia}
        onError={() => setFailed(true)}
        {...rest}
      />
    </ImageErrorBoundary>
  )
}
