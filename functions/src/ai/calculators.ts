const SQMM_PER_SQFT = 92903.04;

export function calculateTilesServer(input: {
  areaSqFt: number;
  tileWidthMm: number;
  tileLengthMm: number;
  tilesPerBox: number;
  wastagePercent?: number;
}) {
  const wastage = input.wastagePercent ?? 10;
  const singleTileAreaSqFt = (input.tileWidthMm * input.tileLengthMm) / SQMM_PER_SQFT;
  const exactTiles = Math.ceil(Number((input.areaSqFt / singleTileAreaSqFt).toFixed(6)));
  const tilesWithWastage = Math.ceil(Number((exactTiles * (1 + wastage / 100)).toFixed(6)));
  const boxesRequired = Math.ceil(tilesWithWastage / input.tilesPerBox);
  const adhesiveBags20Kg = Math.ceil(
    Number(((input.areaSqFt * (1 + wastage / 100)) / 40).toFixed(6)),
  );
  return {
    approximate: true,
    areaSqFt: input.areaSqFt,
    singleTileAreaSqFt: Number(singleTileAreaSqFt.toFixed(2)),
    exactTiles,
    tilesWithWastage,
    boxesRequired,
    wastagePercent: wastage,
    adhesiveBags20Kg,
  };
}

export function calculatePaintServer(input: {
  paintableAreaSqFt: number;
  deductionAreaSqFt?: number;
  coats?: number;
  coverageSqFtPerLitre?: number;
}) {
  const netAreaSqFt = Math.max(0, input.paintableAreaSqFt - (input.deductionAreaSqFt ?? 0));
  const coats = input.coats ?? 2;
  const coverage = input.coverageSqFtPerLitre ?? 130;
  return {
    approximate: true,
    netAreaSqFt,
    totalCoatAreaSqFt: netAreaSqFt * coats,
    paintLitres: Math.ceil((netAreaSqFt * coats) / coverage),
    primerLitres: Math.ceil(netAreaSqFt / 120),
    puttyKg: Math.ceil(netAreaSqFt / 15),
  };
}

export function calculateCementServer(input: {
  volumeCubicMeters: number;
  mixRatio: 'M15 (1:2:4)' | 'M20 (1:1.5:3)' | 'M25 (1:1:2)' | 'Plaster (1:4)' | 'Brickwork (1:6)';
}) {
  const map: Record<string, [number, number, number]> = {
    'M15 (1:2:4)': [1, 2, 4],
    'M20 (1:1.5:3)': [1, 1.5, 3],
    'M25 (1:1:2)': [1, 1, 2],
    'Plaster (1:4)': [1, 4, 0],
    'Brickwork (1:6)': [1, 6, 0],
  };
  const [c, s, a] = map[input.mixRatio] ?? [1, 1.5, 3];
  const dryFactor = a === 0 ? 1.33 : 1.54;
  const dryVol = input.volumeCubicMeters * dryFactor;
  const parts = c + s + a;
  return {
    approximate: true,
    dryVolumeCubicMeters: Number(dryVol.toFixed(3)),
    cementBags50Kg: Math.ceil(((c / parts) * dryVol) / 0.0347),
    sandCubicMeters: Number(((s / parts) * dryVol).toFixed(2)),
    aggregateCubicMeters: Number(((a / parts) * dryVol).toFixed(2)),
  };
}

export function calculateSteelServer(input: {
  diameterMm: number;
  lengthMeters: number;
  barCount: number;
}) {
  const unitWeight = (input.diameterMm * input.diameterMm) / 162;
  const totalWeightKg = unitWeight * input.lengthMeters * input.barCount;
  return {
    approximate: true,
    unitWeightKgPerMeter: Number(unitWeight.toFixed(3)),
    totalWeightKg: Number(totalWeightKg.toFixed(2)),
    totalMetricTons: Number((totalWeightKg / 1000).toFixed(3)),
  };
}
