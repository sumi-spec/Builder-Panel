import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { listAllQuotationsAdmin, priceQuotationAdmin } from '@/services/firestore/adminService';
import type { Quotation, QuotationStatus } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDate, formatINR } from '@/utils/formatters';

export function AdminQuotationsPage() {
  const queryClient = useQueryClient();
  const [discounts, setDiscounts] = useState<Record<string, number>>({});
  const [transports, setTransports] = useState<Record<string, number>>({});

  const { data: quotations = [], isLoading } = useQuery({
    queryKey: ['admin-quotations'],
    queryFn: listAllQuotationsAdmin,
  });

  const handleUpdate = async (
    id: string,
    status: Extract<QuotationStatus, 'priced_by_admin' | 'approved'>,
    q: Quotation,
  ) => {
    try {
      await priceQuotationAdmin(id, {
        status,
        discountAmount: discounts[id] ?? q.discountAmount,
        transportCharge: transports[id] ?? q.transportCharge,
      });
      toast.success(`Quotation updated to ${status}.`);
      await queryClient.invalidateQueries({ queryKey: ['admin-quotations'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Quotations Desk"
        description="Review builder quote requests, apply trade discounts and transport charges, and approve pricing."
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading quotations...</p>
      ) : quotations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No quotations found.</p>
      ) : (
        <div className="space-y-4">
          {quotations.map((q) => {
            const id = String(q.id);
            return (
              <Card key={id}>
                <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <span>{q.quoteNumber}</span>
                      <StatusBadge status={q.status} />
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-1">
                      Builder {q.builderId} · {q.projectName ?? 'Project'} · {formatDate(q.createdAt)}
                    </p>
                  </div>
                  <span className="text-lg font-extrabold text-brand">
                    {formatINR(q.grandTotal)}
                  </span>
                </CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-4 items-end">
                  <div className="space-y-1">
                    <Label>Trade Discount (INR)</Label>
                    <Input
                      type="number"
                      min={0}
                      defaultValue={q.discountAmount}
                      onChange={(e) => setDiscounts((p) => ({ ...p, [id]: Number(e.target.value) }))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Transport Charge (INR)</Label>
                    <Input
                      type="number"
                      min={0}
                      defaultValue={q.transportCharge}
                      onChange={(e) => setTransports((p) => ({ ...p, [id]: Number(e.target.value) }))}
                    />
                  </div>
                  <Button
                    variant="soft"
                    onClick={() => void handleUpdate(id, 'priced_by_admin', q)}
                  >
                    Issue Quote Price
                  </Button>
                  <Button onClick={() => void handleUpdate(id, 'approved', q)}>
                    Approve Quote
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
