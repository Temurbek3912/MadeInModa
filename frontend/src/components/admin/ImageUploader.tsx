'use client'
import { useRef, useState, useCallback } from 'react'
import SafeImage from '@/components/ui/SafeImage'
import { uploadImage, ImageUploadError, type UploadedImage } from '@/core/services/ImageUploadService'

interface Props {
  images: UploadedImage[]
  onChange: (images: UploadedImage[]) => void
  maxImages?: number
}

/**
 * Загрузка фото с телефона или компьютера — клик открывает системный
 * выбор файлов (на телефоне это даёт выбор "Камера" / "Галерея" автоматически),
 * либо можно перетащить файлы (drag & drop) на десктопе.
 *
 * Кнопки удаления/выбора главного фото ВСЕГДА видны (не только при hover) —
 * на сенсорном экране телефона hover-состояния не существует, и скрытые
 * по умолчанию кнопки управления были бы недоступны сотруднику на складе.
 */
export default function ImageUploader({ images, onChange, maxImages = 8 }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canAddMore = images.length < maxImages

  const handleFiles = useCallback(async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    setError(null)
    setIsUploading(true)

    const files = Array.from(fileList).slice(0, maxImages - images.length)
    const uploaded: UploadedImage[] = []

    for (const file of files) {
      try {
        const img = await uploadImage(file)
        uploaded.push(img)
      } catch (err) {
        const message = err instanceof ImageUploadError ? err.message : 'Не удалось загрузить одно из фото'
        setError(message)
      }
    }

    if (uploaded.length > 0) onChange([...images, ...uploaded])
    setIsUploading(false)
  }, [images, maxImages, onChange])

  function removeImage(index: number) {
    onChange(images.filter((_, i) => i !== index))
  }

  function makePrimary(index: number) {
    if (index === 0) return
    const reordered = [...images]
    const [item] = reordered.splice(index, 1)
    reordered.unshift(item)
    onChange(reordered)
  }

  return (
    <div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {images.map((img, i) => (
          <div key={i} className="relative aspect-[3/4] rounded-lg overflow-hidden border-2 border-[#E8E8E8]">
            <SafeImage src={img.url} alt={img.alt} fill sizes="(max-width: 640px) 33vw, 25vw" className="object-cover" />

            {i === 0 && (
              <span className="absolute top-1.5 left-1.5 bg-[#0A0A0A] text-white text-xs font-medium px-2 py-1 rounded-md">Главное</span>
            )}

            {/* Кнопки всегда видны — критично для использования на телефоне */}
            <div className="absolute top-1.5 right-1.5 flex gap-1.5">
              {i !== 0 && (
                <button
                  type="button"
                  onClick={() => makePrimary(i)}
                  title="Сделать главным фото"
                  className="w-8 h-8 bg-white/95 rounded-full flex items-center justify-center text-base shadow-sm active:scale-90 transition-transform"
                >★</button>
              )}
              <button
                type="button"
                onClick={() => removeImage(i)}
                title="Удалить фото"
                className="w-8 h-8 bg-white/95 rounded-full flex items-center justify-center text-lg text-red-600 shadow-sm active:scale-90 transition-transform"
              >×</button>
            </div>
          </div>
        ))}

        {canAddMore && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              handleFiles(e.dataTransfer.files)
            }}
            disabled={isUploading}
            className={`aspect-[3/4] rounded-lg border-2 border-dashed transition-colors flex flex-col items-center justify-center gap-2
              ${isDragging ? 'border-[#0A0A0A] bg-[#F7F7F7]' : 'border-[#E8E8E8] hover:border-[#0A0A0A]'}
              ${isUploading ? 'opacity-50 cursor-wait' : 'text-[#767676] hover:text-[#0A0A0A]'}`}
          >
            {isUploading ? (
              <span className="text-sm font-medium">Загрузка...</span>
            ) : (
              <>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                <span className="text-sm font-medium text-center px-2">Добавить фото</span>
              </>
            )}
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }}
      />

      {error && (
        <p className="mt-3 text-sm text-red-600 bg-red-50 rounded-lg px-4 py-2.5 border border-red-200">{error}</p>
      )}
      <p className="mt-3 text-sm text-[#767676]">
        Можно выбрать сразу несколько фото с телефона или компьютера, либо перетащить файлы.
        Первое фото — главное, его видят покупатели в каталоге.
      </p>
    </div>
  )
}
