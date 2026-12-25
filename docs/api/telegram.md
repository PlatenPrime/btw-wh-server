# API ручной отправки в Telegram

Модуль принимает текст и ключ назначения и отправляет сообщение в заранее известный чат или пользователю. Chat id и telegram id с клиента не принимаются.

## Эндпоинты

### GET `/api/telegram/destinations`

Список доступных назначений для селекта.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос:** без тела.

**Ответ 200:**

```
{
  message: string,
  data: Array<{
    key: "platen" | "defs" | "analytics" | "warehouse" | "kasa" | "user",
    title: string,
    requiresUsername: boolean
  }>
}
```

`requiresUsername` истинно только для `user`.

**Ошибки:** 401, 403, 500.

---

### POST `/api/telegram/send`

Отправка текста в выбранное назначение. Текст длиннее лимита Telegram режется на несколько сообщений.

**Доступ:** checkAuth + checkRoles(ADMIN).

**Запрос body:**

- `destination`: `"platen"` | `"defs"` | `"analytics"` | `"warehouse"` | `"kasa"` | `"user"`
- `message`: непустая строка, максимум 20000 символов
- `username`: обязателен только при `destination: "user"`; для остальных ключей поле недопустимо

**Ответ 200:**

```
{
  message: string,
  data: {
    destination: string,
    chunkCount: number,
    username?: string
  }
}
```

`username` возвращается только для `destination: "user"`.

**Ошибки:** 400 (валидация или у пользователя нет telegram), 401, 403, 404 (пользователь с таким username не найден), 500.
