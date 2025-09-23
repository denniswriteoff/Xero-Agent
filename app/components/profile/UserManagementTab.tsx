'use client';

import { useState, useEffect } from 'react';

interface User {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function UserManagementTab() {
  const [users, setUsers] = useState<User[]>([]);
  const [showUserForm, setShowUserForm] = useState(false);
  const [userForm, setUserForm] = useState({ name: '', email: '', password: '', isAdmin: false });
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [userMessage, setUserMessage] = useState('');

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const response = await fetch('/api/users');
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
      } else {
        console.error('Failed to load users');
      }
    } catch (error) {
      console.error('Error loading users:', error);
    }
  };

  const createUser = async () => {
    setIsCreatingUser(true);
    setUserMessage('');
    
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(userForm),
      });

      if (response.ok) {
        setUserMessage('User created successfully!');
        setUserForm({ name: '', email: '', password: '', isAdmin: false });
        setShowUserForm(false);
        loadUsers();
        setTimeout(() => setUserMessage(''), 3000);
      } else {
        const error = await response.json();
        setUserMessage(error.error || 'Failed to create user');
      }
    } catch (error) {
      console.error('Error creating user:', error);
      setUserMessage('Error creating user');
    } finally {
      setIsCreatingUser(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white dark:bg-[#1E2023] rounded-lg p-4 sm:p-6 shadow-sm border border-gray-200 dark:border-[#2A2D31]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6 space-y-3 sm:space-y-0">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-black dark:text-white">User Management</h2>
            <p className="text-sm text-black dark:text-gray-400">Create new user accounts for the system</p>
          </div>
          <button
            onClick={() => setShowUserForm(!showUserForm)}
            className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
          >
            {showUserForm ? 'Cancel' : 'Add User'}
          </button>
        </div>

        {userMessage && (
          <div className={`mb-4 sm:mb-6 p-3 rounded-md text-sm ${
            userMessage.includes('successfully') 
              ? 'bg-white text-black dark:bg-[#2A2D31] dark:text-white' 
              : 'bg-black text-white dark:bg-[#3A3D41] dark:text-white'
          }`}>
            {userMessage}
          </div>
        )}

        {showUserForm && (
          <div className="mb-4 sm:mb-6 p-4 bg-gray-50 dark:bg-[#2A2D31] rounded-lg shadow-sm border border-gray-200 dark:border-[#3A3D41]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="userName" className="block text-sm font-medium text-black dark:text-white mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  id="userName"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                  placeholder="Enter full name"
                />
              </div>
              <div>
                <label htmlFor="userEmail" className="block text-sm font-medium text-black dark:text-white mb-2">
                  Email
                </label>
                <input
                  type="email"
                  id="userEmail"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                  placeholder="Enter email address"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-1">
                <label htmlFor="userPassword" className="block text-sm font-medium text-black dark:text-white mb-2">
                  Password
                </label>
                <input
                  type="password"
                  id="userPassword"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                  placeholder="Enter password"
                />
              </div>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={userForm.isAdmin}
                  onChange={(e) => setUserForm({ ...userForm, isAdmin: e.target.checked })}
                  className="w-4 h-4 text-black dark:text-white bg-white dark:bg-[#3A3D41] border-gray-300 dark:border-[#4A4D51] rounded focus:ring-black dark:focus:ring-white"
                />
                <span className="text-sm font-medium text-black dark:text-white">Admin User</span>
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                onClick={createUser}
                disabled={isCreatingUser || !userForm.name || !userForm.email || !userForm.password}
                className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
              >
                {isCreatingUser ? 'Creating...' : 'Create User'}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {users.length === 0 ? (
            <p className="text-black dark:text-gray-400 text-sm">No users found. Add your first user above.</p>
          ) : (
            users.map((user) => (
              <div key={user.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-gray-50 dark:bg-[#2A2D31] rounded-lg shadow-sm border border-gray-200 dark:border-[#3A3D41] space-y-2 sm:space-y-0">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-black dark:text-white flex items-center gap-2 flex-wrap">
                    <span className="truncate">{user.name}</span>
                    {user.isAdmin && (
                      <span className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded-full flex-shrink-0">
                        Admin
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-black dark:text-gray-400 truncate">{user.email}</div>
                </div>
                <div className="text-xs text-black dark:text-gray-400 whitespace-nowrap">
                  Joined {new Date(user.createdAt).toLocaleDateString()}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
