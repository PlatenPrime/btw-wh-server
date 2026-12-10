export function formatSkugrFillEventDescription(input: {
  title: string;
  skugrId: string;
  created: number;
  linkedExisting: number;
  updatedUrl: number;
}): string {
  return (
    'Заповнено товарну групу "' +
    input.title +
    '" (id: ' +
    input.skugrId +
    ") sku з парсера: створено " +
    String(input.created) +
    ", прив'язано " +
    String(input.linkedExisting) +
    ", оновлено посилань " +
    String(input.updatedUrl) +
    " шт."
  );
}
