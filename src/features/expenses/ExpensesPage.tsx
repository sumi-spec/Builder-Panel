import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Loader2, Plus, Trash2, Wallet } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import {
  createExpense,
  deleteExpense,
  fetchProjectBudgetSummary,
  listExpenses,
} from '@/services/firestore/expensesService';
import { expenseSchema } from '@/utils/validators';
import { downloadExpenseReportPdf } from '@/utils/pdfGenerator';
import type { Expense, ExpenseCategory } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { DataTable, type ColumnDef } from '@/components/shared/DataTable';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate, formatINR } from '@/utils/formatters';

export function ExpensesPage() {
  const { firebaseUser, builderId, builderProfile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    projectId: '',
    category: 'material' as ExpenseCategory,
    vendorName: '',
    description: '',
    amount: 0,
    expenseDate: new Date().toISOString().slice(0, 10),
  });

  const {
    data: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
  } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId!),
    enabled: Boolean(builderId),
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ['expenses', builderId, projectFilter],
    queryFn: () =>
      listExpenses(builderId!, projectFilter !== 'all' ? projectFilter : undefined),
    enabled: Boolean(builderId),
  });

  const { data: budgetRows = [] } = useQuery({
    queryKey: ['budget-summary', builderId],
    queryFn: () => fetchProjectBudgetSummary(builderId!),
    enabled: Boolean(builderId),
  });

  const handleOpenExpense = () => {
    if (!builderId) {
      toast.error('Save your Builder Profile before logging an expense.');
      navigate('/profile');
      return;
    }
    if (projectsError) {
      toast.error('Unable to load projects. Please refresh and try again.');
      return;
    }
    if (projects.length === 0) {
      toast.info('Create a project first.');
      navigate('/projects');
      return;
    }
    setDialogOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = form.projectId || projects[0]?.id || '';
    const parsed = expenseSchema.safeParse({ ...form, projectId: targetProject });
    if (!parsed.success || !firebaseUser || !builderId) {
      toast.error(parsed.success ? 'Missing user context' : parsed.error.errors[0]?.message);
      return;
    }

    setSaving(true);
    try {
      await createExpense({
        firestoreBuilderId: builderId,
        firestoreProjectId: parsed.data.projectId,
        category: parsed.data.category,
        vendorName: parsed.data.vendorName,
        description: parsed.data.description,
        amount: parsed.data.amount,
        expenseDate: parsed.data.expenseDate,
        createdByUid: firebaseUser.uid,
      });
      toast.success('Expense recorded.');
      setDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ['expenses', builderId] });
      await queryClient.invalidateQueries({ queryKey: ['budget-summary', builderId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-metrics', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = 'Date,Project,Category,Vendor,Description,Amount\n';
    const rows = expenses
      .map(
        (e) =>
          `"${e.expenseDate}","${e.projectName ?? ''}","${e.category}","${e.vendorName}","${e.description.replace(/"/g, '""')}",${e.amount}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `buildmore-expenses-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const columns: ColumnDef<Expense>[] = [
    { key: 'date', header: 'Date', sortValue: (r) => r.expenseDate, render: (r) => formatDate(r.expenseDate) },
    { key: 'project', header: 'Project', render: (r) => r.projectName ?? '—' },
    { key: 'category', header: 'Category', render: (r) => <span className="capitalize font-medium">{r.category}</span> },
    { key: 'vendor', header: 'Vendor', render: (r) => r.vendorName },
    { key: 'desc', header: 'Description', render: (r) => r.description },
    {
      key: 'amount',
      header: 'Amount',
      sortValue: (r) => r.amount,
      render: (r) => <span className="font-bold text-ink">{formatINR(r.amount)}</span>,
    },
    {
      key: 'actions',
      header: '',
      render: (r) => (
        <Button
          type="button"
          size="icon"
          variant="ghost"
          onClick={async () => {
            await deleteExpense(r.id);
            await queryClient.invalidateQueries({ queryKey: ['expenses', builderId] });
            await queryClient.invalidateQueries({ queryKey: ['budget-summary', builderId] });
          }}
        >
          <Trash2 className="h-4 w-4 text-[var(--danger)]" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budget & Expense Management"
        description="Track material, labour, transportation, and additional site expenses against approved project budgets."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleExportCsv} disabled={expenses.length === 0}>
              <Download className="h-4 w-4" /> CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => downloadExpenseReportPdf({ expenses, builder: builderProfile })}
              disabled={expenses.length === 0}
            >
              <Download className="h-4 w-4" /> PDF Report
            </Button>
            <Button
              type="button"
              onClick={handleOpenExpense}
              disabled={authLoading || projectsLoading}
            >
              <Plus className="h-4 w-4" /> Log Expense
            </Button>
          </div>
        }
      />

      {/* Budget vs Actual Utilization */}
      {budgetRows.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Estimated Budget vs. Actual Expenditure</CardTitle>
            <CardDescription>Real-time SQL budget utilization across projects</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            {budgetRows.map((b) => (
              <div key={b.project_id} className="rounded-lg border border-border p-3 space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">{b.project_name}</span>
                  <span className="text-xs font-semibold text-brand">{b.utilization_percent}% utilized</span>
                </div>
                <Progress value={Math.min(100, b.utilization_percent)} />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Spent: {formatINR(b.actual_spent)}</span>
                  <span>Budget: {formatINR(b.budget_amount)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-60">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        data={expenses}
        columns={columns}
        getRowKey={(r) => r.id}
        searchPlaceholder="Search expenses by vendor or description..."
        searchFilter={(r, q) =>
          r.vendorName.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q)
        }
        emptySlot={
          <div className="rounded-[var(--radius)] border border-dashed border-border bg-surface p-8 text-center text-sm text-muted-foreground">
            <Wallet className="mx-auto mb-2 h-6 w-6 text-brand" />
            No expenses recorded yet. Click "Log Expense" to start tracking site spend.
          </div>
        }
      />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Construction Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select
                value={form.projectId || projects[0]?.id || ''}
                onValueChange={(v) => setForm({ ...form, projectId: v })}
              >
                <SelectTrigger>
                  <SelectValue />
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
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v as ExpenseCategory })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="material">Material</SelectItem>
                    <SelectItem value="labour">Labour</SelectItem>
                    <SelectItem value="transportation">Transportation</SelectItem>
                    <SelectItem value="additional">Additional</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input
                  type="date"
                  required
                  value={form.expenseDate}
                  onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Vendor / Payee</Label>
              <Input
                required
                value={form.vendorName}
                onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
                placeholder="BuildMore Hub / Labour Contractor"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="50 bags cement + unloading labour"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Amount (INR)</Label>
              <Input
                type="number"
                min={1}
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
