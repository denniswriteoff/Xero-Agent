'use client';

import { useState, useEffect } from 'react';

interface Command {
  id: string;
  command: string;
  message: string;
  description?: string;
  usageCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function CommandManagementTab() {
  const [commands, setCommands] = useState<Command[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [editingCommand, setEditingCommand] = useState<Command | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    command: '',
    message: '',
    description: '',
    isActive: true
  });

  useEffect(() => {
    loadCommands();
  }, []);

  const loadCommands = async () => {
    try {
      const response = await fetch('/api/commands?admin=true');
      if (response.ok) {
        const data = await response.json();
        setCommands(data);
      } else {
        console.error('Failed to load commands');
      }
    } catch (error) {
      console.error('Error loading commands:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMessage('');

    try {
      const url = editingCommand ? `/api/commands/${editingCommand.id}` : '/api/commands';
      const method = editingCommand ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        setSaveMessage(editingCommand ? 'Command updated successfully!' : 'Command created successfully!');
        setTimeout(() => setSaveMessage(''), 3000);
        setFormData({ command: '', message: '', description: '', isActive: true });
        setEditingCommand(null);
        setShowAddForm(false);
        loadCommands();
      } else {
        const errorData = await response.json();
        setSaveMessage(errorData.error || 'Failed to save command');
      }
    } catch (error) {
      console.error('Error saving command:', error);
      setSaveMessage('Error saving command');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (command: Command) => {
    setEditingCommand(command);
    setFormData({
      command: command.command,
      message: command.message,
      description: command.description || '',
      isActive: command.isActive
    });
    setShowAddForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this command?')) return;

    try {
      const response = await fetch(`/api/commands/${id}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setSaveMessage('Command deleted successfully!');
        setTimeout(() => setSaveMessage(''), 3000);
        loadCommands();
      } else {
        setSaveMessage('Failed to delete command');
      }
    } catch (error) {
      console.error('Error deleting command:', error);
      setSaveMessage('Error deleting command');
    }
  };

  const resetForm = () => {
    setFormData({ command: '', message: '', description: '', isActive: true });
    setEditingCommand(null);
    setShowAddForm(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-gray-500 dark:text-gray-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="bg-white dark:bg-[#1E2023] rounded-lg p-4 sm:p-6 shadow-sm border border-gray-200 dark:border-[#2A2D31]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 sm:mb-6 space-y-3 sm:space-y-0">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-black dark:text-white">Slash Commands</h2>
            <p className="text-sm text-black dark:text-gray-400">Manage quick commands that users can type with "/" in the chat</p>
          </div>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
          >
            {showAddForm ? 'Cancel' : 'Add Command'}
          </button>
        </div>

        {/* Add/Edit Form */}
        {showAddForm && (
          <div className="mb-4 sm:mb-6 p-4 bg-gray-50 dark:bg-[#2A2D31] rounded-lg shadow-sm border border-gray-200 dark:border-[#3A3D41]">
            <h3 className="text-lg font-medium text-black dark:text-white mb-4">
              {editingCommand ? 'Edit Command' : 'Add New Command'}
            </h3>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="command" className="block text-sm font-medium text-black dark:text-white mb-1">
                    Command *
                  </label>
                  <input
                    type="text"
                    id="command"
                    value={formData.command}
                    onChange={(e) => setFormData({ ...formData, command: e.target.value })}
                    placeholder="e.g., top, help, status"
                    className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                    required
                  />
                </div>
                
                <div className="flex items-center">
                  <label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={formData.isActive}
                      onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                      className="w-4 h-4 text-black dark:text-white bg-white dark:bg-[#3A3D41] border-gray-300 dark:border-[#4A4D51] rounded focus:ring-black dark:focus:ring-white"
                    />
                    <span className="text-sm text-black dark:text-white">Active</span>
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="message" className="block text-sm font-medium text-black dark:text-white mb-1">
                  Message *
                </label>
                <textarea
                  id="message"
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="The message that will be sent when this command is used"
                  className="w-full h-24 px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51] resize-vertical"
                  required
                />
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-black dark:text-white mb-1">
                  Description
                </label>
                <input
                  type="text"
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional description for the command"
                  className="w-full px-3 py-2 rounded-md bg-white dark:bg-[#3A3D41] text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white shadow-sm border border-gray-200 dark:border-[#4A4D51]"
                />
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-black text-white dark:bg-[#2A2D31] dark:text-white rounded-md hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition-opacity shadow-sm w-full sm:w-auto"
                >
                  {isSaving ? 'Saving...' : (editingCommand ? 'Update Command' : 'Create Command')}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="space-y-3">
          {commands.length === 0 ? (
            <p className="text-black dark:text-gray-400 text-sm">No commands found. Add your first command above.</p>
          ) : (
            commands.map((command) => (
              <div key={command.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 bg-gray-50 dark:bg-[#2A2D31] rounded-lg shadow-sm border border-gray-200 dark:border-[#3A3D41] space-y-2 sm:space-y-0">
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-black dark:text-white flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm bg-gray-100 dark:bg-[#3A3D41] px-2 py-1 rounded">
                      /{command.command}
                    </span>
                    {!command.isActive && (
                      <span className="px-2 py-1 text-xs bg-gray-200 dark:bg-[#4A4D51] text-gray-600 dark:text-gray-400 rounded-full flex-shrink-0">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-black dark:text-gray-400 truncate">{command.message}</div>
                  {command.description && (
                    <div className="text-xs text-black dark:text-gray-400 truncate">{command.description}</div>
                  )}
                  <div className="text-xs text-black dark:text-gray-400 mt-1">
                    Used {command.usageCount} times
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2 sm:mt-0">
                  <button
                    onClick={() => handleEdit(command)}
                    className="px-3 py-1 text-xs border border-gray-300 dark:border-[#4A4D51] text-black dark:text-white rounded hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(command.id)}
                    className="px-3 py-1 text-xs border border-gray-300 dark:border-[#4A4D51] text-black dark:text-white rounded hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Save Message */}
      {saveMessage && (
        <div className={`mb-4 sm:mb-6 p-3 rounded-md text-sm ${
          saveMessage.includes('successfully') 
            ? 'bg-white text-black dark:bg-[#2A2D31] dark:text-white' 
            : 'bg-black text-white dark:bg-[#3A3D41] dark:text-white'
        }`}>
          {saveMessage}
        </div>
      )}
    </div>
  );
}
