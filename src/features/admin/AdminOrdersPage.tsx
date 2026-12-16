import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { listAllOrdersAdmin, updateOrderAdmin } from '@/services/firestore/adminService';
import type { OrderStatus, PaymentStatus } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate, formatINR } from '@/utils/formatters';

export function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: listAllOrdersAdmin,
  });

  const handleUpdate = async (
    orderId: string,
    payload: { status?: OrderStatus; paymentStatus?: PaymentStatus; trackingNote?: string },
  ) => {
    try {
      await updateOrderAdmin(orderId, payload);
      toast.success('Order updated.');
      await queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Order update failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Orders & Dispatch"
        description="Confirm orders, manage delivery status, and update payment reconciliation."
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading orders...</p>
      ) : orders.length === 0 ? (
        <p className="text-sm text-muted-foreground">No orders placed yet.</p>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const id = String(o.id);
            return (
              <Card key={id}>
                <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="flex flex-wrap items-center gap-2">
                      <span>{o.orderNumber}</span>
                      <StatusBadge status={o.status} />
                      <StatusBadge status={o.paymentStatus} />
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      Builder {o.builderId} · {o.projectName ?? 'Project'} ·{' '}
                      {o.deliveryAddress} · {formatDate(o.createdAt)}
                    </p>
                  </div>
                  <span className="text-lg font-extrabold text-brand">
                    {formatINR(o.grandTotal)}
                  </span>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-4 items-end">
                  <div className="space-y-1">
                    <Label>Order Status</Label>
                    <Select
                      value={o.status}
                      onValueChange={(v) => void handleUpdate(id, { status: v as OrderStatus })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="placed">Placed</SelectItem>
                        <SelectItem value="confirmed">Confirmed</SelectItem>
                        <SelectItem value="dispatched">Dispatched</SelectItem>
                        <SelectItem value="in_transit">In Transit</SelectItem>
                        <SelectItem value="delivered">Delivered</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Payment Status</Label>
                    <Select
                      value={o.paymentStatus}
                      onValueChange={(v) => void handleUpdate(id, { paymentStatus: v as PaymentStatus })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unpaid">Unpaid</SelectItem>
                        <SelectItem value="partial">Partial</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="cod">Pay on Delivery</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Dispatch / Vehicle Note</Label>
                    <Input
                      defaultValue={o.trackingNote ?? ''}
                      placeholder="Tempo KA-01-XX-1234"
                      onChange={(e) => setNotes((p) => ({ ...p, [id]: e.target.value }))}
                    />
                  </div>
                  <Button
                    variant="outline"
                    onClick={() =>
                      void handleUpdate(id, { trackingNote: notes[id] ?? o.trackingNote ?? '' })
                    }
                  >
                    Save Dispatch Note
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
