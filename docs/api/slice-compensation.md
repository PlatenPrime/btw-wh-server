# API Slice Compensation

Базовый путь: `/api/slice-compensation`

Роль: минимум **ADMIN**. JWT обязателен.

## POST `/run`

**410** `API_TASKS_MIGRATED`, kind `slice-compensation.run`. Запуск: [apitasks](apitasks.md). Params: `{ konkName }`. `air`, `balun` и `dojdevik` в union исключений компенсации: задача завершается с пустой статистикой, витрина не опрашивается.
