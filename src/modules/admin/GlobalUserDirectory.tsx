import React, { useState, useEffect } from 'react';
import { normalizeUserRole, ROLE_LABELS, type User, type UserRole } from '../../types';
import { db } from '../../services/firebase';
import { collection, query, getDocs, doc, updateDoc, deleteDoc, orderBy, limit } from 'firebase/firestore';
import { ErrorState, LoadingState, EmptyState } from '../../components/StateViews';
import { useToast } from '../../hooks/useToast';
import { TrashIcon } from '../../components/Icons';
import { useLang } from '../../contexts/LanguageContext';

interface GlobalUserDirectoryProps {
  initialRole?: string;
}

export const GlobalUserDirectory: React.FC<GlobalUserDirectoryProps> = ({ initialRole = 'all' }) => {
  const { t } = useLang();
  const { show, ToastContainer } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterRole, setFilterRole] = useState<string>(initialRole);

  useEffect(() => { setFilterRole(initialRole); }, [initialRole]);
  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'users'), orderBy('createdAt', 'desc'), limit(200)));
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data(), role: normalizeUserRole(d.data().role) } as User)));
    } catch (err) {
      console.error(err);
      setError('Users could not be loaded.');
    }
    setLoading(false);
  };

  const handleDelete = async (u: User) => {
    if (!window.confirm(`Delete the profile record for ${u.name} (${u.email})? Their login is not removed by this.`)) return;
    try {
      await deleteDoc(doc(db, 'users', u.id));
      setUsers(prev => prev.filter(x => x.id !== u.id));
      show('User record deleted.');
    } catch (err: any) {
      show(err?.message || 'Delete failed.', 'error');
    }
  };

  const filteredUsers = filterRole === 'all' 
    ? users 
    : users.filter(u => u.role === filterRole);

  const handleRoleChange = async (userId: string, rawRole: string) => {
    const newRole: UserRole = normalizeUserRole(rawRole);
    if (!window.confirm(`Change this user's role to ${ROLE_LABELS[newRole]}? This changes what they can access.`)) {
      loadUsers();
      return;
    }
    try {
      await updateDoc(doc(db, 'users', userId), { role: newRole });
      show('Role updated.');
      loadUsers();
    } catch (err: any) {
      show(err?.message || 'Role change failed. Only the system admin can change roles.', 'error');
      loadUsers();
    }
  };

  if (loading) return <LoadingState label={t('loadingUsers')} />;
  if (error) return <ErrorState message={error} onRetry={loadUsers} />;

  return (
    <div className="global-users">
      <ToastContainer />
      <div className="gu-header">
        <div className="gu-filters">
          <button className={`filter-btn ${filterRole === 'all' ? 'active' : ''}`} onClick={() => setFilterRole('all')}>All Users</button>
          <button className={`filter-btn ${filterRole === 'systemAdmin' ? 'active' : ''}`} onClick={() => setFilterRole('systemAdmin')}>System admins</button>
          <button className={`filter-btn ${filterRole === 'owner' ? 'active' : ''}`} onClick={() => setFilterRole('owner')}>Owners</button>
          <button className={`filter-btn ${filterRole === 'renter' ? 'active' : ''}`} onClick={() => setFilterRole('renter')}>Renters</button>
        </div>
      </div>

      {filteredUsers.length === 0 && <EmptyState title={t('noUsersGroup')} />}
      <div className="gu-table-container">
        <table className="gu-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Email</th>
              <th>Join Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.map(u => (
              <tr key={u.id}>
                <td>
                  <div className="td-user">
                    <div className="avatar">{u.name?.charAt(0)}</div>
                    <div className="user-meta">
                      <strong>{u.name}</strong>
                      <span>ID: {u.id.substring(0, 8)}...</span>
                    </div>
                  </div>
                </td>
                <td>
                  <select 
                    className={`role-select ${u.role}`}
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value)}
                  >
                    <option value="renter">Renter</option>
                    <option value="owner">Owner</option>
                    <option value="systemAdmin">System admin</option>
                  </select>
                </td>
                <td>{u.email}</td>
                <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}</td>
                <td>
                  <div className="td-actions">
                    <button type="button" className="btn-icon danger" aria-label={`Delete ${u.name}`}
                      onClick={() => handleDelete(u)}>
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <style>{`
        .gu-header { margin-bottom: 24px; }
        .gu-filters { display: flex; gap: 8px; }
        .filter-btn { padding: 8px 16px; border-radius: 8px; border: 1px solid #e2e8f0; background: white; cursor: pointer; font-size: 0.8125rem; font-weight: 600; color: #64748b; transition: all 0.2s; }
        .filter-btn.active { background: #1e293b; color: white; border-color: #1e293b; }
        
        .gu-table-container { background: white; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; }
        .gu-table { width: 100%; border-collapse: collapse; text-align: left; }
        .gu-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; }
        .gu-table td { padding: 16px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .td-user { display: flex; align-items: center; gap: 12px; }
        .td-user .avatar { width: 36px; height: 36px; background: #f1f5f9; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; color: #1e293b; }
        .user-meta strong { display: block; font-size: 0.875rem; color: #1e293b; }
        .user-meta span { font-size: 0.75rem; color: #94a3b8; }
        
        .role-select { padding: 4px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; border: 1px solid transparent; }
        .role-select.owner { background: #dcfce7; color: #166534; }
        .role-select.renter { background: #f0f9ff; color: #075985; }
        .role-select.systemAdmin { background: #faf5ff; color: #6b21a8; }
        
        .td-actions { display: flex; gap: 8px; }
        .btn-icon { background: none; border: none; cursor: pointer; color: #64748b; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
        .btn-icon:hover { background: #f1f5f9; }
        .btn-icon.danger:hover { background: #fee2e2; color: #ef4444; }
      `}</style>
    </div>
  );
};
