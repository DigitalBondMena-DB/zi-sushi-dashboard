import { HttpErrorResponse } from '@angular/common/http';
import { ComboType } from '../../../../../../core/Interfaces/b-combo/IDynamicComboLimits';

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (!err) {
    return fallback;
  }

  const httpErr = err as HttpErrorResponse;
  if (httpErr.status === 0) {
    return 'Network connection error. Please check your internet connection and try again.';
  }

  const payload = httpErr.error;
  if (payload && typeof payload === 'object') {
    const errors = (payload as { errors?: Record<string, string[] | string> }).errors;
    if (errors && typeof errors === 'object') {
      const firstMessages = Object.values(errors)
        .flatMap((val) => (Array.isArray(val) ? val : [val]))
        .filter((msg): msg is string => typeof msg === 'string' && msg.trim().length > 0);
      if (firstMessages.length > 0) {
        return firstMessages.join(' ');
      }
    }

    const message = (payload as { message?: string }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
  }

  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload;
  }

  return fallback;
}

export function normalizeComboType(type?: string | null): ComboType {
  return type === 'half_mirror' ? 'half_mirror' : 'free_choice';
}

export function formatComboTypeLabel(type?: string | null): string {
  return normalizeComboType(type) === 'half_mirror' ? 'Half Mirror' : 'Free Choice';
}

export function parseStrictNonNegativeInt(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 0) {
    return null;
  }
  return num;
}

export const LIMIT_GREATER_THAN_ZERO_ERROR = 'Limit must be a whole number greater than 0.';

export function handlePositiveIntKeyDown(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }

  const allowedKeys = [
    'Backspace',
    'Delete',
    'Tab',
    'Escape',
    'Enter',
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End',
  ];
  if (allowedKeys.includes(event.key)) {
    return;
  }

  if (!/^[0-9]$/.test(event.key)) {
    event.preventDefault();
    return;
  }

  const input = event.target as HTMLInputElement;
  if (event.key === '0' && (input.value === '' || input.selectionStart === 0)) {
    event.preventDefault();
  }
}

export function sanitizePositiveIntInput(rawValue: string): string {
  return String(rawValue ?? '')
    .replace(/\D/g, '')
    .replace(/^0+/, '');
}

export function parseStrictPositiveInt(value: unknown): number | null {
  const num = parseStrictNonNegativeInt(value);
  return num !== null && num >= 1 ? num : null;
}
