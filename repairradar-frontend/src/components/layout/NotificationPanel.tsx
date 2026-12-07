import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  CheckCheck,
  ClipboardList,
  FilePlus2,
  Loader2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { analyticsService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { cn, formatDateShort, formatDateTime } from '@/lib/utils';
import { useAuth } from '@/store/authStore';
import type { NotificationItem, NotificationListResponse } from '@/types';

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDateShort(iso);
}

function NotificationCategoryIcon({
  category,
  isRead,
}: {
  category: string;
  isRead: boolean;
}) {
  const Icon =
    category === 'fault_report'
      ? FilePlus2
      : category === 'technician'
      ? Users
      : category === 'ticket'
      ? ClipboardList
      : Bell;

  return (
    <span
      className={cn(
        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border',
        isRead
          ? 'border-[#ECECEE] bg-[#F7F7F8] text-[#737373]'
          : 'border-[#E2E4E3] bg-[#F3F5F4] text-[#1A1A1A]'
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
    </span>
  );
}

export function NotificationPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [open, setOpen] = React.useState(false);
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement | null>(null);
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);

  const hasApi = typeof analyticsService?.getNotifications === 'function';

  const notificationsQuery = useQuery({
    queryKey: ['notifications', user?.id, filter],
    enabled: Boolean(user?.id) && hasApi,
    refetchInterval: 20_000,
    staleTime: 5_000,
    queryFn: ({ signal }) => analyticsService.getNotifications({ status: filter }, signal),
  });

  const notifications = notificationsQuery.data?.results ?? [];
  const unreadCount = notificationsQuery.data?.unread_count ?? 0;

  React.useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const markReadMutation = useMutation({
    mutationFn: (payload: { notification_id?: number; mark_all?: boolean }) =>
      analyticsService.markNotificationsRead(payload),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['notifications', user?.id] });
      const prevAll = queryClient.getQueryData<NotificationListResponse>([
        'notifications',
        user?.id,
        'all',
      ]);
      const prevUnread = queryClient.getQueryData<NotificationListResponse>([
        'notifications',
        user?.id,
        'unread',
      ]);

      const patchCache = (
        prev: NotificationListResponse | undefined,
        removeUnreadOnRead: boolean
      ): NotificationListResponse | undefined => {
        if (!prev) return prev;
        if (variables.mark_all) {
          return {
            unread_count: 0,
            results: removeUnreadOnRead
              ? []
              : prev.results.map((item) => ({ ...item, is_read: true })),
          };
        }
        const target = prev.results.find((n) => n.id === variables.notification_id);
        const wasUnread = Boolean(target && !target.is_read);
        const nextUnread = wasUnread ? Math.max(0, prev.unread_count - 1) : prev.unread_count;
        return {
          unread_count: nextUnread,
          results: removeUnreadOnRead
            ? prev.results.filter((n) => n.id !== variables.notification_id)
            : prev.results.map((n) =>
                n.id === variables.notification_id ? { ...n, is_read: true } : n
              ),
        };
      };

      queryClient.setQueryData(['notifications', user?.id, 'all'], (prev: NotificationListResponse | undefined) =>
        patchCache(prev, false)
      );
      queryClient.setQueryData(['notifications', user?.id, 'unread'], (prev: NotificationListResponse | undefined) =>
        patchCache(prev, true)
      );

      return { prevAll, prevUnread };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.prevAll !== undefined) {
        queryClient.setQueryData(['notifications', user?.id, 'all'], ctx.prevAll);
      }
      if (ctx?.prevUnread !== undefined) {
        queryClient.setQueryData(['notifications', user?.id, 'unread'], ctx.prevUnread);
      }
      toast.error(normalizeApiError(err).message || 'Could not update notification status.');
    },
    onSuccess: (res, variables) => {
      queryClient.setQueryData(
        ['notifications', user?.id, 'all'],
        (prev: NotificationListResponse | undefined) =>
          prev ? { ...prev, unread_count: res.unread_count } : prev
      );
      queryClient.setQueryData(
        ['notifications', user?.id, 'unread'],
        (prev: NotificationListResponse | undefined) =>
          prev ? { ...prev, unread_count: res.unread_count } : prev
      );
      if (variables.mark_all) {
        toast.success('All notifications marked as read.');
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.is_read && hasApi) {
      markReadMutation.mutate({ notification_id: item.id });
    }
    setOpen(false);
    if (item.link_url) {
      navigate(item.link_url);
    }
  };

  const handleRowKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      itemRefs.current[Math.min(notifications.length - 1, idx + 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      itemRefs.current[Math.max(0, idx - 1)]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      itemRefs.current[notifications.length - 1]?.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          unreadCount > 0
            ? `Operational notifications (${unreadCount} unread)`
            : 'Operational notifications'
        }
        className={cn(
          'relative inline-flex h-10 w-10 items-center justify-center rounded-[8px] border bg-white text-[#525252] transition-colors',
          open
            ? 'border-[#212121] bg-[#F6F6F7] text-[#1A1A1A]'
            : 'border-[#E5E7EB] hover:bg-[#F5F5F7] hover:text-[#1A1A1A]'
        )}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-1 -top-1 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-white bg-[#212121] px-1 text-[10px] font-semibold leading-none text-white tabular-nums"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="Notifications panel"
          className={cn(
            'fixed inset-x-3 top-[68px] z-50 flex max-h-[min(500px,calc(100dvh-5.5rem))] flex-col overflow-hidden rounded-[10px] border border-[#E5E7EB] bg-white text-[#1A1A1A]',
            'sm:inset-x-auto sm:absolute sm:right-0 sm:top-[calc(100%+8px)] sm:w-[390px] sm:origin-top-right',
            'shadow-[0_14px_34px_-10px_rgba(17,22,19,0.14),0_2px_6px_rgba(17,22,19,0.04)]',
            'animate-in fade-in-0 zoom-in-95 duration-150'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEFF1] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="whitespace-nowrap text-[13.5px] font-semibold tracking-tight text-[#1A1A1A]">
                Notifications
              </h2>
              {unreadCount > 0 && (
                <span className="whitespace-nowrap shrink-0 rounded-full border border-[#E5E7EB] bg-[#F7F7F8] px-2 py-0.5 text-[10.5px] font-medium text-[#525252] tabular-nums">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => markReadMutation.mutate({ mark_all: true })}
              disabled={unreadCount === 0 || markReadMutation.isPending || !hasApi}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-1 text-[11px] sm:text-[11.5px] font-medium text-[#525252] transition-colors hover:bg-[#F5F5F7] hover:text-[#1A1A1A] disabled:pointer-events-none disabled:opacity-40"
            >
              {markReadMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Mark all as read</span>
            </button>
          </div>

          {/* All / Unread Filters */}
          <div
            role="tablist"
            aria-label="Notification filter"
            className="flex items-center gap-1 border-b border-[#EFEFF1] bg-[#FAFAFB] px-4 py-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              onClick={() => setFilter('all')}
              className={cn(
                'rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                filter === 'all'
                  ? 'border border-[#E5E7EB] bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                  : 'border border-transparent text-[#737373] hover:text-[#1A1A1A]'
              )}
            >
              All
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'unread'}
              onClick={() => setFilter('unread')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                filter === 'unread'
                  ? 'border border-[#E5E7EB] bg-white text-[#1A1A1A] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                  : 'border border-transparent text-[#737373] hover:text-[#1A1A1A]'
              )}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span className="text-[10.5px] text-[#737373] tabular-nums">({unreadCount})</span>
              )}
            </button>
          </div>

          {/* Scrollable List */}
          <div className="flex-1 overflow-y-auto overscroll-contain">
            {notificationsQuery.isLoading ? (
              <div className="divide-y divide-[#F3F3F5]" aria-busy="true" aria-label="Loading notifications">
                {[0, 1, 2].map((idx) => (
                  <div key={idx} className="flex items-start gap-3 px-4 py-3.5">
                    <div className="h-7 w-7 shrink-0 animate-pulse rounded-[6px] bg-[#F3F3F5]" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-2/3 animate-pulse rounded bg-[#F3F3F5]" />
                      <div className="h-3 w-full animate-pulse rounded bg-[#F7F7F8]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notificationsQuery.isError ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <p className="text-xs font-semibold text-[#1A1A1A]">
                  Unable to load notifications
                </p>
                <p className="mt-1 text-[11.5px] text-[#737373]">
                  {normalizeApiError(notificationsQuery.error).message}
                </p>
                <button
                  type="button"
                  onClick={() => notificationsQuery.refetch()}
                  className="mt-3 rounded-[6px] border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#1A1A1A] transition-colors hover:bg-[#F7F7F8]"
                >
                  Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#ECECEE] bg-[#F7F7F8] text-[#737373]">
                  <CheckCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-[13px] font-semibold text-[#1A1A1A]">
                  {filter === 'unread' ? 'No unread notifications' : "You're all caught up"}
                </p>
                <p className="mt-1 max-w-[250px] text-[11.5px] leading-relaxed text-[#737373]">
                  {filter === 'unread'
                    ? 'Every alert has been reviewed. Switch to All to inspect recent updates.'
                    : 'Work order updates, fault reports, and technician availability alerts appear here.'}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F3F3F5]" role="list">
                {notifications.map((item, idx) => (
                  <li key={item.id}>
                    <button
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      onClick={() => handleNotificationClick(item)}
                      onKeyDown={(e) => handleRowKeyDown(e, idx)}
                      className={cn(
                        'flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors focus-visible:bg-[#F5F5F7] focus-visible:outline-none',
                        item.is_read
                          ? 'bg-white hover:bg-[#FAFAFB]'
                          : 'bg-[#F8FAF9] hover:bg-[#F2F5F3]'
                      )}
                    >
                      <NotificationCategoryIcon category={item.category} isRead={item.is_read} />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={cn(
                              'truncate text-[12.5px] leading-snug',
                              item.is_read
                                ? 'font-medium text-[#404040]'
                                : 'font-semibold text-[#1A1A1A]'
                            )}
                          >
                            {item.title}
                          </span>
                          <span
                            title={formatDateTime(item.created_at)}
                            className="shrink-0 font-mono text-[10.5px] text-[#8E8E93] tabular-nums"
                          >
                            {formatRelativeTime(item.created_at)}
                          </span>
                        </div>
                        <p
                          className={cn(
                            'mt-0.5 line-clamp-2 text-[11.5px] leading-[1.4]',
                            item.is_read ? 'text-[#737373]' : 'text-[#525252]'
                          )}
                        >
                          {item.message}
                        </p>
                      </div>

                      {!item.is_read && (
                        <span
                          aria-label="Unread notification"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1C5D43]"
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
