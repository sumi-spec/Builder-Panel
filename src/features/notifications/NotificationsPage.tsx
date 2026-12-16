import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotifications,
} from '@/services/firestore/notificationsService';
import type { NotificationItem } from '@/types/domain';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/utils/formatters';

export function NotificationsPage() {
  const { firebaseUser } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!firebaseUser) return;
    return subscribeNotifications(firebaseUser.uid, setItems);
  }, [firebaseUser]);

  const unreadCount = items.filter((i) => !i.isRead).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Real-time alerts for quotations, order confirmations, deliveries, KYC reviews, and announcements."
        actions={
          unreadCount > 0 && (
            <Button variant="outline" onClick={() => void markAllNotificationsRead(items)}>
              <CheckCheck className="h-4 w-4" /> Mark All Read ({unreadCount})
            </Button>
          )
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="All caught up"
          description="You will receive real-time notifications here when quotes, deliveries, or KYC updates occur."
        />
      ) : (
        <div className="rounded-[var(--radius)] border border-border bg-surface divide-y divide-border">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex flex-wrap items-center justify-between gap-3 p-4 text-sm ${
                n.isRead ? 'opacity-75' : 'bg-brand-soft/30'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant={n.isRead ? 'secondary' : 'default'} className="uppercase text-[10px]">
                    {n.type}
                  </Badge>
                  <span className="font-bold text-ink">{n.title}</span>
                </div>
                <p className="text-ink-2">{n.body}</p>
                <p className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                {n.link && (
                  <Button asChild size="sm" variant="outline">
                    <Link to={n.link} onClick={() => void markNotificationRead(n.id)}>
                      Open
                    </Link>
                  </Button>
                )}
                {!n.isRead && (
                  <Button size="sm" variant="ghost" onClick={() => void markNotificationRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
