import { describe, expect, it } from 'vitest';
import {
  calculateCement,
  calculatePaint,
  calculateQuotationTotals,
  calculateSteelWeight,
  calculateTiles,
} from '../src/utils/calculators';
import { GSTIN_REGEX, PAN_REGEX } from '../src/utils/validators';

describe('Deterministic construction calculators', () => {
  it('calculates tile boxes and adhesive bags accurately', () => {
    const res = calculateTiles({
      areaSqFt: 400,
      tileWidthMm: 600,
      tileLengthMm: 1200,
      tilesPerBox: 2,
      wastagePercent: 10,
    });
    expect(res.singleTileAreaSqFt).toBeCloseTo(7.75, 1);
    expect(res.exactTiles).toBe(52);
    expect(res.tilesWithWastage).toBe(58);
    expect(res.boxesRequired).toBe(29);
    expect(res.adhesiveBags20Kg).toBe(11);
  });

  it('calculates paint litres, primer, and putty', () => {
    const res = calculatePaint({
      paintableAreaSqFt: 1100,
      deductionAreaSqFt: 100,
      coats: 2,
      coverageSqFtPerLitre: 125,
    });
    expect(res.netAreaSqFt).toBe(1000);
    expect(res.paintLitres).toBe(16);
    expect(res.primerLitres).toBe(9);
    expect(res.puttyKg).toBe(67);
  });

  it('calculates cement bags, sand, and aggregate for M20 concrete', () => {
    const res = calculateCement({ volumeCubicMeters: 1, mixRatio: 'M20 (1:1.5:3)' });
    expect(res.dryVolumeCubicMeters).toBe(1.54);
    expect(res.cementBags50Kg).toBe(9);
    expect(res.sandCubicMeters).toBeGreaterThan(0.4);
    expect(res.aggregateCubicMeters).toBeGreaterThan(0.8);
  });

  it('calculates TMT steel bar weight using D^2/162', () => {
    const res = calculateSteelWeight({ diameterMm: 12, lengthMeters: 12, barCount: 10 });
    expect(res.unitWeightKgPerMeter).toBeCloseTo(0.889, 2);
    expect(res.totalWeightKg).toBeCloseTo(106.67, 1);
  });

  it('calculates quotation subtotal, GST tax, discount, and transport charges', () => {
    const totals = calculateQuotationTotals({
      items: [
        { quantity: 100, unitPrice: 380, gstRate: 28 },
        { quantity: 50, unitPrice: 1200, gstRate: 18 },
      ],
      discountAmount: 2000,
      transportCharge: 1500,
    });
    expect(totals.subtotal).toBe(98000);
    expect(totals.taxTotal).toBe(10640 + 10800);
    expect(totals.grandTotal).toBe(98000 + 21440 + 1500 - 2000);
  });

  it('validates Indian GSTIN and PAN formats', () => {
    expect(GSTIN_REGEX.test('29ABCDE1234F1Z5')).toBe(true);
    expect(GSTIN_REGEX.test('INVALIDGST')).toBe(false);
    expect(PAN_REGEX.test('ABCDE1234F')).toBe(true);
    expect(PAN_REGEX.test('12345ABCDE')).toBe(false);
  });
});
