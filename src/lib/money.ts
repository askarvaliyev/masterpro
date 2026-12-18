// Все суммы — целые числа (тенге). Никаких float для денег.

export function netPrice(price: number, discount: number): number {
  return Math.max(0, price - discount);
}

/** Валовая прибыль услуги = цена − себестоимость материалов */
export function grossProfit(price: number, materialCost: number): number {
  return price - materialCost;
}

/** Остаток к оплате по записи (не меньше нуля) */
export function remainingToPay(price: number, discount: number, paidNet: number): number {
  return Math.max(0, netPrice(price, discount) - paidNet);
}

/** Рентабельность, % (1 знак после запятой). null, если выручки нет. */
export function marginPercent(profit: number, revenue: number): number | null {
  if (revenue <= 0) return null;
  return Math.round((profit / revenue) * 1000) / 10;
}

export function formatMoney(amount: number, currency = "KZT", locale: "ru" | "kk" = "ru"): string {
  try {
    return new Intl.NumberFormat(locale === "kk" ? "kk-KZ" : "ru-RU", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
