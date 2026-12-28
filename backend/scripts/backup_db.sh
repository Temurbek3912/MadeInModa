#!/bin/sh
set -eu

# 2026-08-02: раньше резервного копирования БД не было вообще — ни
# скрипта, ни упоминания в документации. Потеря сервера = потеря ВСЕХ
# заказов и покупателей безвозвратно. Этот скрипт запускается как
# отдельный сервис в docker-compose.yml (см. backup-сервис) и работает
# бесконечным циклом: раз в BACKUP_INTERVAL_SECONDS делает pg_dump,
# сжимает gzip'ом, складывает в volume moda_backups, удаляет дампы
# старше BACKUP_RETENTION_DAYS дней.
#
# Это НЕ замена offsite-копии (см. DOCKER.md — рекомендация выгружать
# файлы из /backups куда-то ещё, например rclone на бесплатный облачный
# диск раз в неделю) — если сгорит весь сервер целиком вместе с диском,
# эта папка тоже пропадёт. Но без этого скрипта не было вообще никакой
# защиты даже от банальной человеческой ошибки (уронили таблицу,
# перепутали команду) — теперь есть от чего откатиться.

RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
INTERVAL_SECONDS="${BACKUP_INTERVAL_SECONDS:-86400}"
BACKUP_DIR="/backups"

echo "[backup] запущен: интервал ${INTERVAL_SECONDS}с, хранить ${RETENTION_DAYS} дней"

while true; do
  TIMESTAMP=$(date +%Y-%m-%d_%H-%M-%S)
  FILE="${BACKUP_DIR}/moda_${TIMESTAMP}.sql.gz"

  echo "[backup] $(date -u +%Y-%m-%dT%H:%M:%SZ): начинаю дамп -> ${FILE}"

  if PGPASSWORD="${POSTGRES_PASSWORD}" pg_dump -h postgres -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --no-owner --no-acl | gzip > "${FILE}.tmp"; then
    mv "${FILE}.tmp" "${FILE}"
    SIZE=$(du -h "${FILE}" | cut -f1)
    echo "[backup] $(date -u +%Y-%m-%dT%H:%M:%SZ): готово (${SIZE})"
  else
    echo "[backup] $(date -u +%Y-%m-%dT%H:%M:%SZ): ОШИБКА дампа, файл не сохранён" >&2
    rm -f "${FILE}.tmp"
  fi

  DELETED=$(find "${BACKUP_DIR}" -name "moda_*.sql.gz" -mtime "+${RETENTION_DAYS}" -print -delete | wc -l)
  if [ "${DELETED}" -gt 0 ]; then
    echo "[backup] удалено старых дампов (старше ${RETENTION_DAYS} дн.): ${DELETED}"
  fi

  sleep "${INTERVAL_SECONDS}"
done
