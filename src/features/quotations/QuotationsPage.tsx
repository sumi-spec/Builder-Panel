import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileSpreadsheet, Loader2, Plus, Share2, ShoppingCart, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import {
  convertQuotationToOrder,
  createQuotation,
  listQuotations,
  updateQuotationStatus,
} from '@/services/firestore/commerceService';
import { calculateQuotationTotals } from '@/utils/calculators';
import { downloadQuotationPdf } from '@/utils/pdfGenerator';
import type { Order, Quotation } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { formatDate, formatINR } from '@/utils/formatters';

interface LineDraft {
  itemName: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
}

export function QuotationsPage() {
  const { firebaseUser, builderId, builderProfile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [transportCharge, setTransportCharge] = useState(0);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([
    { itemName: '', unit: 'bag', quantity: 10, unitPrice: 380, gstRate: 18 },
  ]);
  const [submitting, setSubmitting] = useState(false);

  // Convert-to-Order modal
  const [orderQuote, setOrderQuote] = useState<Quotation | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<Order['paymentMethod']>('upi');

  const {
    data: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
  } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId!),
    enabled: Boolean(builderId),
  });

  const { data: quotations = [], isLoading } = useQuery({
    queryKey: ['quotations', builderId],
    queryFn: () => listQuotations(builderId!),
    enabled: Boolean(builderId),
  });

  const totals = calculateQuotationTotals({ items: lines, discountAmount, transportCharge });

  const handleOpenCreate = () => {
    if (!builderId) {
      toast.error('Save your Builder Profile before creating a quotation.');
      navigate('/profile');
      return;
    }
    if (projectsError) {
      toast.error('Unable to load projects. Please refresh and try again.');
      return;
    }
    if (projects.length === 0) {
      toast.info('Create a project first.');
      navigate('/projects');
      return;
    }
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = projectId || projects[0]?.id;
    if (!builderId || !targetProject || !firebaseUser) {
      toast.error('Select a project first.');
      return;
    }
    if (lines.some((l) => !l.itemName.trim() || l.quantity <= 0)) {
      toast.error('Every line item requires a name and positive quantity.');
      return;
    }

    setSubmitting(true);
    try {
      await createQuotation({
        firestoreProjectId: targetProject,
        discountAmount,
        transportCharge,
        notes,
        items: lines,
      });
      toast.success('Quotation created and submitted.');
      setCreateOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['quotations', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create quotation');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderQuote || !deliveryAddress.trim()) return;
    setSubmitting(true);
    try {
      await convertQuotationToOrder({
        quotationId: orderQuote.id,
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
      });
      toast.success(`Quotation ${orderQuote.quoteNumber} converted to Order!`);
      setOrderQuote(null);
      await queryClient.invalidateQueries({ queryKey: ['quotations', builderId] });
      await queryClient.invalidateQueries({ queryKey: ['orders', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Conversion failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quotations & Estimates"
        description="Generate multi-product quotes with GST, trade discounts, and transport charges, export PDFs, and convert to orders."
        actions={
          <Button
            type="button"
            onClick={handleOpenCreate}
            disabled={authLoading || projectsLoading}
          >
            <Plus className="h-4 w-4" /> Create Quotation
          </Button>
        }
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading quotations...</p>
      ) : quotations.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet className="h-6 w-6" />}
          title="No quotations yet"
          description="Create a quotation directly or generate one from your Materials BOQ requirement list."
        />
      ) : (
        <div className="space-y-4">
          {quotations.map((q) => (
            <Card key={q.id}>
              <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span>{q.quoteNumber}</span>
                    <StatusBadge status={q.status} />
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    {q.projectName ?? 'Project'} · Created {formatDate(q.createdAt)} · {q.items.length} item(s)
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => downloadQuotationPdf(q, builderProfile)}
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        `BuildMore Quote ${q.quoteNumber} | Total: ${formatINR(q.grandTotal)} | Ref: ${q.shareToken ?? q.id}`,
                      );
                      toast.success('Quotation summary copied to clipboard.');
                    }}
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share
                  </Button>
                  {q.status === 'priced_by_admin' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="soft"
                      onClick={async () => {
                        await updateQuotationStatus(q.id, 'approved');
                        toast.success('Quotation approved.');
                        await queryClient.invalidateQueries({ queryKey: ['quotations', builderId] });
                      }}
                    >
                      Approve
                    </Button>
                  )}
                  {q.status === 'approved' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setOrderQuote(q);
                        setDeliveryAddress(builderProfile?.businessAddress || '');
                      }}
                    >
                      <ShoppingCart className="h-3.5 w-3.5" /> Place Order
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 rounded-lg bg-surface-2 p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Subtotal</span>
                    <p className="font-bold text-ink">{formatINR(q.subtotal)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">GST Tax</span>
                    <p className="font-bold text-ink">{formatINR(q.taxTotal)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Transport</span>
                    <p className="font-bold text-ink">{formatINR(q.transportCharge)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Discount</span>
                    <p className="font-bold text-emerald-600">-{formatINR(q.discountAmount)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Grand Total</span>
                    <p className="font-extrabold text-brand">{formatINR(q.grandTotal)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Quotation Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Create Multi-Product Quotation</DialogTitle>
            <DialogDescription>
              Add line items, taxes (GST), discounts, and site transport charges.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={projectId || projects[0]?.id || ''} onValueChange={setProjectId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Line Items</Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={lines.length >= 10}
                  onClick={() =>
                    setLines((prev) => [
                      ...prev,
                      { itemName: '', unit: 'unit', quantity: 1, unitPrice: 0, gstRate: 18 },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Item
                </Button>
              </div>
              {lines.map((line, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-4"
                    placeholder="Product / Material name"
                    required
                    value={line.itemName}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, itemName: e.target.value } : l)),
                      )
                    }
                  />
                  <Input
                    className="col-span-2"
                    placeholder="Unit"
                    value={line.unit}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, unit: e.target.value } : l)),
                      )
                    }
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min={1}
                    placeholder="Qty"
                    value={line.quantity}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, quantity: Number(e.target.value) } : l)),
                      )
                    }
                  />
                  <Input
                    className="col-span-2"
                    type="number"
                    min={0}
                    placeholder="Price"
                    value={line.unitPrice}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, unitPrice: Number(e.target.value) } : l)),
                      )
                    }
                  />
                  <Input
                    className="col-span-1"
                    type="number"
                    min={0}
                    max={28}
                    placeholder="GST%"
                    value={line.gstRate}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, gstRate: Number(e.target.value) } : l)),
                      )
                    }
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="col-span-1"
                    disabled={lines.length === 1}
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Transport Charges (INR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={transportCharge}
                  onChange={(e) => setTransportCharge(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Discount (INR)</Label>
                <Input
                  type="number"
                  min={0}
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Notes</Label>
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery slot" />
              </div>
            </div>

            <div className="rounded-lg bg-surface-2 p-3 flex flex-wrap justify-between text-sm">
              <span>Subtotal: <strong>{formatINR(totals.subtotal)}</strong></span>
              <span>GST: <strong>{formatINR(totals.taxTotal)}</strong></span>
              <span className="text-brand">Grand Total: <strong>{formatINR(totals.grandTotal)}</strong></span>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Quotation
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Convert Quote to Order Dialog */}
      <Dialog open={Boolean(orderQuote)} onOpenChange={(o) => !o && setOrderQuote(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Convert {orderQuote?.quoteNumber} to Order</DialogTitle>
            <DialogDescription>
              Grand Total: {orderQuote ? formatINR(orderQuote.grandTotal) : ''}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConvert} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Site Delivery Address</Label>
              <Input
                required
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Plot 42, Whitefield Main Rd, Bengaluru"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => setPaymentMethod(v as Order['paymentMethod'])}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="cod">Pay on Delivery (Cash/UPI)</SelectItem>
                  <SelectItem value="bank_transfer">NEFT / RTGS</SelectItem>
                  <SelectItem value="credit">Approved Trade Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOrderQuote(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Order
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
