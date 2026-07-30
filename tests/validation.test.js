import { describe, it, expect } from 'vitest';
import { isNonEmptyString, parseTimestamp } from '../utils/validation.js';

describe('isNonEmptyString', () => {
  it('accepte une chaîne non vide', () => {
    expect(isNonEmptyString('bib-udem')).toBe(true);
  });

  it('rejette une chaîne vide', () => {
    expect(isNonEmptyString('')).toBe(false);
  });

  it('rejette une chaîne composée uniquement d\'espaces', () => {
    expect(isNonEmptyString('   ')).toBe(false);
  });

  it('rejette une valeur qui n\'est pas une chaîne', () => {
    expect(isNonEmptyString(42)).toBe(false);
    expect(isNonEmptyString(null)).toBe(false);
    expect(isNonEmptyString(undefined)).toBe(false);
  });
});

describe('parseTimestamp', () => {
  it('retourne la date courante quand la valeur est undefined', () => {
    const result = parseTimestamp(undefined);
    expect(result.ok).toBe(true);
    expect(result.date).toBeInstanceOf(Date);
  });

  it('accepte une chaîne ISO 8601 valide', () => {
    const result = parseTimestamp('2026-06-04T14:30:00Z');
    expect(result.ok).toBe(true);
    expect(result.date.toISOString()).toBe('2026-06-04T14:30:00.000Z');
  });

  it('rejette une chaîne qui n\'est pas une date valide', () => {
    const result = parseTimestamp('pas-une-date');
    expect(result.ok).toBe(false);
  });

  it('rejette une valeur qui n\'est pas une chaîne', () => {
    const result = parseTimestamp(12345);
    expect(result.ok).toBe(false);
  });
});
