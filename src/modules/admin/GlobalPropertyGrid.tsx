import React, { useState, useEffect } from 'react';
import { Property } from '../../types';
import { db } from '../../services/firebase';
import { collection, query, getDocs, doc, updateDoc, deleteDoc, orderBy } from 'firebase/firestore';
import { HomeIcon, TrashIcon, ShieldCheckIcon } from '../../components/Icons';
import { formatCurrency } from '../../utils/format';

export const GlobalPropertyGrid: React.FC = () => {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadProperties();
  }, []);

  const loadProperties = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'properties'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      setProperties(snap.docs.map(d => ({ id: d.id, ...d.data() } as any)));
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  const handleArchive = async (id: string, currentStatus: string) => {
    if (!confirm('Are you sure you want to change this property status?')) return;
    try {
      const newStatus = currentStatus === 'archived' ? 'available' : 'archived';
      await updateDoc(doc(db, 'properties', id), { status: newStatus });
      loadProperties();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = properties.filter(p => 
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.location.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="global-properties">
      <div className="gp-header">
        <div className="gp-search">
          <input 
            type="text" 
            placeholder="Search properties by name or location..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button className="btn btn-secondary" onClick={loadProperties}>Refresh Data</button>
      </div>

      <div className="gp-grid">
        {loading ? (
          <div className="loading-center"><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No properties found.</div>
        ) : (
          filtered.map(prop => (
            <div key={prop.id} className="prop-card">
              <div className="prop-badge" data-status={prop.status}>
                {prop.status}
              </div>
              <div className="prop-image">
                {prop.images?.[0] ? (
                  <img src={prop.images[0]} alt={prop.title} />
                ) : (
                  <div className="prop-placeholder"><HomeIcon size={40} /></div>
                )}
              </div>
              <div className="prop-content">
                <h3>{prop.title}</h3>
                <p className="location">📍 {prop.location}</p>
                <div className="prop-stats">
                  <div className="stat">
                    <span>Price</span>
                    <strong>{formatCurrency(prop.price, prop.currency || 'RWF')}</strong>
                  </div>
                  <div className="stat">
                    <span>Visibility</span>
                    <strong>{prop.isPublic ? '🌐 Public' : '🔒 Private'}</strong>
                  </div>
                </div>
                <div className="prop-footer">
                  <div className="owner-id">Owner: {prop.ownerId.substring(0, 8)}...</div>
                  <div className="actions">
                    <button 
                      className={`btn-action ${prop.status === 'archived' ? 'restore' : 'archive'}`}
                      onClick={() => handleArchive(prop.id, prop.status)}
                      title={prop.status === 'archived' ? 'Restore' : 'Archive'}
                    >
                      <ShieldCheckIcon size={16} />
                    </button>
                    <button className="btn-action danger" title="Delete">
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        .gp-header { display: flex; justify-content: space-between; margin-bottom: 24px; gap: 16px; }
        .gp-search { flex: 1; }
        .gp-search input { width: 100%; padding: 12px 16px; border: 1px solid #e2e8f0; border-radius: 12px; font-size: 0.95rem; }
        
        .gp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 24px; }
        
        .prop-card { background: white; border-radius: 20px; border: 1px solid #e2e8f0; overflow: hidden; position: relative; transition: transform 0.2s; }
        .prop-card:hover { transform: translateY(-4px); box-shadow: 0 12px 20px -5px rgba(0,0,0,0.1); }
        
        .prop-badge { position: absolute; top: 12px; right: 12px; z-index: 2; padding: 4px 10px; border-radius: 6px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; background: white; color: #1e293b; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
        .prop-badge[data-status='available'] { color: #166534; background: #dcfce7; }
        .prop-badge[data-status='occupied'] { color: #075985; background: #f0f9ff; }
        .prop-badge[data-status='archived'] { color: #991b1b; background: #fee2e2; }
        
        .prop-image { height: 180px; width: 100%; background: #f1f5f9; }
        .prop-image img { width: 100%; height: 100%; object-fit: cover; }
        .prop-placeholder { height: 100%; display: flex; align-items: center; justify-content: center; color: #cbd5e1; }
        
        .prop-content { padding: 20px; }
        .prop-content h3 { font-size: 1.1rem; font-weight: 700; margin: 0 0 4px 0; color: #1e293b; }
        .prop-content .location { font-size: 0.85rem; color: #64748b; margin: 0 0 16px 0; }
        
        .prop-stats { display: flex; gap: 20px; padding: 12px 0; border-top: 1px solid #f1f5f9; border-bottom: 1px solid #f1f5f9; margin-bottom: 16px; }
        .stat span { display: block; font-size: 0.7rem; color: #94a3b8; font-weight: 600; text-transform: uppercase; }
        .stat strong { font-size: 0.9rem; color: #334155; }
        
        .prop-footer { display: flex; justify-content: space-between; align-items: center; }
        .owner-id { font-size: 0.75rem; color: #94a3b8; font-family: monospace; }
        .actions { display: flex; gap: 8px; }
        .btn-action { width: 32px; height: 32px; border-radius: 8px; border: none; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.2s; color: #64748b; background: #f8fafc; }
        .btn-action:hover { background: #f1f5f9; color: #1e293b; }
        .btn-action.danger:hover { background: #fee2e2; color: #ef4444; }
        .btn-action.restore:hover { background: #dcfce7; color: #166534; }
      `}</style>
    </div>
  );
};
