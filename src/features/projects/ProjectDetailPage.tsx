import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Camera, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { getProjectById } from '@/services/firestore/projectsService';
import {
  downloadProjectDocument,
  listProjectDocuments,
  uploadProjectDocument,
} from '@/services/firestore/documentsService';
import { listTasks } from '@/services/firestore/teamService';
import { listRequirements } from '@/services/firestore/requirementsService';
import { listExpenses } from '@/services/firestore/expensesService';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { formatDate, formatINR } from '@/utils/formatters';

export function ProjectDetailPage() {
  const { projectId = '' } = useParams();
  const { firebaseUser, userProfile } = useAuth();
  const builderId = userProfile?.builderId ?? '';
  const queryClient = useQueryClient();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const { data: project, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => getProjectById(projectId),
    enabled: Boolean(projectId),
  });

  const { data: requirements = [] } = useQuery({
    queryKey: ['requirements', builderId, projectId],
    queryFn: () => listRequirements(builderId, projectId),
    enabled: Boolean(builderId && projectId),
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses', builderId, projectId],
    queryFn: () => listExpenses(builderId, projectId),
    enabled: Boolean(builderId && projectId),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', builderId, projectId],
    queryFn: () => listTasks(builderId, projectId),
    enabled: Boolean(builderId && projectId),
  });

  const { data: docs = [] } = useQuery({
    queryKey: ['documents', builderId, projectId],
    queryFn: () => listProjectDocuments(builderId, projectId),
    enabled: Boolean(builderId && projectId),
  });
  const photoDocs = useMemo(() => docs.filter((document) => document.folder === 'photos'), [docs]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    let objectUrls: string[] = [];

    void Promise.all(
      photoDocs.map(async (document) => {
        const blob = await downloadProjectDocument(document);
        const url = URL.createObjectURL(blob);
        return [document.id, url] as const;
      }),
    )
      .then((entries) => {
        objectUrls = entries.map(([, url]) => url);
        if (active) setPhotoUrls(Object.fromEntries(entries));
        else objectUrls.forEach((url) => URL.revokeObjectURL(url));
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(error instanceof Error ? error.message : 'Project photos could not be loaded.');
        }
      });

    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [photoDocs]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !project || !builderId || !firebaseUser) return;
    setUploadingPhoto(true);
    try {
      await uploadProjectDocument({
        builderId,
        projectId: project.id,
        folder: 'photos',
        visibility: 'builder_team',
        uploadedBy: firebaseUser.uid,
        uploadedByName: userProfile?.displayName || 'Builder',
        file,
      });
      toast.success('Site photo uploaded.');
      await queryClient.invalidateQueries({ queryKey: ['documents', builderId, projectId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading project details...</p>;
  if (!project) return <p className="text-sm text-muted-foreground">Project not found.</p>;

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={`${project.projectType} · ${project.location}`}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={project.status} />
            <Button asChild variant="outline" size="sm">
              <Link to="/projects">
                <ArrowLeft className="h-4 w-4" /> All Projects
              </Link>
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Project Budget</p>
            <p className="mt-1 text-xl font-bold text-ink">{formatINR(project.budgetAmount)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Actual Spend</p>
            <p className="mt-1 text-xl font-bold text-brand">{formatINR(totalSpent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">BOQ Items / Open Tasks</p>
            <p className="mt-1 text-xl font-bold text-ink">
              {requirements.length} / {tasks.filter((t) => t.status !== 'done').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Completion ({project.progressPercent}%)</p>
            <Progress value={project.progressPercent} className="mt-3" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Site Overview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="flex items-center gap-1.5 text-ink-2">
              <MapPin className="h-4 w-4 text-brand" /> {project.location}{' '}
              {project.pincode ? `(${project.pincode})` : ''}
            </p>
            <p className="text-ink-2">
              Timeline: <strong>{formatDate(project.startDate)}</strong> to{' '}
              <strong>{formatDate(project.expectedEndDate)}</strong>
            </p>
            {project.description && <p className="text-muted-foreground">{project.description}</p>}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button asChild size="sm" variant="soft">
                <Link to="/materials">Add Material Requirements</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/expenses">Log Expense</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/documents">Documents ({docs.length})</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Camera className="h-4 w-4 text-brand" /> Site Photos
            </CardTitle>
            <label className="cursor-pointer">
              <span className="inline-flex h-8 items-center rounded-md border border-border bg-surface-2 px-3 text-xs font-semibold hover:bg-brand-soft">
                {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
              </span>
              <Input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={uploadingPhoto}
                onChange={handlePhotoUpload}
              />
            </label>
          </CardHeader>
          <CardContent>
            {photoDocs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No site progress photos uploaded yet.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {photoDocs.map((photo) => (
                  <a
                    key={photo.id}
                    href={photoUrls[photo.id]}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-lg border border-border"
                  >
                    {photoUrls[photo.id] ? (
                      <img src={photoUrls[photo.id]} alt={photo.fileName} className="h-24 w-full object-cover" />
                    ) : (
                      <div className="h-24 w-full animate-pulse bg-surface-2" />
                    )}
                  </a>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
