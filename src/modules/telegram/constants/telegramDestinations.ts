export const TELEGRAM_DESTINATION_KEYS = [
  "platen",
  "defs",
  "analytics",
  "warehouse",
  "kasa",
  "user",
] as const;

export type TelegramDestination = (typeof TELEGRAM_DESTINATION_KEYS)[number];

export type TelegramChatDestination = Exclude<TelegramDestination, "user">;

export const TELEGRAM_CHAT_DESTINATION_KEYS = [
  "platen",
  "defs",
  "analytics",
  "warehouse",
  "kasa",
] as const satisfies ReadonlyArray<TelegramChatDestination>;

export const TELEGRAM_MANUAL_MESSAGE_MAX_CHARS = 20000;

export const TELEGRAM_HTML_DESTINATIONS: ReadonlySet<TelegramDestination> = new Set([
  "platen",
  "user",
]);

export type TelegramDestinationCatalogItem = {
  key: TelegramDestination;
  title: string;
  requiresUsername: boolean;
};

export const TELEGRAM_DESTINATION_CATALOG: ReadonlyArray<TelegramDestinationCatalogItem> = [
  { key: "platen", title: "Мне", requiresUsername: false },
  { key: "defs", title: "Дефициты", requiresUsername: false },
  { key: "analytics", title: "Аналитика", requiresUsername: false },
  { key: "warehouse", title: "Склад", requiresUsername: false },
  { key: "kasa", title: "Касса", requiresUsername: false },
  { key: "user", title: "Пользователь", requiresUsername: true },
];
