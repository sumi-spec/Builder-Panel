import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Calculator,
  FolderKanban,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import { formatINR } from '@/utils/formatters';

export function DashboardPage() {
  const navigate = useNavigate();
  const { userProfile, builderProfile, builderId, isAdmin } = useAuth();

  const { data: projects = [] } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId!),
    enabled: Boolean(builderId),
  });

  const activeProjects = projects.filter((p) => p.status === 'active').length;
  const totalBudget = projects.reduce((sum, p) => sum + p.budgetAmount, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${userProfile?.displayName || 'Builder'}`}
        description={
          builderProfile
            ? `${builderProfile.companyName} • ${builderProfile.city}, ${builderProfile.state}`
            : 'Manage your construction sites, material BOQs, quotations, and team.'
        }
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => navigate('/calculators')}>
              <Calculator className="h-4 w-4" />
              Qty Calculators
            </Button>
            <Button type="button" onClick={() => navigate('/projects')}>
              <Plus className="h-4 w-4" />
              New Project
            </Button>
          </>
        }
      />

      {builderProfile && builderProfile.verificationStatus !== 'verified' && (
        <Card className="border-brand-line bg-brand-soft/60">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <div>
                <p className="text-sm font-bold text-ink">
                  Builder KYC Status:{' '}
                  <StatusBadge status={builderProfile.verificationStatus} />
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Review your GSTIN ({builderProfile.gstNumber}) and PAN details in your
                  Builder Profile while BuildMore Admin verifies your account.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/profile')}
            >
              View Builder Profile
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Projects"
          value={projects.length}
          sublabel={`${activeProjects} active sites`}
          icon={<FolderKanban className="h-5 w-5" />}
          tone="brand"
        />
        <StatCard
          label="Total Planned Budget"
          value={formatINR(totalBudget)}
          sublabel="Across all builder projects"
          icon={<Wallet className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="KYC Verification"
          value={(builderProfile?.verificationStatus ?? 'pending').toUpperCase()}
          sublabel={builderProfile?.gstNumber || 'Not submitted'}
          icon={<Building2 className="h-5 w-5" />}
          tone={
            builderProfile?.verificationStatus === 'verified' ? 'success' : 'warning'
          }
        />
        <StatCard
          label="Access Role"
          value={(userProfile?.role ?? 'builder_owner').replace(/_/g, ' ')}
          sublabel={isAdmin ? 'Admin claims active' : 'Builder workspace'}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="default"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-bold">Recent Projects</CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => navigate('/projects')}
          >
            View all
          </Button>
        </CardHeader>
        <CardContent>
          {projects.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-sm font-medium text-muted-foreground">
                No projects yet. Create your first construction project to start
                managing BOQs and expenses.
              </p>
              <Button
                type="button"
                className="mt-4"
                onClick={() => navigate('/projects')}
              >
                <Plus className="h-4 w-4" />
                Create First Project
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {projects.slice(0, 5).map((project) => (
                <div
                  key={project.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">{project.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {project.location} • {project.projectType}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-ink">
                      {formatINR(project.budgetAmount)}
                    </span>
                    <StatusBadge status={project.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
