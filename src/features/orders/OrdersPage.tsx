import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2, Plus, ShoppingCart, Truck, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import { cancelOrder, listOrders, placeDirectOrder } from '@/services/firestore/commerceService';
import type { Order } from '@/types/domain';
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

export function OrdersPage() {
  const { firebaseUser, builderId, builderProfile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [itemName, setItemName] = useState('');
  const [unit, setUnit] = useState('bag');
  const [quantity, setQuantity] = useState(20);
  const [unitPrice, setUnitPrice] = useState(382);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<Order['paymentMethod']>('upi');
  const [submitting, setSubmitting] = useState(false);

  const {
    data: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
  } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId!),
    enabled: Boolean(builderId),
  });

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders', builderId],
    queryFn: () => listOrders(builderId!),
    enabled: Boolean(builderId),
  });

  const handleOpenOrder = () => {
    if (!builderId) {
      toast.error('Save your Builder Profile before placing an order.');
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
    setDeliveryAddress(builderProfile?.businessAddress || '');
    setPlaceOpen(true);
  };

  const handlePlaceDirectOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = projectId || projects[0]?.id;
    if (!builderId || !targetProject || !firebaseUser) return;
    setSubmitting(true);
    try {
      await placeDirectOrder({
        firestoreProjectId: targetProject,
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
        items: [{ itemName: itemName.trim(), unit, quantity, unitPrice, gstRate: 18 }],
      });
      toast.success('Order placed successfully.');
      setPlaceOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['orders', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to place order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders & Deliveries"
        description="Track site deliveries, inspect invoices, manage cancellations, and monitor payment status."
        actions={
          <Button type="button" onClick={handleOpenOrder} disabled={authLoading || projectsLoading}>
            <Plus className="h-4 w-4" /> Place Direct Order
          </Button>
        }
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading orders...</p>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="h-6 w-6" />}
          title="No orders placed yet"
          description="Approve a quotation or place a direct material order to track deliveries here."
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <span>{order.orderNumber}</span>
                    <StatusBadge status={order.status} />
                    <StatusBadge status={order.paymentStatus} />
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    {order.projectName ?? 'Project'} · Ordered {formatDate(order.createdAt)} · Method:{' '}
                    {order.paymentMethod.toUpperCase()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setInvoiceOrder(order)}>
                    <FileText className="h-3.5 w-3.5" /> View Invoice
                  </Button>
                  {(order.status === 'placed' || order.status === 'confirmed') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={async () => {
                        await cancelOrder(order.id);
                        toast.success(`Cancelled order ${order.orderNumber}.`);
                        await queryClient.invalidateQueries({ queryKey: ['orders', builderId] });
                      }}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between rounded-lg bg-surface-2 p-3">
                  <div className="flex items-center gap-2 text-xs text-ink-2">
                    <Truck className="h-4 w-4 text-brand" />
                    <span>Delivery to: {order.deliveryAddress}</span>
                  </div>
                  <span className="text-base font-extrabold text-brand">
                    {formatINR(order.grandTotal)}
                  </span>
                </div>
                {order.trackingNote && (
                  <p className="text-xs text-muted-foreground">
                    <strong>Dispatch Note:</strong> {order.trackingNote}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Invoice Modal */}
      <Dialog open={Boolean(invoiceOrder)} onOpenChange={(o) => !o && setInvoiceOrder(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Tax Invoice — {invoiceOrder?.orderNumber}</DialogTitle>
            <DialogDescription>
              Billed to: {builderProfile?.companyName ?? 'Builder'} (GSTIN: {builderProfile?.gstNumber ?? 'N/A'})
            </DialogDescription>
          </DialogHeader>
          {invoiceOrder && (
            <div className="space-y-3 text-sm">
              <div className="divide-y divide-border rounded-lg border border-border">
                {invoiceOrder.items.map((it) => (
                  <div key={it.id} className="flex justify-between p-2.5">
                    <div>
                      <p className="font-semibold text-ink">{it.itemName}</p>
                      <p className="text-xs text-muted-foreground">
                        {it.quantity} {it.unit} × {formatINR(it.unitPrice)} (+{it.gstRate}% GST)
                      </p>
                    </div>
                    <span className="font-bold text-ink">{formatINR(it.lineTotal)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-2 text-base font-extrabold">
                <span>Invoice Total</span>
                <span className="text-brand">{formatINR(invoiceOrder.grandTotal)}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Place Direct Order Modal */}
      <Dialog open={placeOpen} onOpenChange={setPlaceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Place Direct Material Order</DialogTitle>
          </DialogHeader>
          <form onSubmit={handlePlaceDirectOrder} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={projectId || projects[0]?.id || ''} onValueChange={setProjectId}>
                <SelectTrigger>
                  <SelectValue />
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
            <div className="space-y-1.5">
              <Label>Material / Product Name</Label>
              <Input required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="UltraTech OPC 53 Cement" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1.5">
                <Label>Qty</Label>
                <Input type="number" min={1} required value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label>Unit</Label>
                <Input required value={unit} onChange={(e) => setUnit(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Rate (INR)</Label>
                <Input type="number" min={0} required value={unitPrice} onChange={(e) => setUnitPrice(Number(e.target.value))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Site Delivery Address</Label>
              <Input required value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as Order['paymentMethod'])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upi">UPI</SelectItem>
                  <SelectItem value="cod">Pay on Delivery</SelectItem>
                  <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  <SelectItem value="credit">Trade Credit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setPlaceOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Submit Order
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
