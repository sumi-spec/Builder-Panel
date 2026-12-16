import { useQuery } from '@tanstack/react-query';
import { Building2, FileSpreadsheet, Package, ShoppingCart } from 'lucide-react';
import { listAllBuildersAdmin } from '@/services/firestore/buildersService';
import { listMaterials } from '@/services/firestore/materialsService';
import { listAllOrdersAdmin, listAllQuotationsAdmin } from '@/services/firestore/adminService';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { formatINR } from '@/utils/formatters';

export function AdminDashboardPage() {
  const { data: builders = [] } = useQuery({
    queryKey: ['admin-builders'],
    queryFn: () => listAllBuildersAdmin(),
  });
  const { data: materials = [] } = useQuery({
    queryKey: ['admin-materials'],
    queryFn: () => listMaterials({ maxItems: 500 }),
  });
  const { data: quotations = [] } = useQuery({
    queryKey: ['admin-quotations'],
    queryFn: listAllQuotationsAdmin,
  });
  const { data: orders = [] } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: listAllOrdersAdmin,
  });

  const pendingKyc = builders.filter((b) => b.verificationStatus === 'under_review' || b.verificationStatus === 'pending').length;
  const gmv = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.grandTotal, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="BuildMore Admin Operations"
        description="Monitor platform-wide builder KYC approvals, catalog SKUs, quotations, and order fulfillment."
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Registered Builders"
          value={builders.length}
          sublabel={`${pendingKyc} awaiting verification`}
          icon={<Building2 className="h-5 w-5" />}
        />
        <StatCard
          label="Catalog SKUs"
          value={materials.length}
          icon={<Package className="h-5 w-5" />}
          tone="default"
        />
        <StatCard
          label="Active Quotations"
          value={quotations.length}
          icon={<FileSpreadsheet className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          label="Platform Order Volume"
          value={formatINR(gmv)}
          sublabel={`${orders.length} total orders`}
          icon={<ShoppingCart className="h-5 w-5" />}
          tone="success"
        />
      </div>
    </div>
  );
}
