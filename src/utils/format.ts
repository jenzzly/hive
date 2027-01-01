import type { Currency, Language } from '../types';
import { formatCurrencyFor } from '../contexts/LanguageContext';

/**
 * Locale-aware money (en-RW / fr-RW / rw-RW via Intl): grouping,
 * decimal separator and symbol placement follow the UI language.
 * Callers that know the language pass it; default English.
 */
export function formatCurrency(amount: number, currency: Currency = 'USD', language: Language = 'en') {
  return formatCurrencyFor(language, amount, currency);
}

export function getCurrencySymbol(currency: Currency = 'USD') {
  return currency === 'RWF' ? 'RWF' : '$';
}
