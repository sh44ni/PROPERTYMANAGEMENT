/**
 * Form Validation Utilities for Telal Property Management
 */

// Email regex matching standard format: name@domain.tld
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// Phone regex: optional leading +, optional country code/parentheses, separators, 7 to 15 digits total
export const PHONE_REGEX = /^\+?[0-9\s\-()/.]{7,20}$/;

/**
 * Validates an email address.
 * Allows empty if not required.
 * Rejects plain text without valid @domain.ext format.
 */
export function validateEmail(
  value?: string | null,
  required = false,
  fieldName = 'Email address'
): string | null {
  const trimmed = (value || '').trim();

  if (!trimmed) {
    return required ? `${fieldName} is required` : null;
  }

  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address (e.g. name@domain.com)';
  }

  return null;
}

/**
 * Validates a phone number.
 * Allows empty if not required.
 * Rejects plain text (letters/words) or invalid digit lengths.
 */
export function validatePhone(
  value?: string | null,
  required = false,
  fieldName = 'Phone number'
): string | null {
  const trimmed = (value || '').trim();

  if (!trimmed) {
    return required ? `${fieldName} is required` : null;
  }

  // Reject immediately if letters are detected
  if (/[a-zA-Z]/.test(trimmed)) {
    return 'Please enter a valid phone number (digits only, e.g. +968 9123 4567)';
  }

  // Extract pure digits to ensure minimum realistic phone length (7-15 digits)
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 7 || digitsOnly.length > 15 || !PHONE_REGEX.test(trimmed)) {
    return 'Please enter a valid phone number (7 to 15 digits, e.g. +968 9123 4567)';
  }

  return null;
}

/**
 * Validates a monetary or numerical amount.
 */
export function validateAmount(
  value?: string | number | null,
  required = false,
  fieldName = 'Amount',
  min = 0
): string | null {
  if (value === undefined || value === null || String(value).trim() === '') {
    return required ? `${fieldName} is required` : null;
  }

  const num = Number(value);
  if (isNaN(num)) {
    return `${fieldName} must be a valid number`;
  }

  if (num < min) {
    return `${fieldName} cannot be less than ${min}`;
  }

  return null;
}

/**
 * Validates a positive amount (strictly > 0).
 */
export function validatePositiveAmount(
  value?: string | number | null,
  required = true,
  fieldName = 'Amount'
): string | null {
  if (value === undefined || value === null || String(value).trim() === '') {
    return required ? `${fieldName} is required` : null;
  }

  const num = Number(value);
  if (isNaN(num) || num <= 0) {
    return `${fieldName} must be greater than 0`;
  }

  return null;
}

/**
 * Validates numeric/digit-only identifier fields (e.g. CR Number, Postal Code, Civil ID).
 * If empty and not required, returns null.
 */
export function validateNumericCode(
  value?: string | null,
  required = false,
  fieldName = 'Number'
): string | null {
  const trimmed = (value || '').trim();

  if (!trimmed) {
    return required ? `${fieldName} is required` : null;
  }

  // Must not be purely arbitrary letters if numeric
  if (/[a-zA-Z]{4,}/.test(trimmed) && !/[0-9]/.test(trimmed)) {
    return `${fieldName} must contain valid identification digits`;
  }

  return null;
}
