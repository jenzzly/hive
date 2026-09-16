import { useState, useCallback } from 'react';
import { Unit } from './types';
import { UnitService } from './unitService';
import { useToast } from '../../hooks/useToast';

export const useUnitManagement = (propertyId: string) => {
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(false);
  const { show } = useToast();

  const fetchUnits = useCallback(async () => {
    setLoading(true);
    try {
      const data = await UnitService.getUnitsByProperty(propertyId);
      setUnits(data);
    } catch (err: any) {
      show(err.message || 'Failed to load units', 'error');
    } finally {
      setLoading(false);
    }
  }, [propertyId, show]);

  const addUnit = async (data: Partial<Unit>) => {
    try {
      await UnitService.createUnit(propertyId, data);
      show('Unit added successfully');
      await fetchUnits();
    } catch (err: any) {
      show(err.message || 'Failed to add unit', 'error');
    }
  };

  const updateUnit = async (unitId: string, data: Partial<Unit>) => {
    try {
      await UnitService.updateUnit(propertyId, unitId, data);
      show('Unit updated');
      await fetchUnits();
    } catch (err: any) {
      show(err.message || 'Failed to update unit', 'error');
    }
  };

  const removeUnit = async (unitId: string) => {
    if (!window.confirm('Are you sure you want to delete this unit?')) return;
    try {
      await UnitService.deleteUnit(propertyId, unitId);
      show('Unit deleted');
      await fetchUnits();
    } catch (err: any) {
      show(err.message || 'Failed to delete unit', 'error');
    }
  };

  return {
    units,
    loading,
    fetchUnits,
    addUnit,
    updateUnit,
    removeUnit
  };
};
