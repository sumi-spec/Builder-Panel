import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckSquare,
  FileSpreadsheet,
  Info,
  Loader2,
  Package,
  Plus,
  Scale,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { listMaterials } from '@/services/firestore/materialsService';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import {
  createRequirement,
  deleteRequirement,
  listRequirements,
} from '@/services/firestore/requirementsService';
import { createQuotation } from '@/services/firestore/commerceService';
import { MATERIAL_CATEGORIES, type MaterialCategory, type MaterialItem } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatINR } from '@/utils/formatters';

export function MaterialsPage() {
  const { firebaseUser, userProfile } = useAuth();
  const builderId = userProfile?.builderId ?? '';
  const queryClient = useQueryClient();

  const [category, setCategory] = useState<MaterialCategory | 'All'>('All');
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [specItem, setSpecItem] = useState<MaterialItem | null>(null);

  // Add-to-BOQ modal state
  const [boqItem, setBoqItem] = useState<MaterialItem | null>(null);
  const [boqQty, setBoqQty] = useState(10);
  const [boqDims, setBoqDims] = useState('');
  const [boqNotes, setBoqNotes] = useState('');
  const [savingReq, setSavingReq] = useState(false);

  const { data: materials = [], isLoading: loadingCatalog } = useQuery({
    queryKey: ['materials', category],
    queryFn: () => listMaterials({ category }),
  });

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId),
    enabled: Boolean(builderId),
  });

  const activeProjectId = selectedProjectId || projects[0]?.id || '';

  const { data: requirements = [] } = useQuery({
    queryKey: ['requirements', builderId, activeProjectId],
    queryFn: () => listRequirements(builderId, activeProjectId || undefined),
    enabled: Boolean(builderId),
  });

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.brand.toLowerCase().includes(q) ||
        m.sku.toLowerCase().includes(q) ||
        m.subcategory.toLowerCase().includes(q),
    );
  }, [materials, search]);

  const compareProducts = useMemo(
    () => materials.filter((m) => compareIds.includes(m.id)),
    [materials, compareIds],
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        toast.info('You can compare up to 4 products at once.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!builderId || !activeProjectId || !firebaseUser || !boqItem) {
      toast.error('Select a project first (and ensure Builder Profile is saved).');
      return;
    }

    setSavingReq(true);
    try {
      await createRequirement({
        firestoreBuilderId: builderId,
        firestoreProjectId: activeProjectId,
        materialFirestoreId: boqItem.id,
        itemName: boqItem.name,
        category: boqItem.category,
        unit: boqItem.unit,
        quantity: boqQty,
        dimensions: boqDims || boqItem.dimensions,
        estimatedUnitPrice: boqItem.tradePrice || boqItem.unitPrice,
        notes: boqNotes,
        createdByUid: firebaseUser.uid,
      });
      toast.success(`Added ${boqItem.name} to project BOQ requirements.`);
      setBoqItem(null);
      setBoqNotes('');
      await queryClient.invalidateQueries({ queryKey: ['requirements', builderId, activeProjectId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save requirement');
    } finally {
      setSavingReq(false);
    }
  };

  const handleRequestQuotationFromBoq = async () => {
    if (!builderId || !activeProjectId || !firebaseUser || requirements.length === 0) return;
    if (requirements.length > 10) {
      toast.error('A quotation can include at most 10 items. Remove some BOQ items and try again.');
      return;
    }
    try {
      await createQuotation({
        firestoreProjectId: activeProjectId,
        status: 'submitted',
        notes: 'Generated from project BOQ material requirements list',
        items: requirements.map((r) => ({
          itemName: r.itemName,
          unit: r.unit,
          quantity: r.quantity,
          unitPrice: r.estimatedUnitPrice,
          gstRate: 18,
        })),
      });
      toast.success('Quotation request submitted to BuildMore!');
      await queryClient.invalidateQueries({ queryKey: ['quotations', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create quotation');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Materials Catalog & BOQ Lists"
        description="Browse BuildMore trade catalog across 12 construction categories, compare specifications, and build project requirement lists."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {compareIds.length > 0 && (
              <Button variant="outline" onClick={() => setCompareOpen(true)}>
                <Scale className="h-4 w-4" /> Compare ({compareIds.length})
              </Button>
            )}
          </div>
        }
      />

      <Tabs defaultValue="catalog">
        <TabsList>
          <TabsTrigger value="catalog">Product Catalog</TabsTrigger>
          <TabsTrigger value="requirements">
            Saved Material Lists ({requirements.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search cement, tiles, sanitaryware, pipes, wires, SKU, brand..."
                className="pl-9"
              />
            </div>
            <Select value={category} onValueChange={(v) => setCategory(v as MaterialCategory | 'All')}>
              <SelectTrigger className="w-full md:w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">All 12 Categories</SelectItem>
                {MATERIAL_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {projects.length > 0 && (
              <Select value={activeProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger className="w-full md:w-60">
                  <SelectValue placeholder="Active BOQ project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {loadingCatalog ? (
            <p className="text-sm text-muted-foreground">Loading BuildMore catalog...</p>
          ) : filteredMaterials.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="No materials in catalog yet"
              description="Admins can import or add BuildMore products from the Admin Catalog Console, or try clearing your filters."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredMaterials.map((item) => {
                const isCompared = compareIds.includes(item.id);
                return (
                  <Card key={item.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="secondary" className="text-[11px]">
                          {item.category}
                        </Badge>
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          {item.brand}
                        </span>
                      </div>
                      <CardTitle className="mt-2 line-clamp-2 text-sm">{item.name}</CardTitle>
                      <CardDescription className="text-xs">SKU: {item.sku}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-lg font-extrabold text-brand">
                            {formatINR(item.tradePrice)}
                          </span>
                          <span className="text-xs text-muted-foreground"> / {item.unit}</span>
                        </div>
                        <span className="text-xs text-muted-foreground">GST {item.gstRate}%</span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            setBoqItem(item);
                            setBoqQty(item.moq || 1);
                            setBoqDims(item.dimensions ?? '');
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" /> Add to BOQ
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="outline"
                          onClick={() => setSpecItem(item)}
                          title="View Specifications"
                        >
                          <Info className="h-4 w-4" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant={isCompared ? 'soft' : 'outline'}
                          onClick={() => toggleCompare(item.id)}
                          title="Compare Product"
                        >
                          <CheckSquare className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="requirements" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Select value={activeProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Filter by project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              disabled={requirements.length === 0 || !activeProjectId}
              onClick={() => void handleRequestQuotationFromBoq()}
            >
              <FileSpreadsheet className="h-4 w-4" /> Request Quotation from List
            </Button>
          </div>

          {requirements.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="No saved material requirements"
              description="Browse the catalog tab and click 'Add to BOQ' to build your project's material list."
            />
          ) : (
            <div className="rounded-[var(--radius)] border border-border bg-surface divide-y divide-border">
              {requirements.map((req) => (
                <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
                  <div>
                    <p className="font-bold text-ink">{req.itemName}</p>
                    <p className="text-xs text-muted-foreground">
                      {req.category} · {req.quantity} {req.unit}
                      {req.dimensions ? ` · ${req.dimensions}` : ''} · Est.{' '}
                      {formatINR(req.estimatedUnitPrice)}/{req.unit}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={req.status} />
                    <span className="font-bold text-ink">
                      {formatINR(req.quantity * req.estimatedUnitPrice)}
                    </span>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={async () => {
                        await deleteRequirement(req.id);
                        await queryClient.invalidateQueries({
                          queryKey: ['requirements', builderId, activeProjectId],
                        });
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Add to BOQ Dialog */}
      <Dialog open={Boolean(boqItem)} onOpenChange={(o) => !o && setBoqItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to Material Requirement List</DialogTitle>
            <DialogDescription>{boqItem?.name}</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddRequirement} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Quantity ({boqItem?.unit})</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={boqQty}
                  onChange={(e) => setBoqQty(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Dimensions / Grade</Label>
                <Input
                  value={boqDims}
                  onChange={(e) => setBoqDims(e.target.value)}
                  placeholder="e.g. 600x1200 mm"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Site Notes</Label>
              <Input
                value={boqNotes}
                onChange={(e) => setBoqNotes(e.target.value)}
                placeholder="Floor 2 bathroom & lobby"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBoqItem(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingReq}>
                {savingReq && <Loader2 className="h-4 w-4 animate-spin" />}
                Save to BOQ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Specs Dialog */}
      <Dialog open={Boolean(specItem)} onOpenChange={(o) => !o && setSpecItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{specItem?.name}</DialogTitle>
            <DialogDescription>
              Brand: {specItem?.brand} · SKU: {specItem?.sku}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between rounded-md bg-surface-2 p-2.5">
              <span className="text-muted-foreground">Trade Price</span>
              <span className="font-bold text-brand">
                {specItem ? formatINR(specItem.tradePrice) : ''} / {specItem?.unit}
              </span>
            </div>
            <div className="flex justify-between rounded-md bg-surface-2 p-2.5">
              <span className="text-muted-foreground">MRP / Standard Price</span>
              <span>{specItem ? formatINR(specItem.unitPrice) : ''}</span>
            </div>
            <div className="flex justify-between rounded-md bg-surface-2 p-2.5">
              <span className="text-muted-foreground">MOQ / GST</span>
              <span>
                {specItem?.moq} {specItem?.unit} · {specItem?.gstRate}% GST
              </span>
            </div>
            {specItem &&
              Object.entries(specItem.specs ?? {}).map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-border py-1.5">
                  <span className="capitalize text-muted-foreground">{k}</span>
                  <span className="font-medium text-ink">{String(v)}</span>
                </div>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Compare Dialog */}
      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Product Comparison</DialogTitle>
            <DialogDescription>Side-by-side comparison of selected materials</DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left">
                  <th className="p-2 text-muted-foreground">Attribute</th>
                  {compareProducts.map((p) => (
                    <th key={p.id} className="p-2 font-bold text-ink">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                <tr>
                  <td className="p-2 text-muted-foreground">Brand</td>
                  {compareProducts.map((p) => (
                    <td key={p.id} className="p-2">{p.brand}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2 text-muted-foreground">Trade Price</td>
                  {compareProducts.map((p) => (
                    <td key={p.id} className="p-2 font-bold text-brand">
                      {formatINR(p.tradePrice)} / {p.unit}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2 text-muted-foreground">GST Rate</td>
                  {compareProducts.map((p) => (
                    <td key={p.id} className="p-2">{p.gstRate}%</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-2 text-muted-foreground">MOQ</td>
                  {compareProducts.map((p) => (
                    <td key={p.id} className="p-2">{p.moq} {p.unit}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
