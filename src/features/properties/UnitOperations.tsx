import React, { useEffect, useState } from 'react';
import { useUnitManagement } from './useUnitManagement';
import { UnitStatus } from '../lifecycle/types';
import { Unit } from './types';
import { UnitForm } from './UnitForm';
import { formatCurrency } from '../../utils/format';
import { ToolsIcon, UserIcon, FileTextIcon, MoreVerticalIcon, TrashIcon, PlusIcon } from '../../components/Icons';

interface UnitOperationsProps {
  propertyId: string;
  propertyName: string;
  onClose: () => void;
}

export const UnitOperations: React.FC<UnitOperationsProps> = ({ 
  propertyId, 
  propertyName, 
  onClose 
}) => {
  const { units, loading, fetchUnits, removeUnit } = useUnitManagement(propertyId);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    fetchUnits();
  }, [fetchUnits]);

  return (
    <div className="unit-operations-overlay">
      <div className="unit-operations-container">
        <header className="uo-header">
          <div className="uo-title-group">
            <span className="uo-pretitle">Property Inventory</span>
            <h2>{propertyName}</h2>
          </div>
          
          <div className="uo-stats-summary">
            <div className="uo-stat">
              <span className="val">{units.length}</span>
              <span className="lab">Total Units</span>
            </div>
            <div className="uo-stat">
              <span className="val">{units.filter(u => u.status === UnitStatus.AVAILABLE).length}</span>
              <span className="lab">Available</span>
            </div>
          </div>

          <div className="uo-actions">
            <div className="view-switcher">
              <button className={viewMode === 'grid' ? 'active' : ''} onClick={() => setViewMode('grid')}>Grid</button>
              <button className={viewMode === 'list' ? 'active' : ''} onClick={() => setViewMode('list')}>List</button>
            </div>
            <button className="btn-add" onClick={() => setShowAddForm(true)}>
              <PlusIcon size={18} /> Add Unit
            </button>
            <button className="btn-close-uo" onClick={onClose}>✕</button>
          </div>
        </header>

        <main className={`uo-content ${viewMode}`}>
          {loading ? (
            <div className="uo-loading">
              <div className="spinner" />
              <p>Refreshing inventory...</p>
            </div>
          ) : units.length === 0 ? (
            <div className="uo-empty">
              <div className="empty-icon">🏢</div>
              <h3>No units defined yet</h3>
              <p>Start by adding individual apartments, rooms, or floors to this building.</p>
              <button className="btn btn-primary" onClick={() => setShowAddForm(true)}>Add your first unit</button>
            </div>
          ) : (
            units.map(unit => (
              <UnitCard 
                key={unit.id} 
                unit={unit} 
                onEdit={() => setEditingUnit(unit)} 
                onDelete={() => removeUnit(unit.id)}
              />
            ))
          )}
        </main>
      </div>

      {(showAddForm || editingUnit) && (
        <UnitForm 
          propertyId={propertyId}
          unit={editingUnit || undefined}
          onClose={() => {
            setShowAddForm(false);
            setEditingUnit(null);
          }}
          onSuccess={() => {
            setShowAddForm(false);
            setEditingUnit(null);
            fetchUnits();
          }}
        />
      )}

      <style>{`
        .unit-operations-overlay {
          position: fixed; top: 0; left: 0; width: 100%; height: 100%;
          background: rgba(15, 23, 42, 0.4); backdrop-filter: blur(20px);
          display: flex; align-items: center; justify-content: center; z-index: 2000;
          padding: 40px;
        }
        .unit-operations-container {
          background: #f8fafc; width: 100%; max-width: 1400px; height: 100%;
          border-radius: 32px; display: flex; flex-direction: column; overflow: hidden;
          box-shadow: 0 40px 100px -20px rgba(0, 0, 0, 0.5);
          border: 1px solid rgba(255,255,255,0.2);
        }
        .uo-header {
          padding: 32px 48px; background: white; border-bottom: 1px solid #e2e8f0;
          display: flex; justify-content: space-between; align-items: center;
        }
        .uo-pretitle { font-size: 0.75rem; font-weight: 800; color: var(--terra-500); text-transform: uppercase; letter-spacing: 1px; display: block; margin-bottom: 4px; }
        .uo-title-group h2 { margin: 0; font-size: 1.25rem; font-weight: 800; color: #0f172a; }
        
        .uo-stats-summary { display: flex; gap: 40px; }
        .uo-stat { display: flex; flex-direction: column; }
        .uo-stat .val { font-size: 1.125rem; font-weight: 800; color: #0f172a; line-height: 1; }
        .uo-stat .lab { font-size: 0.75rem; font-weight: 600; color: #64748b; margin-top: 4px; }
        
        .uo-actions { display: flex; align-items: center; gap: 24px; }
        .view-switcher { background: #f1f5f9; padding: 4px; border-radius: 12px; display: flex; gap: 4px; }
        .view-switcher button { padding: 8px 16px; border: none; border-radius: 8px; font-size: 0.8125rem; font-weight: 700; cursor: pointer; transition: all 0.2s; color: #64748b; background: transparent; }
        .view-switcher button.active { background: white; color: #0f172a; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
        
        .btn-add { background: var(--terra-600); color: white; border: none; padding: 12px 24px; border-radius: 14px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 8px; transition: all 0.2s; }
        .btn-add:hover { background: var(--terra-700); transform: translateY(-2px); box-shadow: 0 8px 15px rgba(var(--terra-rgb), 0.3); }
        
        .btn-close-uo { background: #f1f5f9; border: none; width: 40px; height: 40px; border-radius: 12px; color: #64748b; cursor: pointer; font-size: 1rem; transition: all 0.2s; }
        .btn-close-uo:hover { background: #fee2e2; color: #ef4444; }

        .uo-content { padding: 48px; overflow-y: auto; flex: 1; }
        .uo-content.grid {
          display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 32px;
        }
        .uo-content.list { display: flex; flex-direction: column; gap: 16px; }

        /* Unit Card Styling */
        .unit-card {
          background: white; border-radius: 24px; border: 1px solid #e2e8f0; padding: 24px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); cursor: pointer; position: relative;
          display: flex; flex-direction: column;
        }
        .unit-card:hover { border-color: var(--terra-500); transform: translateY(-8px); box-shadow: 0 20px 40px -10px rgba(0,0,0,0.1); }
        
        .uc-badge-status { position: absolute; top: 24px; right: 24px; font-size: 0.75rem; font-weight: 800; text-transform: uppercase; padding: 6px 12px; border-radius: 8px; letter-spacing: 0.5px; }
        .uc-badge-status.available { background: #dcfce7; color: #166534; }
        .uc-badge-status.occupied { background: #fee2e2; color: #991b1b; }
        .uc-badge-status.reserved { background: #fef9c3; color: #854d0e; }
        
        .uc-main { flex: 1; margin-bottom: 24px; }
        .uc-num { font-size: 0.8125rem; font-weight: 700; color: var(--terra-600); text-transform: uppercase; margin-bottom: 4px; display: block; }
        .uc-title { font-size: 1rem; font-weight: 800; color: #0f172a; margin-bottom: 8px; line-height: 1.2; }
        .uc-desc { font-size: 0.8125rem; color: #64748b; line-height: 1.5; margin-bottom: 16px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        
        .uc-price-row { display: flex; align-items: baseline; gap: 4px; margin-bottom: 20px; }
        .uc-price-row .amt { font-size: 1.125rem; font-weight: 800; color: #0f172a; }
        .uc-price-row .per { font-size: 0.75rem; font-weight: 600; color: #94a3b8; }
        
        .uc-features { display: flex; gap: 16px; margin-bottom: 24px; }
        .uc-feat { display: flex; align-items: center; gap: 6px; font-size: 0.8125rem; font-weight: 600; color: #475569; }
        
        .uc-footer { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #f1f5f9; padding-top: 20px; }
        .uc-actions { display: flex; gap: 8px; }
        .uc-btn { background: #f8fafc; border: none; width: 36px; height: 36px; border-radius: 10px; color: #64748b; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; justify-content: center; }
        .uc-btn:hover { background: #f1f5f9; color: #0f172a; transform: scale(1.1); }
        .uc-btn.danger:hover { background: #fee2e2; color: #ef4444; }
        
        .uo-loading { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 300px; color: #64748b; }
        .uo-empty { text-align: center; padding: 80px 0; max-width: 400px; margin: 0 auto; }
        .empty-icon { font-size: 2.25rem; margin-bottom: 24px; }
        .uo-empty h3 { font-size: 1.125rem; font-weight: 800; color: #0f172a; margin: 0 0 12px 0; }
        .uo-empty p { color: #64748b; line-height: 1.6; margin-bottom: 32px; }
      `}</style>
    </div>
  );
};

const UnitCard: React.FC<{ unit: Unit; onEdit: () => void; onDelete: () => void }> = ({ unit, onEdit, onDelete }) => {
  return (
    <div className="unit-card" onClick={onEdit}>
      <span className={`uc-badge-status ${unit.status.toLowerCase()}`}>{unit.status}</span>
      
      <div className="uc-main">
        <span className="uc-num">Unit {unit.unitNumber}</span>
        <h3 className="uc-title">{unit.title}</h3>
        <p className="uc-desc">{unit.description}</p>
        
        <div className="uc-price-row">
          <span className="amt">{formatCurrency(unit.baseRent, unit.currency)}</span>
          <span className="per">/ month</span>
        </div>

        <div className="uc-features">
          <div className="uc-feat"><span role="img" aria-label="bed">🛏️</span> {(unit as any).bedrooms || 1} Bed</div>
          <div className="uc-feat"><span role="img" aria-label="bath">🚿</span> {(unit as any).bathrooms || 1} Bath</div>
          {(unit as any).area > 0 && <div className="uc-feat"><span role="img" aria-label="size">📏</span> {(unit as any).area} m²</div>}
        </div>
      </div>

      <footer className="uc-footer">
        <div className="uc-stat-item" style={{ fontSize: '0.75rem', color: unit.currentTenantId ? '#10b981' : '#94a3b8', fontWeight: 700 }}>
          {unit.currentTenantId ? '● Occupied' : '○ Vacant'}
        </div>
        <div className="uc-actions">
          <button className="uc-btn" onClick={(e) => { e.stopPropagation(); onEdit(); }} title="Edit"><FileTextIcon size={16} /></button>
          <button className="uc-btn danger" onClick={(e) => { e.stopPropagation(); onDelete(); }} title="Delete"><TrashIcon size={16} /></button>
          <button className="uc-btn" onClick={(e) => e.stopPropagation()}><MoreVerticalIcon size={16} /></button>
        </div>
      </footer>
    </div>
  );
};
