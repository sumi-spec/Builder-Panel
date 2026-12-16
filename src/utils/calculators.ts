export interface TileCalculationInput {
  areaSqFt: number;
  tileWidthMm: number;
  tileLengthMm: number;
  tilesPerBox: number;
  wastagePercent?: number;
}

export interface TileCalculationResult {
  areaSqFt: number;
  singleTileAreaSqFt: number;
  exactTiles: number;
  tilesWithWastage: number;
  boxesRequired: number;
  wastagePercent: number;
  adhesiveBags20Kg: number;
}

const SQMM_PER_SQFT = 92903.04;

export function calculateTiles(input: TileCalculationInput): TileCalculationResult {
  const wastage = input.wastagePercent ?? 10;
  if (input.areaSqFt <= 0 || input.tileWidthMm <= 0 || input.tileLengthMm <= 0 || input.tilesPerBox <= 0) {
    throw new Error('All dimensions, area, and tiles per box must be greater than zero.');
  }
  const singleTileAreaSqFt = (input.tileWidthMm * input.tileLengthMm) / SQMM_PER_SQFT;
  const exactTiles = Math.ceil(input.areaSqFt / singleTileAreaSqFt);
  const tilesWithWastage = Math.ceil(exactTiles * (1 + wastage / 100));
  const boxesRequired = Math.ceil(tilesWithWastage / input.tilesPerBox);
  // Standard ~40 sq.ft coverage per 20kg tile adhesive bag at 3-4mm bed thickness
  const adhesiveBags20Kg = Math.ceil(
    (input.areaSqFt * (100 + wastage)) / (40 * 100),
  );

  return {
    areaSqFt: input.areaSqFt,
    singleTileAreaSqFt: Number(singleTileAreaSqFt.toFixed(2)),
    exactTiles,
    tilesWithWastage,
    boxesRequired,
    wastagePercent: wastage,
    adhesiveBags20Kg,
  };
}

export interface PaintCalculationInput {
  paintableAreaSqFt: number;
  deductionAreaSqFt?: number;
  coats?: number;
  coverageSqFtPerLitre?: number;
}

export interface PaintCalculationResult {
  netAreaSqFt: number;
  totalCoatAreaSqFt: number;
  paintLitres: number;
  primerLitres: number;
  puttyKg: number;
}

export function calculatePaint(input: PaintCalculationInput): PaintCalculationResult {
  const deduction = input.deductionAreaSqFt ?? 0;
  const coats = input.coats ?? 2;
  const coverage = input.coverageSqFtPerLitre ?? 130;
  const netAreaSqFt = Math.max(0, input.paintableAreaSqFt - deduction);
  if (netAreaSqFt <= 0 || coats <= 0 || coverage <= 0) {
    throw new Error('Net paintable area, coats, and coverage must be positive.');
  }
  const totalCoatAreaSqFt = netAreaSqFt * coats;
  const paintLitres = Math.ceil(totalCoatAreaSqFt / coverage);
  // 1 coat primer typically ~120 sq.ft/L; wall putty ~15 sq.ft/kg for 2 coats
  const primerLitres = Math.ceil(netAreaSqFt / 120);
  const puttyKg = Math.ceil(netAreaSqFt / 15);

  return {
    netAreaSqFt,
    totalCoatAreaSqFt,
    paintLitres,
    primerLitres,
    puttyKg,
  };
}

export interface CementConcreteInput {
  volumeCubicMeters: number;
  mixRatio: 'M15 (1:2:4)' | 'M20 (1:1.5:3)' | 'M25 (1:1:2)' | 'Plaster (1:4)' | 'Brickwork (1:6)';
}

export interface CementConcreteResult {
  dryVolumeCubicMeters: number;
  cementBags50Kg: number;
  sandCubicMeters: number;
  aggregateCubicMeters: number;
  note: string;
}

const MIX_PARTS: Record<CementConcreteInput['mixRatio'], [number, number, number]> = {
  'M15 (1:2:4)': [1, 2, 4],
  'M20 (1:1.5:3)': [1, 1.5, 3],
  'M25 (1:1:2)': [1, 1, 2],
  'Plaster (1:4)': [1, 4, 0],
  'Brickwork (1:6)': [1, 6, 0],
};

export function calculateCement(input: CementConcreteInput): CementConcreteResult {
  if (input.volumeCubicMeters <= 0) {
    throw new Error('Volume must be greater than zero.');
  }
  const [c, s, a] = MIX_PARTS[input.mixRatio];
  const isMortar = a === 0;
  // Dry volume factor: 1.54 for concrete, 1.33 for mortar/plaster
  const dryFactor = isMortar ? 1.33 : 1.54;
  const dryVolumeCubicMeters = Number((input.volumeCubicMeters * dryFactor).toFixed(3));
  const totalParts = c + s + a;
  const cementVol = (c / totalParts) * dryVolumeCubicMeters;
  // 1 bag (50 kg) OPC/PPC cement ~ 0.0347 m3 (density 1440 kg/m3)
  const cementBags50Kg = Math.ceil(cementVol / 0.0347);
  const sandCubicMeters = Number(((s / totalParts) * dryVolumeCubicMeters).toFixed(2));
  const aggregateCubicMeters = Number(((a / totalParts) * dryVolumeCubicMeters).toFixed(2));

  return {
    dryVolumeCubicMeters,
    cementBags50Kg,
    sandCubicMeters,
    aggregateCubicMeters,
    note: isMortar
      ? 'Approximate mortar estimate using 1.33 dry volume factor.'
      : 'Approximate concrete estimate using 1.54 dry volume factor.',
  };
}

export interface SteelWeightInput {
  diameterMm: number;
  lengthMeters: number;
  barCount: number;
}

export interface SteelWeightResult {
  unitWeightKgPerMeter: number;
  totalLengthMeters: number;
  totalWeightKg: number;
  totalMetricTons: number;
}

export function calculateSteelWeight(input: SteelWeightInput): SteelWeightResult {
  if (input.diameterMm <= 0 || input.lengthMeters <= 0 || input.barCount <= 0) {
    throw new Error('Diameter, bar length, and count must be greater than zero.');
  }
  const unitWeightKgPerMeter = (input.diameterMm * input.diameterMm) / 162;
  const totalLengthMeters = input.lengthMeters * input.barCount;
  const totalWeightKg = Number((unitWeightKgPerMeter * totalLengthMeters).toFixed(2));

  return {
    unitWeightKgPerMeter: Number(unitWeightKgPerMeter.toFixed(3)),
    totalLengthMeters: Number(totalLengthMeters.toFixed(2)),
    totalWeightKg,
    totalMetricTons: Number((totalWeightKg / 1000).toFixed(3)),
  };
}

export interface QuotationTotalsInput {
  items: Array<{ quantity: number; unitPrice: number; gstRate: number }>;
  discountAmount?: number;
  transportCharge?: number;
}

export interface QuotationTotalsResult {
  subtotal: number;
  taxTotal: number;
  discountAmount: number;
  transportCharge: number;
  grandTotal: number;
}

export function calculateQuotationTotals(input: QuotationTotalsInput): QuotationTotalsResult {
  let subtotal = 0;
  let taxTotal = 0;

  for (const item of input.items) {
    const qty = Math.max(0, item.quantity);
    const price = Math.max(0, item.unitPrice);
    const gst = Math.max(0, item.gstRate);
    const lineBase = qty * price;
    subtotal += lineBase;
    taxTotal += lineBase * (gst / 100);
  }

  const discountAmount = Math.max(0, input.discountAmount ?? 0);
  const transportCharge = Math.max(0, input.transportCharge ?? 0);
  const grandTotal = Math.max(0, subtotal + taxTotal + transportCharge - discountAmount);

  return {
    subtotal: Number(subtotal.toFixed(2)),
    taxTotal: Number(taxTotal.toFixed(2)),
    discountAmount: Number(discountAmount.toFixed(2)),
    transportCharge: Number(transportCharge.toFixed(2)),
    grandTotal: Number(grandTotal.toFixed(2)),
  };
}
