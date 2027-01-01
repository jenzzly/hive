import React, { useState, useEffect } from 'react';
import { Property } from '../../features/properties/types';
import { getOwnerProperties, archiveProperty } from '../../services/propertyService';
import { useAuth } from '../../contexts/AuthContext';
import { UnitOperations } from '../../features/properties/UnitOperations';
import { PropertyForm } from '../../features/properties/PropertyForm';
import { HomeIcon, MoreVerticalIcon, PlusIcon, TrashIcon, FileTextIcon } from '../../components/Icons';
import { useToast } from '../../hooks/useToast';
import { useNavigate } from 'react-router-dom';
import { ErrorState } from '../../components/StateViews';
import { useLang } from '../../contexts/LanguageContext';

export const InventoryView: React.FC = () => {
  const { t } = useLang();
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const { show, ToastContainer } = useToast();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (userProfile?.id) {
      loadProperties();
    }
  }, [userProfile]);

  const loadProperties = async () => {
    setLoading(true);
    try {
      const data = await getOwnerProperties(userProfile!.id);
      setProperties(data as any);
    } catch (err) {
      console.error(err);
      setLoadError('Your properties could not be loaded.');
    }
    setLoading(false);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure? This will archive the building and all its units.')) return;
    try {
      await archiveProperty(id, userProfile?.id);
      show('Property archived');
      loadProperties();
    } catch (err) {
      show('Delete failed', 'error');
    }
  };

  if (loadError) return <ErrorState message={loadError} onRetry={loadProperties} />;

  return (
    <div className="inventory-view">
      <ToastContainer />
      <header className="iv-header-main">
        <div className="iv-title-stack">
          <h1>{t('propertyPortfolio')}</h1>
          <p>Real-time overview of your real estate assets and occupancy.</p>
        </div>
        <button className="btn-add-prop" onClick={() => setShowAddForm(true)}>
          <PlusIcon size={20} /> Register Building
        </button>
      </header>

      <div className="iv-grid">
        {loading ? (
          <div className="uo-loading">
            <div className="spinner" />
            <p>Syncing your portfolio...</p>
          </div>
        ) : properties.length === 0 ? (
          <div className="iv-empty-state">
            <div className="empty-illustration">🏗️</div>
            <h2>{t('portfolioEmpty')}</h2>
            <p>Register your first building to start managing units, tenants, and revenue.</p>
            <button className="btn btn-primary" onClick={() => setShowAddForm(true)}>Add Building</button>
          </div>
        ) : (
          properties.map(prop => (
            <div key={prop.id} className="building-card">
              <div className="bc-visual">
                {prop.images?.[0] ? (
                  <img src={prop.images[0]} alt={prop.title} />
                ) : (
                  <div className="bc-placeholder"><HomeIcon size={48} /></div>
                )}
                <div className="bc-type-badge">{prop.type || 'Building'}</div>
              </div>
              
              <div className="bc-details">
                <div className="bc-header-row">
                  <div className="bc-main-info">
                    <h3 className="bc-title">{prop.title}</h3>
                    <p className="bc-location">📍 {[prop.address?.street, prop.address?.city, prop.address?.state, prop.address?.country].filter(Boolean).join(', ')}</p>
                  </div>
                  <div className="bc-menu">
                    <button type="button" className="btn-icon-menu" aria-label={`Actions for ${prop.title}`}
                      aria-expanded={openMenuId === prop.id}
                      onClick={() => setOpenMenuId(openMenuId === prop.id ? null : prop.id)}>
                      <MoreVerticalIcon size={20} />
                    </button>
                    {openMenuId === prop.id && (
                      <div className="bc-dropdown" style={{ display: 'block' }}>
                        <button onClick={() => { setEditingProperty(prop); setOpenMenuId(null); }}>Edit Details</button>
                        <button className="danger" onClick={() => { handleDelete(prop.id); setOpenMenuId(null); }}>Archive Building</button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="bc-stats-grid">
                  <div className="bc-stat">
                    <span className="label">Total Units</span>
                    <span className="value">{prop.metadata?.totalUnits || 0}</span>
                  </div>
                  <div className="bc-stat">
                    <span className="label">Category</span>
                    <span className="value" style={{ textTransform: 'capitalize' }}>{prop.category}</span>
                  </div>
                  <div className="bc-stat">
                    <span className="label">Floors</span>
                    <span className="value">{(prop as any).floors || 1}</span>
                  </div>
                </div>

                <div className="bc-actions-row">
                  <button className="btn-manage" onClick={() => setSelectedProperty(prop)}>
                    Manage Inventory
                  </button>
                  <button type="button" className="btn-finance" title={t('viewFinancials')} aria-label={`View financials for ${prop.title}`}
                    onClick={() => navigate('/dashboard?view=finance')}>
                    <FileTextIcon size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedProperty && (
        <UnitOperations 
          propertyId={selectedProperty.id} 
          propertyName={selectedProperty.title} 
          onClose={() => setSelectedProperty(null)} 
        />
      )}

      {(showAddForm || editingProperty) && (
        <PropertyForm 
          property={editingProperty || undefined}
          onClose={() => {
            setShowAddForm(false);
            setEditingProperty(null);
          }} 
          onSuccess={() => {
            setShowAddForm(false);
            setEditingProperty(null);
            loadProperties();
          }} 
        />
      )}

      <style>{`
        .inventory-view { padding: 48px; max-width: 1600px; margin: 0 auto; }
        .iv-header-main { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 48px; }
        .iv-title-stack h1 { font-size: 1.5rem; font-weight: 900; color: #0f172a; margin: 0 0 8px 0; letter-spacing: -1px; }
        .iv-title-stack p { color: #64748b; font-size: 0.9375rem; margin: 0; }
        
        .btn-add-prop {
          background: #0f172a; color: white; border: none; padding: 16px 32px; border-radius: 18px;
          font-weight: 700; font-size: 0.875rem; cursor: pointer; display: flex; align-items: center; gap: 12px;
          transition: all 0.2s;
        }
        .btn-add-prop:hover { background: var(--terra-600); transform: translateY(-4px); box-shadow: 0 12px 25px rgba(0,0,0,0.15); }
        
        .iv-grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 32px;
        }
        
        .building-card {
          background: white; border-radius: 28px; border: 1px solid #e2e8f0;
          overflow: hidden; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          display: flex; flex-direction: column;
        }
        .building-card:hover { transform: translateY(-8px); box-shadow: 0 30px 60px -12px rgba(0,0,0,0.12); border-color: var(--terra-300); }
        
        .bc-visual { height: 220px; width: 100%; position: relative; background: #f1f5f9; }
        .bc-visual img { width: 100%; height: 100%; object-fit: cover; }
        .bc-placeholder { height: 100%; display: flex; align-items: center; justify-content: center; color: #cbd5e1; }
        .bc-type-badge { position: absolute; top: 20px; left: 20px; background: rgba(15, 23, 42, 0.8); backdrop-filter: blur(8px); color: white; padding: 6px 14px; border-radius: 10px; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
        
        .bc-details { padding: 32px; flex: 1; display: flex; flex-direction: column; }
        .bc-header-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
        .bc-title { font-size: 1.0625rem; font-weight: 800; color: #0f172a; margin: 0 0 6px 0; line-height: 1.2; }
        .bc-location { font-size: 0.875rem; color: #64748b; font-weight: 500; }
        
        .bc-menu { position: relative; }
        .btn-icon-menu { background: #f8fafc; border: none; width: 40px; height: 40px; border-radius: 12px; cursor: pointer; color: #94a3b8; transition: all 0.2s; }
        .btn-icon-menu:hover { background: #f1f5f9; color: #0f172a; }
        
        .bc-dropdown { position: absolute; top: 100%; right: 0; background: white; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.1); border: 1px solid #e2e8f0; padding: 8px; z-index: 10; display: none; min-width: 160px; }
        .bc-menu:hover .bc-dropdown { display: block; }
        .bc-dropdown button { width: 100%; text-align: left; padding: 10px 16px; border: none; background: none; border-radius: 8px; font-size: 0.8125rem; font-weight: 600; color: #475569; cursor: pointer; }
        .bc-dropdown button:hover { background: #f1f5f9; color: #0f172a; }
        .bc-dropdown button.danger { color: #ef4444; }
        .bc-dropdown button.danger:hover { background: #fee2e2; }

        .bc-stats-grid {
          display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
          background: #f8fafc; padding: 20px; border-radius: 20px; margin-bottom: 24px;
        }
        .bc-stat .label { display: block; font-size: 0.75rem; text-transform: uppercase; color: #94a3b8; font-weight: 800; letter-spacing: 0.5px; margin-bottom: 4px; }
        .bc-stat .value { font-size: 0.875rem; font-weight: 800; color: #1e293b; }
        
        .bc-actions-row { display: flex; gap: 12px; margin-top: auto; }
        .btn-manage { flex: 1; background: #f5f2fd; color: #6d28d9; border: 2px solid #ede9fe; padding: 14px; border-radius: 16px; font-weight: 800; cursor: pointer; transition: all 0.2s; font-size: 0.875rem; }
        .btn-manage:hover { background: #6d28d9; color: white; border-color: #6d28d9; transform: translateY(-2px); }
        .btn-finance { width: 52px; background: #f8fafc; border: 2px solid #e2e8f0; border-radius: 16px; display: flex; align-items: center; justify-content: center; color: #64748b; cursor: pointer; transition: all 0.2s; }
        .btn-finance:hover { background: white; color: #0f172a; border-color: #0f172a; }

        .iv-empty-state { text-align: center; padding: 120px 0; grid-column: 1 / -1; }
        .empty-illustration { font-size: 2.25rem; margin-bottom: 32px; }
        .iv-empty-state h2 { font-size: 1.25rem; font-weight: 900; color: #0f172a; margin-bottom: 12px; }
        .iv-empty-state p { color: #64748b; max-width: 460px; margin: 0 auto 32px; line-height: 1.6; }
      `}</style>
    </div>
  );
};
