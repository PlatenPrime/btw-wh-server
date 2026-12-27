/** Паузы между попытками загрузки листинга группы: как у sku stock retry. */
export const GROUP_SLICE_FETCH_RETRY_DELAYS_MS = [1000, 3000, 5000] as const;
