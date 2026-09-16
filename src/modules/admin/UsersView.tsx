import React, { useState, useEffect } from 'react';
import { User } from '../../types';
import { db } from '../../services/firebase';
import { collection, query, getDocs } from 'firebase/firestore';
import { UserIcon, ShieldCheckIcon } from '../../components/Icons';

export const AdminUsersView: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, 'users'));
      setUsers(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  return (
    <div className="admin-users-view">
      <div className="auv-header">
        <p>Manage all platform participants including landlords and tenants.</p>
      </div>

      <div className="auv-table-container">
        <table className="auv-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Email</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>
                  <div className="td-user">
                    <div className="avatar">{u.name?.charAt(0)}</div>
                    <strong>{u.name}</strong>
                  </div>
                </td>
                <td>
                  <span className={`role-tag ${u.role}`}>{u.role}</span>
                </td>
                <td>{u.email}</td>
                <td>
                  <span className="status-pill verified">Active</span>
                </td>
                <td>
                  <button className="btn btn-ghost btn-sm">Manage</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <style>{`
        .auv-header { margin-bottom: 24px; color: #64748b; }
        .auv-table-container { background: white; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; }
        .auv-table { width: 100%; border-collapse: collapse; text-align: left; }
        .auv-table th { padding: 16px 24px; background: #f8fafc; color: #64748b; font-size: 0.75rem; text-transform: uppercase; font-weight: 700; }
        .auv-table td { padding: 16px 24px; border-bottom: 1px solid #f1f5f9; }
        
        .td-user { display: flex; align-items: center; gap: 12px; }
        .td-user .avatar { width: 32px; height: 32px; background: #f1f5f9; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 600; }
        
        .role-tag { font-size: 0.7rem; font-weight: 700; text-transform: uppercase; padding: 2px 8px; border-radius: 4px; }
        .role-tag.owner { background: #dcfce7; color: #166534; }
        .role-tag.tenant { background: #f0f9ff; color: #075985; }
        .role-tag.admin { background: #fee2e2; color: #991b1b; }
      `}</style>
    </div>
  );
};
