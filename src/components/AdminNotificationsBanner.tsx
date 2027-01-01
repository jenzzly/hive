import { useAdminNotifications } from '../hooks/useAdminNotifications';

/** Unread new-registration notifications for admin dashboards. */
export default function AdminNotificationsBanner() {
  const { notifications, unreadCount, markAllRead } = useAdminNotifications(true);
  if (unreadCount === 0) return null;
  return (
    <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: 16, marginBottom: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <strong style={{ color: '#92400e', fontSize: '0.875rem' }}>
          {unreadCount} new user registration{unreadCount === 1 ? '' : 's'}
        </strong>
        <button className="btn btn-ghost btn-sm" onClick={() => void markAllRead()}>
          Mark all read
        </button>
      </div>
      <ul style={{ margin: '8px 0 0', paddingLeft: 20, fontSize: '0.8125rem', color: '#78350f' }}>
        {notifications.slice(0, 10).map((n) => (
          <li key={n.id}>
            {n.fullName || n.email || n.uid}
            {n.email ? ` · ${n.email}` : ''}
            {n.sellerType ? ` · ${n.sellerType}` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}
