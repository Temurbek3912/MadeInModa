"""
Точка входа RQ worker-процесса (волна 3, п.C.1 техаудита от 2026-07-06).

Запуск:
    python -m app.worker
    # или напрямую через RQ CLI:
    rq worker default --url "$REDIS_URL"

В `docker-compose.yml` — отдельный сервис `worker`, тот же образ, что и
`api`, другая команда запуска. Масштабируется независимо от `api`
(добавить реплики `worker`, если очередь начнёт расти быстрее, чем
разгребается — не требует менять код, только `docker-compose up --scale`).
"""

from rq import Worker

from app.core.logging_config import configure_logging, logger
from app.core.queue import redis_conn, task_queue

if __name__ == "__main__":
    configure_logging()
    logger.info("worker_starting", extra={"queue": task_queue.name})
    worker = Worker([task_queue], connection=redis_conn)
    worker.work()
