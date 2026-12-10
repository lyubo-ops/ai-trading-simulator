const moneyFormat = new Intl.NumberFormat('bg-BG', {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'code',
  maximumFractionDigits: 0,
});
const priceFormat = new Intl.NumberFormat('bg-BG', {
  style: 'currency',
  currency: 'USD',
  currencyDisplay: 'code',
});
const percentFormat = new Intl.NumberFormat('bg-BG', { style: 'percent', maximumFractionDigits: 1 });
const signedPercentFormat = new Intl.NumberFormat('bg-BG', {
  style: 'percent',
  maximumFractionDigits: 1,
  signDisplay: 'exceptZero',
});
const decimalFormat = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 2 });
const quantityFormat = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 8 });
const dateFormat = new Intl.DateTimeFormat('bg-BG', { dateStyle: 'medium', timeZone: 'UTC' });

export function money(value: number | null) {
  return value === null ? '—' : moneyFormat.format(value);
}

export function price(value: number | null) {
  return value === null ? '—' : priceFormat.format(value);
}

export function percent(value: number | null) {
  return value === null ? '—' : percentFormat.format(value / 100);
}

export function signedPercent(value: number | null) {
  return value === null ? '—' : signedPercentFormat.format(value / 100);
}

export function probability(value: number | null) {
  return value === null ? '—' : percentFormat.format(value);
}

export function decimal(value: number | null) {
  return value === null ? '—' : decimalFormat.format(value);
}

export function quantity(value: number) {
  return quantityFormat.format(value);
}

export function date(value: string | null) {
  if (!value) return '—';
  const day = new Date(value);
  return Number.isNaN(day.getTime()) ? '—' : dateFormat.format(day);
}
