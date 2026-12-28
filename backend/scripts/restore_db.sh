#!/bin/sh
set -eu

# Восстановление из дампа, сделанного backup_db.sh.
#
# Использование (с хоста, где запущен docker compose):
#   docker compose exec -T postgres sh /restore_db.sh /backups/moda_2026-08-02_03-00-00.sql.gz
#
# ВНИМАНИЕ: это ЗАМЕНЯЕТ текущую базу данными из дампа. Перед восстановлением
# на реально работающем сервере сначала сделайте свежий бэкап текущего
# состояния (на случай, если восстановление понадобится отменить).

if [ $# -ne 1 ]; then
  echo "Использование: $0 /backups/moda_ГГГГ-ММ-ДД_ЧЧ-ММ-СС.sql.gz" >&2
  exit 1
fi

DUMP_FILE="$1"

if [ ! -f "${DUMP_FILE}" ]; then
  echo "Файл не найден: ${DUMP_FILE}" >&2
  exit 1
fi

echo "Восстанавливаю ${DUMP_FILE} в базу ${POSTGRES_DB}..."
echo "Это удалит и пересоздаст все таблицы текущей базы. Продолжить? (yes/нет)"
read -r CONFIRM
if [ "${CONFIRM}" != "yes" ]; then
  echo "Отменено."
  exit 1
fi

gunzip -c "${DUMP_FILE}" | PGPASSWORD="${POSTGRES_PASSWORD}" psql -h postgres -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"

echo "Готово. Проверьте сайт и логи backend перед тем, как считать восстановление завершённым."
