import { describe, it, expect } from 'vitest';
import { computeTrend } from '../utils/trend.js';

describe('computeTrend', () => {
  it('retourne null quand il n\'y a pas de moyenne courante', () => {
    expect(computeTrend(null, 50, 10)).toBeNull();
  });

  it('retourne null quand la baseline a moins de 3 mesures', () => {
    expect(computeTrend(70, 50, 2)).toBeNull();
  });

  it('signale "plus animé que d\'habitude" quand le delta atteint le seuil haut', () => {
    const result = computeTrend(70, 50, 5);
    expect(result.label).toBe('plus animé que d\'habitude');
    expect(result.deltaDb).toBe(20);
  });

  it('signale "plus calme que d\'habitude" quand le delta atteint le seuil bas', () => {
    const result = computeTrend(30, 50, 5);
    expect(result.label).toBe('plus calme que d\'habitude');
    expect(result.deltaDb).toBe(-20);
  });

  it('signale "dans la moyenne" quand le delta reste sous le seuil', () => {
    const result = computeTrend(51, 50, 5);
    expect(result.label).toBe('dans la moyenne');
    expect(result.deltaDb).toBe(1);
  });
});
