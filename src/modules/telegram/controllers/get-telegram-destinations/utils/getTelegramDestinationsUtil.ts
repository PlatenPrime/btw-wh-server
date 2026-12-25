import {
  TELEGRAM_DESTINATION_CATALOG,
  type TelegramDestinationCatalogItem,
} from "../../../constants/telegramDestinations.js";

export const getTelegramDestinationsUtil = (): TelegramDestinationCatalogItem[] => [
  ...TELEGRAM_DESTINATION_CATALOG,
];
