/** Приводит номер к виду +7XXXXXXXXXX (Казахстан/Россия). Прочие номера — как есть, с плюсом. */
export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) return `+7${digits.slice(1)}`;
  if (digits.length === 10) return `+7${digits}`;
  return digits ? `+${digits}` : "";
}

/** Цифры для ссылки wa.me */
export function waDigits(phone: string): string {
  return normalizePhone(phone).replace(/\D/g, "");
}

export function whatsappLink(phone: string, text: string): string {
  return `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(text)}`;
}
