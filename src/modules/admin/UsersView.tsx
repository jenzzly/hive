import React, { useCallback, useEffect, useState } from 'react';
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { normalizeUserRole, ROLE_LABELS, type User } from '../../types';
import { LoadingState, ErrorState, EmptyState } from '../../components/StateViews';
import { useLang } from '../../contexts/LanguageContext';

/**
 * Admin user list (bounded, searchable). "Manage" expands real account
 * details; role changes are system-admin only under the deployed rules,
 * so they live in the system-admin user directory, not here. The old
 * version downloaded every user and its Manage button did nothing.
 */
export const AdminUsersView: React.FC = () => {
  const { t } = useLang();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200)));
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data(), role: normalizeUserRole(d.data().role) } as User)));
    } catch (err) {
      console.error(err);
      setError('Users could not be loaded.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <LoadingState label={t('loadingUsers')} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const q = search.toLowerCase();
  const filtered = users.filter(u =>
    !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.role?.includes(q));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <label>
        Search users
        <input className="form-input" type="search" value={search}
          onChange={e => setSearch(e.target.value)} placeholder="Name, email or role" />
      </label>
      {filtered.length === 0 ? (
        <EmptyState title="No users found" message="Try a different search." />
      ) : (
        <div className="tv-card" style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead><tr><th>Name</th><th>Role</th><th>Email</th><th>Details</th></tr></thead>
            <tbody>
              {filtered.map(u => (
                <React.Fragment key={u.id}>
                  <tr>
                    <td style={{ padding: '12px 8px' }}><strong>{u.name}</strong></td>
                    <td style={{ padding: '12px 8px' }}>{ROLE_LABELS[u.role]}</td>
                    <td style={{ padding: '12px 8px' }}>{u.email}</td>
                    <td style={{ padding: '12px 8px' }}>
                      <button type="button" className="btn btn-ghost btn-sm" aria-expanded={openId === u.id}
                        onClick={() => setOpenId(openId === u.id ? null : u.id)}>
                        {openId === u.id ? 'Hide' : 'Manage'}
                      </button>
                    </td>
                  </tr>
                  {openId === u.id && (
                    <tr>
                      <td colSpan={4} style={{ padding: '12px 8px', color: 'var(--text-secondary)' }}>
                        ID {u.id} · Joined {u.createdAt ? String(u.createdAt).slice(0, 10) : 'unknown'}
                        {u.location ? ` · ${u.location}` : ''}
                        <br />
                        Role changes are made by the system admin in the user directory.
                        <a href={`mailto:${u.email}`} style={{ marginLeft: 8 }}>Email user</a>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
