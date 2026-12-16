import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import {
  createProject,
  listProjectsByBuilder,
} from '@/services/firestore/projectsService';
import type { ProjectStatus, ProjectType } from '@/types/domain';
import { formatINR } from '@/utils/formatters';
import { projectSchema } from '@/utils/validators';

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const { firebaseUser, builderId } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    location: '',
    pincode: '',
    projectType: 'residential' as ProjectType,
    budgetAmount: '2500000',
    startDate: new Date().toISOString().slice(0, 10),
    expectedEndDate: new Date(Date.now() + 180 * 86400000)
      .toISOString()
      .slice(0, 10),
    status: 'active' as ProjectStatus,
    progressPercent: '0',
    description: '',
  });

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId!),
    enabled: Boolean(builderId),
  });

  const createMutation = useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects', builderId] });
      toast.success('Project created');
      setDialogOpen(false);
      setFormError(null);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : 'Failed to create project.';
      setFormError(msg);
      toast.error(msg);
    },
  });

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [projects, search, statusFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!builderId || !firebaseUser) {
      setFormError('Builder profile is required before creating projects.');
      return;
    }

    const parsed = projectSchema.safeParse({
      ...form,
      budgetAmount: Number(form.budgetAmount),
      progressPercent: Number(form.progressPercent),
    });

    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message || 'Invalid project details.');
      return;
    }

    createMutation.mutate({
      builderId,
      createdBy: firebaseUser.uid,
      ...parsed.data,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Construction Projects"
        description="Track active sites, budgets, timelines, and site progress."
        actions={
          <Button type="button" onClick={() => setDialogOpen(true)}>
            <Plus className="h-4 w-4" />
            New Project
          </Button>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by project name or location..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'planning', 'active', 'on_hold', 'completed'] as const).map(
            (st) => (
              <Button
                key={st}
                type="button"
                size="sm"
                variant={statusFilter === st ? 'default' : 'outline'}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'all' ? 'All' : st.replace('_', ' ')}
              </Button>
            ),
          )}
        </div>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Loading projects...
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-6 w-6" />}
          title="No matching projects"
          description="Create a new project or adjust your status/search filters."
          action={
            <Button type="button" onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              Create Project
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((project) => (
            <Card key={project.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-ink">{project.name}</h3>
                    <p className="text-xs text-muted-foreground">{project.location}</p>
                  </div>
                  <StatusBadge status={project.status} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground capitalize">
                    {project.projectType}
                  </span>
                  <span className="font-bold text-ink">
                    {formatINR(project.budgetAmount)}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Progress</span>
                    <span>{project.progressPercent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                    <div
                      className="h-full bg-brand transition-all"
                      style={{ width: `${project.progressPercent}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Construction Project</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            {formError && (
              <div className="rounded-[var(--radius-sm)] border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="proj-name">Project Name</Label>
                <Input
                  id="proj-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Skyline Residency Phase 2"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="proj-location">Location</Label>
                <Input
                  id="proj-location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="Whitefield, Bengaluru"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="proj-pincode">Pincode</Label>
                <Input
                  id="proj-pincode"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="560066"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="proj-type">Project Type</Label>
                <select
                  id="proj-type"
                  className="flex h-10 w-full rounded-[var(--radius-sm)] border border-input bg-surface px-3 text-sm"
                  value={form.projectType}
                  onChange={(e) =>
                    setForm({ ...form, projectType: e.target.value as ProjectType })
                  }
                >
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="interior">Interior</option>
                  <option value="renovation">Renovation</option>
                  <option value="industrial">Industrial</option>
                  <option value="infrastructure">Infrastructure</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="proj-budget">Budget (INR)</Label>
                <Input
                  id="proj-budget"
                  type="number"
                  min={0}
                  value={form.budgetAmount}
                  onChange={(e) => setForm({ ...form, budgetAmount: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="proj-start">Start Date</Label>
                <Input
                  id="proj-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="proj-end">Expected End Date</Label>
                <Input
                  id="proj-end"
                  type="date"
                  value={form.expectedEndDate}
                  onChange={(e) => setForm({ ...form, expectedEndDate: e.target.value })}
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Saving...' : 'Create Project'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
