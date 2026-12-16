import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, FolderOpen, Loader2, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import {
  downloadProjectDocument,
  deleteProjectDocument,
  listProjectDocuments,
  uploadProjectDocument,
} from '@/services/firestore/documentsService';
import type { DocumentFolder, ProjectDocument } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate, formatFileSize } from '@/utils/formatters';
import { saveBlobAsFile } from '@/utils/download';

export function DocumentsPage() {
  const { firebaseUser, userProfile } = useAuth();
  const builderId = userProfile?.builderId ?? '';
  const queryClient = useQueryClient();

  const [projectId, setProjectId] = useState<string>('');
  const [folder, setFolder] = useState<DocumentFolder>('drawings');
  const [visibility, setVisibility] = useState<ProjectDocument['visibility']>('builder_team');
  const [folderFilter, setFolderFilter] = useState<string>('all');
  const [uploading, setUploading] = useState(false);

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId),
    enabled: Boolean(builderId),
  });

  const activeProjectId = projectId || projects[0]?.id || '';

  const { data: docs = [] } = useQuery({
    queryKey: ['documents', builderId],
    queryFn: () => listProjectDocuments(builderId),
    enabled: Boolean(builderId),
  });

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => folderFilter === 'all' || d.folder === folderFilter);
  }, [docs, folderFilter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !builderId || !activeProjectId || !firebaseUser) {
      toast.error('Select a project first.');
      return;
    }

    setUploading(true);
    try {
      await uploadProjectDocument({
        builderId,
        projectId: activeProjectId,
        folder,
        visibility,
        uploadedBy: firebaseUser.uid,
        uploadedByName: userProfile?.displayName || 'Builder',
        file,
      });
      toast.success(`Uploaded ${file.name}`);
      await queryClient.invalidateQueries({ queryKey: ['documents', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Project Document Vault"
        description="Upload and organize site drawings, PDFs, estimates, invoices, and photos with role-scoped access."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-brand" /> Upload Project File
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-4 items-end">
          <div className="space-y-1.5">
            <Label>Project</Label>
            <Select value={activeProjectId} onValueChange={setProjectId}>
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
          <div className="space-y-1.5">
            <Label>Folder</Label>
            <Select value={folder} onValueChange={(v) => setFolder(v as DocumentFolder)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="drawings">Drawings (PDF/DWG)</SelectItem>
                <SelectItem value="estimates">Estimates & BOQs</SelectItem>
                <SelectItem value="invoices">Invoices</SelectItem>
                <SelectItem value="photos">Site Photos</SelectItem>
                <SelectItem value="contracts">Contracts</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Access Permission</Label>
            <Select
              value={visibility}
              onValueChange={(v) => setVisibility(v as ProjectDocument['visibility'])}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="builder_team">All Project Team</SelectItem>
                <SelectItem value="managers_only">Managers & Owner Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Select File (Max 15 MB)</Label>
            <div className="flex items-center gap-2">
              <Input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.dwg,.dxf"
                disabled={!activeProjectId || uploading}
                onChange={handleUpload}
              />
              {uploading && <Loader2 className="h-4 w-4 animate-spin text-brand" />}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Select value={folderFilter} onValueChange={setFolderFilter}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Folders</SelectItem>
            <SelectItem value="drawings">Drawings</SelectItem>
            <SelectItem value="estimates">Estimates</SelectItem>
            <SelectItem value="invoices">Invoices</SelectItem>
            <SelectItem value="photos">Site Photos</SelectItem>
            <SelectItem value="contracts">Contracts</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredDocs.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="h-6 w-6" />}
          title="No documents uploaded"
          description="Upload drawings, invoices, estimates, or site photos above."
        />
      ) : (
        <div className="rounded-[var(--radius)] border border-border bg-surface divide-y divide-border">
          {filteredDocs.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-5 w-5 text-brand shrink-0" />
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">{d.fileName}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatFileSize(d.sizeBytes)} · Uploaded {formatDate(d.createdAt)} by{' '}
                    {d.uploadedByName ?? 'Team'}
                  </p>
                  {d.aiSummary && (
                    <p className="mt-1 text-xs text-ink-2">
                      <strong>AI Summary:</strong> {d.aiSummary}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="capitalize">{d.folder}</Badge>
                <Badge variant={d.visibility === 'managers_only' ? 'warning' : 'outline'}>
                  {d.visibility === 'managers_only' ? 'Managers Only' : 'Team'}
                </Badge>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    try {
                      saveBlobAsFile(await downloadProjectDocument(d), d.fileName);
                    } catch (error) {
                      toast.error(error instanceof Error ? error.message : 'Download failed');
                    }
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={async () => {
                    await deleteProjectDocument(d);
                    toast.success('Document removed.');
                    await queryClient.invalidateQueries({ queryKey: ['documents', builderId] });
                  }}
                >
                  <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
