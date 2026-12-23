import { useMemo, useState } from 'react';
import { Bell, CheckCheck, ArrowRight, Inbox } from 'lucide-react';
import { WorkspaceLayout } from '../components/WorkspaceLayout';
import { AnimatedButton, EmptyStateIllustration } from '../components/MotionPrimitives';
import { useApp } from '../context/AppContext';
import { formatRelativeTime } from '../lib/readiness';
import type { RouteId } from '../types';

export function NotificationsScreen() {
  const {
    notifications,
    unreadCount,
    markNotifRead,
    markAllNotifsRead,
    openProject,
    navigate,
  } = useApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible = useMemo(() => {
    if (filter === 'unread') return notifications.filter((n) => !n.read);
    return notifications;
  }, [notifications, filter]);

  const handleOpen = async (id: string, projectId: string, targetRoute: string) => {
    try {
      await markNotifRead(id);
    } catch {
      // Non-fatal: still navigate to the linked project/screen.
    }
    const route = (targetRoute || 'analysis') as RouteId;
    if (projectId) {
      openProject(projectId, route);
    } else {
      navigate(route);
    }
  };

  return (
    <WorkspaceLayout
      breadcrumb="Notifications"
      headerRight={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={() => void markAllNotifsRead()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-outline bg-surface-card text-xs font-semibold text-navy hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-3.5 h-3.5 text-primary" />
            Mark all read
          </button>
        ) : undefined
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-primary mb-1">Activity Feed</div>
            <h1 className="font-display font-extrabold text-[clamp(1.6rem,3vw,2.1rem)] text-navy tracking-tight">
              Notifications
            </h1>
            <p className="mt-1 text-sm text-on-surface-muted">
              Real project events triggered by your analyses, stakeholder invitations, responses, and approvals.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-surface-subtle self-start">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === tab
                    ? 'bg-surface-card text-navy shadow-xs'
                    : 'text-on-surface-muted hover:text-navy'
                }`}
              >
                {tab === 'all' ? `All (${notifications.length})` : `Unread (${unreadCount})`}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="p-12 rounded-3xl bg-surface-card border border-outline text-center shadow-[var(--shadow-soft)] flex flex-col items-center">
            <EmptyStateIllustration variant={filter === 'unread' ? 'checklist' : 'bell'} />
            <span className="sr-only">{filter === 'unread' ? <Inbox /> : <Bell />}</span>
            <h2 className="font-display font-bold text-lg text-navy mt-4">You're all caught up.</h2>
            <p className="mt-1.5 text-sm text-on-surface-muted max-w-md mx-auto">
              Real-time notifications will appear here whenever an analysis finishes, a stakeholder joins, or a decision is updated.
            </p>
            <AnimatedButton
              onClick={() => navigate('dashboard')}
              className="mt-5 px-5 py-2.5 rounded-xl text-sm"
            >
              <span>Back to Dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </AnimatedButton>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visible.map((notif) => (
              <button
                key={notif.id}
                type="button"
                onClick={() => void handleOpen(notif.id, notif.projectId, notif.targetRoute)}
                className={`w-full text-left p-5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-4 ${
                  notif.read
                    ? 'bg-surface-card border-outline hover:border-outline-strong'
                    : 'bg-mint-tint/60 border-primary/35 shadow-[var(--shadow-soft)] hover:border-primary'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-2.5 h-2.5 rounded-full mt-2 shrink-0 ${
                      notif.read ? 'bg-outline-strong' : 'bg-primary'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-navy">{notif.title}</div>
                    <p className="mt-1 text-sm text-on-surface-muted leading-relaxed">
                      {notif.message}
                    </p>
                    <div className="mt-2 text-[11px] font-medium text-on-surface-muted">
                      {formatRelativeTime(notif.createdAt)}
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-primary shrink-0 mt-1" />
              </button>
            ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  );
}
