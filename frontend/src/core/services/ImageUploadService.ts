/**
 * ──────────────────────────────────────────────────────────────────
 *  ЗАГРУЗКА ФОТО ТОВАРА — через FastAPI backend
 * ──────────────────────────────────────────────────────────────────
 *
 * Раньше: файл конвертировался в base64 data URL и хранился прямо в
 * localStorage вместе с товаром (ограничение ~5-10 МБ на домен).
 *
 * Теперь: `POST /images/upload` (multipart/form-data) — backend сам
 * валидирует тип/размер, декодирует через Pillow (`Image.verify()` —
 * настоящая проверка содержимого, не только MIME-заголовка), пересобирает
 * в JPEG (что уничтожает любую потенциальную полезную нагрузку в исходных
 * байтах) и генерирует несколько размеров (400/800/1200px, JPEG И WebP —
 * волна 3 backend, п.C.3) — возвращает `srcset` в дополнение к
 * `url`/`width`/`height`, для `<img srcset>` на карточках/каталоге.
 *
 * Сигнатура (`File → Promise<UploadedImage>`) не изменилась — компоненты
 * (`ProductFormModal`) не потребовали правок, ровно как и было задумано.
 */

import { httpClient } from '@/core/repositories/api/httpClient'

export interface ImageSrcsetEntry {
  width: number
  url: string
  urlWebp: string
}

export interface UploadedImage {
  url: string
  alt: string
  width: number
  height: number
  srcset?: ImageSrcsetEntry[]
}

export class ImageUploadError extends Error {}

function validateFile(file: File): void {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) {
    throw new ImageUploadError('Поддерживаются только файлы JPG, PNG и WEBP')
  }
  const maxSizeBytes = 15 * 1024 * 1024 // 15 МБ — синхронизировано с backend (_MAX_INPUT_BYTES)
  if (file.size > maxSizeBytes) {
    throw new ImageUploadError('Файл слишком большой (максимум 15 МБ)')
  }
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  validateFile(file)

  const formData = new FormData()
  formData.append('file', file, file.name)

  try {
    return await httpClient<UploadedImage>('/images/upload', {
      method: 'POST',
      body: formData,
    })
  } catch (err) {
    throw new ImageUploadError(err instanceof Error ? err.message : 'Не удалось загрузить изображение')
  }
}

export async function uploadMultipleImages(files: File[]): Promise<UploadedImage[]> {
  const results: UploadedImage[] = []
  for (const file of files) {
    results.push(await uploadImage(file))
  }
  return results
}
