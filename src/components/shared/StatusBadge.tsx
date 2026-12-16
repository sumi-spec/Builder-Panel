import { Badge, type BadgeProps } from '@/components/ui/badge';

const STATUS_MAP: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  // Verification
  pending: { label: 'Pending Review', variant: 'warning' },
  under_review: { label: 'Under Review', variant: 'info' },
  verified: { label: 'Verified', variant: 'success' },
  rejected: { label: 'Rejected', variant: 'destructive' },
  // Projects
  planning: { label: 'Planning', variant: 'info' },
  active: { label: 'Active', variant: 'success' },
  on_hold: { label: 'On Hold', variant: 'warning' },
  completed: { label: 'Completed', variant: 'default' },
  archived: { label: 'Archived', variant: 'secondary' },
  // Quotations
  draft: { label: 'Draft', variant: 'secondary' },
  submitted: { label: 'Submitted', variant: 'info' },
  priced_by_admin: { label: 'Priced', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  converted_to_order: { label: 'Converted', variant: 'default' },
  // Orders
  placed: { label: 'Placed', variant: 'info' },
  confirmed: { label: 'Confirmed', variant: 'default' },
  dispatched: { label: 'Dispatched', variant: 'warning' },
  in_transit: { label: 'In Transit', variant: 'info' },
  delivered: { label: 'Delivered', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'destructive' },
  // Payments
  unpaid: { label: 'Unpaid', variant: 'destructive' },
  partial: { label: 'Partial', variant: 'warning' },
  paid: { label: 'Paid', variant: 'success' },
  cod: { label: 'Pay on Delivery', variant: 'info' },
  // Tasks
  todo: { label: 'To Do', variant: 'secondary' },
  in_progress: { label: 'In Progress', variant: 'info' },
  review: { label: 'In Review', variant: 'warning' },
  done: { label: 'Done', variant: 'success' },
};

export function StatusBadge({ status }: { status: string }) {
  const mapped = STATUS_MAP[status] ?? {
    label: status.replace(/_/g, ' '),
    variant: 'secondary' as const,
  };
  return <Badge variant={mapped.variant}>{mapped.label}</Badge>;
}
