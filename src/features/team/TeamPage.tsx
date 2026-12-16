import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, Loader2, Plus, Trash2, UserPlus, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { apiRequest } from '@/lib/apiClient';
import { listProjectsByBuilder } from '@/services/firestore/projectsService';
import {
  createTask,
  deleteTask,
  listActivityLogs,
  listProjectMembers,
  listTasks,
  removeProjectMember,
  updateTask,
} from '@/services/firestore/teamService';
import type { ProjectMember, TaskPriority, TaskStatus, TeamPermissions } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDate } from '@/utils/formatters';

const DEFAULT_PERMS: TeamPermissions = {
  canEditProject: false,
  canManageMaterials: true,
  canApproveQuotes: false,
  canPlaceOrders: false,
  canManageExpenses: false,
  canUploadDocs: true,
};

export function TeamPage() {
  const { firebaseUser, builderId, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Invite modal state
  const [inviteOpen, setInviteOpen] = useState(false);
  const [invProjectId, setInvProjectId] = useState('');
  const [invName, setInvName] = useState('');
  const [invEmail, setInvEmail] = useState('');
  const [invRole, setInvRole] = useState<ProjectMember['role']>('site_engineer');
  const [perms, setPerms] = useState<TeamPermissions>(DEFAULT_PERMS);
  const [submitting, setSubmitting] = useState(false);

  // Task modal state
  const [taskOpen, setTaskOpen] = useState(false);
  const [taskProjectId, setTaskProjectId] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskDueDate, setTaskDueDate] = useState('');

  const {
    data: projects = [],
    isLoading: projectsLoading,
    isError: projectsError,
  } = useQuery({
    queryKey: ['projects', builderId],
    queryFn: () => listProjectsByBuilder(builderId!),
    enabled: Boolean(builderId),
  });

  const { data: members = [] } = useQuery({
    queryKey: ['project-members', builderId],
    queryFn: () => listProjectMembers(builderId!),
    enabled: Boolean(builderId),
  });

  const { data: tasks = [] } = useQuery({
    queryKey: ['tasks', builderId],
    queryFn: () => listTasks(builderId!),
    enabled: Boolean(builderId),
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['activity-logs', builderId],
    queryFn: () => listActivityLogs(builderId!, 40),
    enabled: Boolean(builderId),
  });

  const handleOpenInvite = () => {
    if (!builderId) {
      toast.error('Save your Builder Profile before inviting team members.');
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
    setInviteOpen(true);
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = invProjectId || projects[0]?.id;
    if (!targetProject) {
      toast.error('Create a project before assigning team members.');
      return;
    }

    setSubmitting(true);
    try {
      if (!builderId) {
        throw new Error('Builder profile is required before inviting team members.');
      }
      await apiRequest<{ memberId: string; inviteStatus: 'invited'; expiresAt: string }>('/team/invite', {
        method: 'POST',
        body: JSON.stringify({
        projectId: targetProject,
        email: invEmail.trim().toLowerCase(),
        displayName: invName.trim(),
        role: invRole,
        permissions: perms,
        }),
      });
      toast.success(`Invitation email sent to ${invEmail.trim()}. It expires in 7 days.`);
      setInviteOpen(false);
      setInvName('');
      setInvEmail('');
      await queryClient.invalidateQueries({ queryKey: ['project-members', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Invitation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = taskProjectId || projects[0]?.id;
    if (!targetProject || !builderId || !firebaseUser) return;

    setSubmitting(true);
    try {
      await createTask({
        builderId,
        projectId: targetProject,
        title: taskTitle.trim(),
        priority: taskPriority,
        status: 'todo',
        dueDate: taskDueDate || undefined,
        createdBy: firebaseUser.uid,
      });
      toast.success('Task assigned.');
      setTaskOpen(false);
      setTaskTitle('');
      await queryClient.invalidateQueries({ queryKey: ['tasks', builderId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to create task');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team, Tasks & Activity"
        description="Assign project managers and site engineers, manage permissions, and track execution tasks."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setTaskOpen(true)} disabled={projects.length === 0}>
              <Plus className="h-4 w-4" /> New Task
            </Button>
            <Button
              type="button"
              onClick={handleOpenInvite}
              disabled={authLoading || projectsLoading}
            >
              <UserPlus className="h-4 w-4" /> Invite Member
            </Button>
          </div>
        }
      />

      <Tabs defaultValue="members">
        <TabsList>
          <TabsTrigger value="members">Team Members ({members.length})</TabsTrigger>
          <TabsTrigger value="tasks">Project Tasks ({tasks.length})</TabsTrigger>
          <TabsTrigger value="activity">Activity Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="members">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-4 w-4 text-brand" /> Assigned Staff & Permissions
              </CardTitle>
            </CardHeader>
            <CardContent>
              {members.length === 0 ? (
                <p className="text-sm text-muted-foreground">No team members invited yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {members.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-bold text-ink">{m.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {m.email} · Role: <span className="capitalize">{m.role.replace(/_/g, ' ')}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={m.inviteStatus} />
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={async () => {
                            await removeProjectMember(m.id);
                            await queryClient.invalidateQueries({ queryKey: ['project-members', builderId] });
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tasks">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-brand" /> Site Task Board
              </CardTitle>
              <CardDescription>Update task status directly as site work progresses</CardDescription>
            </CardHeader>
            <CardContent>
              {tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground">No tasks assigned yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {tasks.map((t) => (
                    <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                      <div>
                        <p className="font-bold text-ink">{t.title}</p>
                        <p className="text-xs text-muted-foreground">
                          Priority: {t.priority} {t.dueDate ? `· Due ${formatDate(t.dueDate)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Select
                          value={t.status}
                          onValueChange={async (next) => {
                            await updateTask(t.id, { status: next as TaskStatus });
                            await queryClient.invalidateQueries({ queryKey: ['tasks', builderId] });
                          }}
                        >
                          <SelectTrigger className="h-8 w-36 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="todo">To Do</SelectItem>
                            <SelectItem value="in_progress">In Progress</SelectItem>
                            <SelectItem value="review">In Review</SelectItem>
                            <SelectItem value="done">Done</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={async () => {
                            await deleteTask(t.id);
                            await queryClient.invalidateQueries({ queryKey: ['tasks', builderId] });
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-[var(--danger)]" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle>Project Activity Logs</CardTitle>
            </CardHeader>
            <CardContent>
              {logs.length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity logs recorded yet.</p>
              ) : (
                <ul className="divide-y divide-border text-sm">
                  {logs.map((l) => (
                    <li key={l.id} className="flex justify-between py-2.5">
                      <span>
                        <strong>{l.actorName}</strong> {l.action}
                      </span>
                      <span className="text-xs text-muted-foreground">{formatDate(l.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Invite Modal */}
      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>
              An invitation email with a single-use link will be sent. The link expires after 7 days.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Assign to Project</Label>
              <Select value={invProjectId || projects[0]?.id || ''} onValueChange={setInvProjectId}>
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
                <Label>Full Name</Label>
                <Input required value={invName} onChange={(e) => setInvName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={invRole}
                  onValueChange={(v) => setInvRole(v as ProjectMember['role'])}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="project_manager">Project Manager</SelectItem>
                    <SelectItem value="site_engineer">Site Engineer</SelectItem>
                    <SelectItem value="accountant">Accountant</SelectItem>
                    <SelectItem value="viewer">Viewer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Email Address</Label>
              <Input type="email" required value={invEmail} onChange={(e) => setInvEmail(e.target.value)} />
            </div>

            <div className="space-y-2 rounded-lg border border-border p-3">
              <Label>Granular Permissions</Label>
              {(Object.keys(perms) as Array<keyof TeamPermissions>).map((key) => (
                <div key={key} className="flex items-center justify-between text-xs">
                  <span>{key.replace(/([A-Z])/g, ' $1')}</span>
                  <Switch
                    checked={perms[key]}
                    onCheckedChange={(checked) => setPerms((p) => ({ ...p, [key]: checked }))}
                  />
                </div>
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Invite
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Task Modal */}
      <Dialog open={taskOpen} onOpenChange={setTaskOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Project Task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTask} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Project</Label>
              <Select value={taskProjectId || projects[0]?.id || ''} onValueChange={setTaskProjectId}>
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
            <div className="space-y-1.5">
              <Label>Task Title</Label>
              <Input required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Verify plinth reinforcement steel" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={taskPriority} onValueChange={(v) => setTaskPriority(v as TaskPriority)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Due Date</Label>
                <Input type="date" value={taskDueDate} onChange={(e) => setTaskDueDate(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setTaskOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={submitting}>Create Task</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
