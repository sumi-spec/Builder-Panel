import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/apiClient';
import {
  createMaterialAdmin,
  deleteMaterialAdmin,
  listMaterials,
} from '@/services/firestore/materialsService';
import { MATERIAL_CATEGORIES, type MaterialCategory } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataTable, type ColumnDef } from '@/components/shared/DataTable';
import type { MaterialItem } from '@/types/domain';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatINR } from '@/utils/formatters';

export function AdminCatalogPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    sku: '',
    brand: 'UltraTech',
    category: 'Cement' as MaterialCategory,
    subcategory: 'cement',
    unit: 'bag',
    unitPrice: 410,
    tradePrice: 382,
    gstRate: 28,
    moq: 10,
  });

  const { data: materials = [] } = useQuery({
    queryKey: ['admin-materials'],
    queryFn: () => listMaterials({ maxItems: 500 }),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createMaterialAdmin({
        ...form,
        slug: form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        specs: {},
        inStock: true,
        isActive: true,
      });
      toast.success('Product added to catalog.');
      setOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['admin-materials'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to add product');
    } finally {
      setSaving(false);
    }
  };

  const handleJsonImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const items = JSON.parse(text) as Array<Record<string, unknown>>;
      const res = await apiRequest<{ importedCount: number }>('/admin/catalog/import', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      toast.success(`Imported ${res.importedCount} catalog products.`);
      await queryClient.invalidateQueries({ queryKey: ['admin-materials'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invalid JSON catalog file');
    }
  };

  const columns: ColumnDef<MaterialItem>[] = [
    { key: 'sku', header: 'SKU', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
    { key: 'name', header: 'Product Name', sortValue: (r) => r.name, render: (r) => <span className="font-semibold text-ink">{r.name}</span> },
    { key: 'category', header: 'Category', sortValue: (r) => r.category, render: (r) => r.category },
    { key: 'brand', header: 'Brand', render: (r) => r.brand },
    { key: 'price', header: 'Trade Price', sortValue: (r) => r.tradePrice, render: (r) => `${formatINR(r.tradePrice)} / ${r.unit}` },
    {
      key: 'del',
      header: '',
      render: (r) => (
        <Button
          size="icon"
          variant="ghost"
          onClick={async () => {
            await deleteMaterialAdmin(r.id);
            await queryClient.invalidateQueries({ queryKey: ['admin-materials'] });
          }}
        >
          <Trash2 className="h-4 w-4 text-[var(--danger)]" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalog & Category Management"
        description="Manage BuildMore products, trade pricing, GST rates, and bulk JSON imports."
        actions={
          <div className="flex flex-wrap gap-2">
            <label className="cursor-pointer">
              <span className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-sm)] border border-input bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
                <Upload className="h-4 w-4" /> Import JSON
              </span>
              <Input type="file" accept=".json" className="hidden" onChange={handleJsonImport} />
            </label>
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" /> Add Product
            </Button>
          </div>
        }
      />

      <DataTable
        data={materials}
        columns={columns}
        getRowKey={(r) => r.id}
        searchPlaceholder="Search catalog SKUs, names, brands..."
        searchFilter={(r, q) =>
          r.name.toLowerCase().includes(q) ||
          r.sku.toLowerCase().includes(q) ||
          r.brand.toLowerCase().includes(q)
        }
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Catalog Product</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Product Name</Label>
              <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>SKU</Label>
              <Input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Brand</Label>
              <Input required value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v as MaterialCategory })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MATERIAL_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Unit</Label>
              <Input required value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>MRP (INR)</Label>
              <Input type="number" min={0} required value={form.unitPrice} onChange={(e) => setForm({ ...form, unitPrice: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Trade Price (INR)</Label>
              <Input type="number" min={0} required value={form.tradePrice} onChange={(e) => setForm({ ...form, tradePrice: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>GST Rate (%)</Label>
              <Input type="number" min={0} max={28} required value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>MOQ</Label>
              <Input type="number" min={1} required value={form.moq} onChange={(e) => setForm({ ...form, moq: Number(e.target.value) })} />
            </div>
            <DialogFooter className="sm:col-span-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Save Product
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
