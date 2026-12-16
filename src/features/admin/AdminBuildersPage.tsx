import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  downloadBuilderKycDocument,
  listAllBuildersAdmin,
} from '@/services/firestore/buildersService';
import { verifyBuilderAdmin } from '@/services/firestore/adminService';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { saveBlobAsFile } from '@/utils/download';

export function AdminBuildersPage() {
  const queryClient = useQueryClient();
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const { data: builders = [], isLoading } = useQuery({
    queryKey: ['admin-builders'],
    queryFn: () => listAllBuildersAdmin(),
  });

  const handleDecision = async (
    builderId: string,
    status: 'verified' | 'rejected',
  ) => {
    try {
      await verifyBuilderAdmin(
        builderId,
        status,
        status === 'rejected' ? rejectReasons[builderId] || 'Incomplete KYC documents' : undefined,
      );
      toast.success(`Builder marked as ${status}.`);
      await queryClient.invalidateQueries({ queryKey: ['admin-builders'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Builder Accounts & KYC Verification"
        description="Inspect GSTIN, PAN, and uploaded certificates to approve or reject builder registrations."
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading builder accounts...</p>
      ) : builders.length === 0 ? (
        <p className="text-sm text-muted-foreground">No builders registered yet.</p>
      ) : (
        <div className="space-y-4">
          {builders.map((b) => (
            <Card key={b.id}>
              <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span>{b.companyName}</span>
                    <StatusBadge status={b.verificationStatus} />
                  </CardTitle>
                  <p className="text-xs text-muted-foreground mt-1">
                    Owner: {b.ownerName} · {b.email} · {b.phone} · {b.city} ({b.pincode})
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    onClick={() => void handleDecision(b.id, 'verified')}
                    disabled={b.verificationStatus === 'verified'}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve KYC
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => void handleDecision(b.id, 'rejected')}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="grid sm:grid-cols-3 gap-2 rounded-lg bg-surface-2 p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">GSTIN:</span>{' '}
                    <strong className="text-ink">{b.gstNumber || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">PAN:</span>{' '}
                    <strong className="text-ink">{b.panNumber || '—'}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Documents:</span>{' '}
                    <strong className="text-ink">{b.documents?.length ?? 0}</strong>
                  </div>
                </div>

                {(b.documents ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {b.documents.map((docItem) => (
                      <Button
                        key={docItem.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            saveBlobAsFile(
                              await downloadBuilderKycDocument(docItem.storagePath),
                              docItem.name,
                            );
                          } catch (error) {
                            toast.error(error instanceof Error ? error.message : 'Download failed');
                          }
                        }}
                      >
                        <FileText className="h-3.5 w-3.5 text-brand" />
                        {docItem.type.replace(/_/g, ' ')}: {docItem.name}
                      </Button>
                    ))}
                  </div>
                )}

                <Input
                  placeholder="Optional rejection reason..."
                  value={rejectReasons[b.id] ?? ''}
                  onChange={(e) =>
                    setRejectReasons((prev) => ({ ...prev, [b.id]: e.target.value }))
                  }
                  className="max-w-md text-xs h-8"
                />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
