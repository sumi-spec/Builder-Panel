import { useState } from 'react';
import { Calculator, Info } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  calculateCement,
  calculatePaint,
  calculateSteelWeight,
  calculateTiles,
  type CementConcreteInput,
} from '@/utils/calculators';

export function CalculatorsPage() {
  // Tiles state
  const [tileArea, setTileArea] = useState(500);
  const [tileW, setTileW] = useState(600);
  const [tileL, setTileL] = useState(1200);
  const [tilesPerBox, setTilesPerBox] = useState(2);
  const [wastage, setWastage] = useState(10);

  // Paint state
  const [paintArea, setPaintArea] = useState(1200);
  const [paintDeduction, setPaintDeduction] = useState(120);
  const [paintCoats, setPaintCoats] = useState(2);
  const [paintCoverage, setPaintCoverage] = useState(130);

  // Cement state
  const [concreteVol, setConcreteVol] = useState(10);
  const [mixRatio, setMixRatio] = useState<CementConcreteInput['mixRatio']>('M20 (1:1.5:3)');

  // Steel state
  const [steelDia, setSteelDia] = useState(12);
  const [steelLen, setSteelLen] = useState(12);
  const [steelCount, setSteelCount] = useState(40);

  const tileResult = (() => {
    try {
      return calculateTiles({
        areaSqFt: tileArea,
        tileWidthMm: tileW,
        tileLengthMm: tileL,
        tilesPerBox,
        wastagePercent: wastage,
      });
    } catch {
      return null;
    }
  })();

  const paintResult = (() => {
    try {
      return calculatePaint({
        paintableAreaSqFt: paintArea,
        deductionAreaSqFt: paintDeduction,
        coats: paintCoats,
        coverageSqFtPerLitre: paintCoverage,
      });
    } catch {
      return null;
    }
  })();

  const cementResult = (() => {
    try {
      return calculateCement({ volumeCubicMeters: concreteVol, mixRatio });
    } catch {
      return null;
    }
  })();

  const steelResult = (() => {
    try {
      return calculateSteelWeight({
        diameterMm: steelDia,
        lengthMeters: steelLen,
        barCount: steelCount,
      });
    } catch {
      return null;
    }
  })();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Construction Quantity Calculators"
        description="Deterministic material estimation formulas for tiles, flooring, paint, cement concrete, and TMT steel."
      />

      <div className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-brand-line bg-brand-soft p-3 text-xs text-brand-ink">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          Estimates are approximate engineering quantities based on standard IS dry-volume and coverage factors. Verify final structural BOQ with your site engineer before placing bulk orders.
        </span>
      </div>

      <Tabs defaultValue="tiles">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="tiles">Tiles & Adhesive</TabsTrigger>
          <TabsTrigger value="paint">Paint, Primer & Putty</TabsTrigger>
          <TabsTrigger value="cement">Cement & Mortar</TabsTrigger>
          <TabsTrigger value="steel">TMT Steel Weight</TabsTrigger>
        </TabsList>

        <TabsContent value="tiles">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Floor / Wall Tile Inputs</CardTitle>
                <CardDescription>Supports standard BuildMore sizes (600×1200 mm, 1200×1800 mm, etc.)</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Area (sq.ft)</Label>
                  <Input type="number" min={1} value={tileArea} onChange={(e) => setTileArea(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Wastage (%)</Label>
                  <Input type="number" min={0} max={40} value={wastage} onChange={(e) => setWastage(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Tile Width (mm)</Label>
                  <Input type="number" min={50} value={tileW} onChange={(e) => setTileW(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Tile Length (mm)</Label>
                  <Input type="number" min={50} value={tileL} onChange={(e) => setTileL(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Tiles per Box</Label>
                  <Input type="number" min={1} value={tilesPerBox} onChange={(e) => setTilesPerBox(Number(e.target.value))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-brand" /> Estimated Tile Output
                </CardTitle>
              </CardHeader>
              <CardContent>
                {tileResult ? (
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Boxes Required</dt>
                      <dd className="mt-1 text-2xl font-extrabold text-brand">{tileResult.boxesRequired}</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Tiles (incl. {tileResult.wastagePercent}% waste)</dt>
                      <dd className="mt-1 text-2xl font-extrabold text-ink">{tileResult.tilesWithWastage}</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Tile Area (each)</dt>
                      <dd className="mt-1 font-bold text-ink">{tileResult.singleTileAreaSqFt} sq.ft</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Tile Adhesive (20 kg bags)</dt>
                      <dd className="mt-1 font-bold text-ink">{tileResult.adhesiveBags20Kg} bags</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-[var(--danger)]">Enter valid positive dimensions.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="paint">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Paintable Surface Inputs</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Gross Wall/Ceiling Area (sq.ft)</Label>
                  <Input type="number" min={1} value={paintArea} onChange={(e) => setPaintArea(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Doors/Windows Deduction (sq.ft)</Label>
                  <Input type="number" min={0} value={paintDeduction} onChange={(e) => setPaintDeduction(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Number of Coats</Label>
                  <Input type="number" min={1} max={5} value={paintCoats} onChange={(e) => setPaintCoats(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Coverage (sq.ft / Litre)</Label>
                  <Input type="number" min={20} value={paintCoverage} onChange={(e) => setPaintCoverage(Number(e.target.value))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Estimated Paint Quantities</CardTitle>
              </CardHeader>
              <CardContent>
                {paintResult ? (
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Emulsion Paint Required</dt>
                      <dd className="mt-1 text-2xl font-extrabold text-brand">{paintResult.paintLitres} L</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Primer Required (1 coat)</dt>
                      <dd className="mt-1 text-2xl font-extrabold text-ink">{paintResult.primerLitres} L</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Wall Putty (2 coats)</dt>
                      <dd className="mt-1 font-bold text-ink">{paintResult.puttyKg} kg</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Net Paintable Area</dt>
                      <dd className="mt-1 font-bold text-ink">{paintResult.netAreaSqFt} sq.ft</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-[var(--danger)]">Net area must exceed zero.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="cement">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Concrete / Mortar Volume & Mix</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="space-y-1.5">
                  <Label>Wet Volume (m³)</Label>
                  <Input type="number" min={0.1} step="0.1" value={concreteVol} onChange={(e) => setConcreteVol(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Mix Ratio</Label>
                  <Select value={mixRatio} onValueChange={(v) => setMixRatio(v as CementConcreteInput['mixRatio'])}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M15 (1:2:4)">M15 (1:2:4)</SelectItem>
                      <SelectItem value="M20 (1:1.5:3)">M20 (1:1.5:3)</SelectItem>
                      <SelectItem value="M25 (1:1:2)">M25 (1:1:2)</SelectItem>
                      <SelectItem value="Plaster (1:4)">Plaster (1:4)</SelectItem>
                      <SelectItem value="Brickwork (1:6)">Brickwork (1:6)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Estimated Cement, Sand & Aggregate</CardTitle>
              </CardHeader>
              <CardContent>
                {cementResult ? (
                  <div className="space-y-4">
                    <dl className="grid grid-cols-3 gap-3 text-sm">
                      <div className="rounded-lg bg-surface-2 p-3">
                        <dt className="text-xs text-muted-foreground">Cement (50kg bags)</dt>
                        <dd className="mt-1 text-2xl font-extrabold text-brand">{cementResult.cementBags50Kg}</dd>
                      </div>
                      <div className="rounded-lg bg-surface-2 p-3">
                        <dt className="text-xs text-muted-foreground">River / M-Sand</dt>
                        <dd className="mt-1 text-xl font-extrabold text-ink">{cementResult.sandCubicMeters} m³</dd>
                      </div>
                      <div className="rounded-lg bg-surface-2 p-3">
                        <dt className="text-xs text-muted-foreground">Aggregate</dt>
                        <dd className="mt-1 text-xl font-extrabold text-ink">{cementResult.aggregateCubicMeters} m³</dd>
                      </div>
                    </dl>
                    <p className="text-xs text-muted-foreground">{cementResult.note}</p>
                  </div>
                ) : (
                  <p className="text-sm text-[var(--danger)]">Volume must be positive.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="steel">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>TMT Reinforcement Bar Inputs</CardTitle>
                <CardDescription>Formula: W = (D² / 162) × Length × Count</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Diameter (mm)</Label>
                  <Input type="number" min={6} value={steelDia} onChange={(e) => setSteelDia(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Bar Length (m)</Label>
                  <Input type="number" min={1} value={steelLen} onChange={(e) => setSteelLen(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Number of Bars</Label>
                  <Input type="number" min={1} value={steelCount} onChange={(e) => setSteelCount(Number(e.target.value))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Estimated Steel Weight</CardTitle>
              </CardHeader>
              <CardContent>
                {steelResult ? (
                  <dl className="grid grid-cols-2 gap-4 text-sm">
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Total Weight (kg)</dt>
                      <dd className="mt-1 text-2xl font-extrabold text-brand">{steelResult.totalWeightKg} kg</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Metric Tons (MT)</dt>
                      <dd className="mt-1 text-2xl font-extrabold text-ink">{steelResult.totalMetricTons} MT</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Unit Weight</dt>
                      <dd className="mt-1 font-bold text-ink">{steelResult.unitWeightKgPerMeter} kg/m</dd>
                    </div>
                    <div className="rounded-lg bg-surface-2 p-3">
                      <dt className="text-xs text-muted-foreground">Total Running Length</dt>
                      <dd className="mt-1 font-bold text-ink">{steelResult.totalLengthMeters} m</dd>
                    </div>
                  </dl>
                ) : (
                  <p className="text-sm text-[var(--danger)]">Enter valid positive inputs.</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
