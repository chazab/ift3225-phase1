import { describe, it, expect } from 'vitest';
import { classify } from '../utils/classify.js';

describe('classify', () => {
  it('classe une moyenne sous 45 dB comme calme', () => {
    expect(classify(30).label).toBe('calme');
  });

  it('classe exactement 45 dB comme modéré (limite basse)', () => {
    expect(classify(45).label).toBe('modéré');
  });

  it('classe exactement 65 dB comme animé (limite haute)', () => {
    expect(classify(65).label).toBe('animé');
  });

  it('classe une moyenne juste sous 65 dB comme modéré', () => {
    expect(classify(64.9).label).toBe('modéré');
  });

  it('retourne null quand la moyenne est null ou undefined', () => {
    expect(classify(null)).toBeNull();
    expect(classify(undefined)).toBeNull();
  });
});
