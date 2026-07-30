import { describe, it, expect } from 'vitest';
import { buildCurrentAmbiance, buildQuietHours, buildHistorySlots } from '../services/ambianceService.js';

describe('buildCurrentAmbiance', () => {
  it('calcule la moyenne, la classification et isFresh quand des mesures existent', () => {
    const result = buildCurrentAmbiance({
      location: 'bib-udem',
      measurements: [{ value: 40 }, { value: 50 }],
      lastMeasurementAt: new Date('2026-06-04T14:00:00Z'),
      lastObservation: null
    });
    expect(result.averageDb).toBe(45);
    expect(result.classification).toBe('modéré');
    expect(result.isFresh).toBe(true);
    expect(result.measurementCount).toBe(2);
  });

  it('retourne des valeurs nulles quand il n\'y a aucune mesure fraîche', () => {
    const result = buildCurrentAmbiance({
      location: 'bib-udem',
      measurements: [],
      lastMeasurementAt: null,
      lastObservation: null
    });
    expect(result.averageDb).toBeNull();
    expect(result.classification).toBeNull();
    expect(result.isFresh).toBe(false);
    expect(result.trend).toBeNull();
  });

  it('inclut la tendance quand une baseline suffisante est fournie', () => {
    const result = buildCurrentAmbiance({
      location: 'bib-udem',
      measurements: [{ value: 70 }],
      lastMeasurementAt: new Date(),
      lastObservation: null,
      baselineAvg: 50,
      baselineCount: 5
    });
    expect(result.trend).toEqual({ label: 'plus animé que d\'habitude', deltaDb: 20 });
  });
});

describe('buildQuietHours', () => {
  it('sépare les heures calmes des heures animées', () => {
    const result = buildQuietHours('bib-udem', [
      { _id: 9, avgDb: 40, count: 5 },
      { _id: 13, avgDb: 60, count: 8 }
    ]);
    expect(result.allHours).toHaveLength(2);
    expect(result.quietHours).toHaveLength(1);
    expect(result.quietHours[0].hour).toBe(9);
    expect(result.allHours.find(h => h.hour === 13).isQuiet).toBe(false);
  });

  it('retourne des listes vides quand il n\'y a aucune mesure', () => {
    const result = buildQuietHours('bib-udem', []);
    expect(result.quietHours).toEqual([]);
    expect(result.allHours).toEqual([]);
  });
});

describe('buildHistorySlots', () => {
  it('met en forme les créneaux avec leur classification', () => {
    const since = new Date('2026-06-04T00:00:00Z');
    const result = buildHistorySlots('bib-udem', since, [
      { _id: { slot: 1749000000000 }, avgDb: 40, minDb: 35, maxDb: 45, count: 3 }
    ]);
    expect(result.slots).toHaveLength(1);
    expect(result.slots[0].classification).toBe('calme');
    expect(result.slots[0].slotStart).toBeInstanceOf(Date);
  });

  it('retourne une liste de créneaux vide quand il n\'y a aucun agrégat', () => {
    const result = buildHistorySlots('bib-udem', new Date(), []);
    expect(result.slots).toEqual([]);
  });
});
