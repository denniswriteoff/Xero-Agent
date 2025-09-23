'use client';

import { useState, useEffect } from 'react';

interface Driver {
  id: string;
  name: string;
  detrackId: string;
  createdAt: string;
  updatedAt: string;
}

export default function DriverManagementTab() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [showDriverForm, setShowDriverForm] = useState(false);
  const [driverForm, setDriverForm] = useState({ name: '', detrackId: '' });
  const [isCreatingDriver, setIsCreatingDriver] = useState(false);
  const [driverMessage, setDriverMessage] = useState('');

  useEffect(() => {
    loadDrivers();
  }, []);

  const loadDrivers = async () => {
    try {
      const response = await fetch('/api/drivers');
      if (response.ok) {
        const data = await response.json();
        setDrivers(data);
      } else {
        console.error('Failed to load drivers');
      }
    } catch (error) {
      console.error('Error loading drivers:', error);
    }
  };

  const createDriver = async () => {
    setIsCreatingDriver(true);
    setDriverMessage('');
    
    try {
      const response = await fetch('/api/drivers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(driverForm),
      });

      if (response.ok) {
        setDriverMessage('Driver created successfully!');
        setDriverForm({ name: '', detrackId: '' });
        setShowDriverForm(false);
        loadDrivers();
        setTimeout(() => setDriverMessage(''), 3000);
      } else {
        const error = await response.json();
        setDriverMessage(error.error || 'Failed to create driver');
      }
    } catch (error) {
      console.error('Error creating driver:', error);
      setDriverMessage('Error creating driver');
    } finally {
      setIsCreatingDriver(false);
    }
  };

  const deleteDriver = async (driverId: string) => {
    if (!confirm('Are you sure you want to delete this driver?')) {
      return;
    }

    try {
      const response = await fetch(`/api/drivers/${driverId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setDriverMessage('Driver deleted successfully!');
        loadDrivers();
        setTimeout(() => setDriverMessage(''), 3000);
      } else {
        const error = await response.json();
        setDriverMessage(error.error || 'Failed to delete driver');
      }
    } catch (error) {
      console.error('Error deleting driver:', error);
      setDriverMessage('Error deleting driver');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white dark:bg-[#1E2023] rounded-lg p-4 sm:p-6 shadow-sm border border-gray-200 dark:border-[#2A2D31]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6 space-y-3 sm:space-y-0">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-black dark:text-white">Driver Management</h2>
            <p className="text-sm text-black dark:text-gray-400">Manage delivery drivers and their Detrack IDs</p>
          </div>
          <button
            onClick={() => setShowDriverForm(!showDriverForm)}
            className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
          >
            {showDriverForm ? 'Cancel' : 'Add Driver'}
          </button>
        </div>

        {driverMessage && (
          <div className={`mb-4 sm:mb-6 p-3 rounded-md text-sm ${
            driverMessage.includes('successfully') 
              ? 'bg-white text-black dark:bg-[#2A2D31] dark:text-white' 
              : 'bg-black text-white dark:bg-[#3A3D41] dark:text-white'
          }`}>
            {driverMessage}
          </div>
        )}

        {showDriverForm && (
          <div className="mb-4 sm:mb-6 p-4 bg-gray-50 dark:bg-[#2A2D31] rounded-lg shadow-sm border border-gray-200 dark:border-[#3A3D41]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="driverName" className="block text-sm font-medium text-black dark:text-white mb-2">
                  Driver Name
                </label>
                <input
                  type="text"
                  id="driverName"
                  value={driverForm.name}
                  onChange={(e) => setDriverForm({ ...driverForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                  placeholder="Enter driver name"
                />
              </div>
              <div>
                <label htmlFor="detrackId" className="block text-sm font-medium text-black dark:text-white mb-2">
                  Detrack ID
                </label>
                <input
                  type="text"
                  id="detrackId"
                  value={driverForm.detrackId}
                  onChange={(e) => setDriverForm({ ...driverForm, detrackId: e.target.value })}
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                  placeholder="Enter Detrack ID"
                />
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={createDriver}
                disabled={isCreatingDriver || !driverForm.name || !driverForm.detrackId}
                className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
              >
                {isCreatingDriver ? 'Creating...' : 'Create Driver'}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {drivers.length === 0 ? (
            <p className="text-black dark:text-gray-400 text-sm">No drivers found. Add your first driver above.</p>
          ) : (
            drivers.map((driver) => (
              <div key={driver.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-gray-50 dark:bg-[#2A2D31] rounded-lg shadow-sm border border-gray-200 dark:border-[#3A3D41] space-y-2 sm:space-y-0">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-black dark:text-white truncate">{driver.name}</div>
                  <div className="text-sm text-black dark:text-gray-400 truncate">Detrack ID: {driver.detrackId}</div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <div className="text-xs text-black dark:text-gray-400 whitespace-nowrap">
                    Added {new Date(driver.createdAt).toLocaleDateString()}
                  </div>
                  <button
                    onClick={() => deleteDriver(driver.id)}
                    className="px-2 py-1 bg-black text-white dark:bg-[#3A3D41] dark:text-white rounded text-xs hover:opacity-80 transition-opacity shadow-sm flex-shrink-0"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
