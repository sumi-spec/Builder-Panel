import { useQuery } from '@tanstack/react-query';
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/formatters';

interface AuditRow {
  id: string;
  actorUid: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

export function AdminAuditPage() {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async (): Promise<AuditRow[]> => {
      if (!db) return [];
      const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as AuditRow), id: d.id }));
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Audit Logs"
        description="Immutable Cloud Function audit trail for KYC approvals, catalog imports, quote pricing, and order updates."
      />
      <Card>
        <CardHeader>
          <CardTitle>Recent Administrative Actions</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading audit logs...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No admin actions logged yet.</p>
          ) : (
            <div className="divide-y divide-border text-sm">
              {logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{l.action}</Badge>
                    <span className="text-ink-2">
                      {l.targetType} ({l.targetId})
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Actor: {l.actorUid} · {formatDate(l.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
