// Import React, Firebase, and icons
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useSaveMutation } from '../utils/useSaveMutation';
import { renameOccasionReferences } from '../services/catalog';
import { sameText } from '../utils/format';
import { Plus, Edit, Trash2, Loader2, X } from 'lucide-react';

// Get all occasions from Firestore
const fetchQuickActions = async () => {
  const querySnapshot = await getDocs(collection(db, 'quick_actions'));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Get all categories from Firestore
const fetchCategories = async () => {
  const querySnapshot = await getDocs(collection(db, 'categories'));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Category is empty until the admin picks one; the form then shows the first category
const EMPTY_ACTION = { label: '', emoji: '🎉', category: '', status: 'Active' };

// Main QuickActions page component
const QuickActions = () => {


  //manage add edit popup ,store details
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newAction, setNewAction] = useState(EMPTY_ACTION);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingAction, setEditingAction] = useState(null);

  // Fetch occasions and categories data,load ,eror
  const queryClient = useQueryClient();

  const { data: quickActions = [], isLoading: isActionsLoading, isError: isActionsError } = useQuery({
    queryKey: ['quick_actions'],
    queryFn: fetchQuickActions
  });
  const { data: categories = [], isLoading: isCategoriesLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories
  });

  // Filter active category names from db
  const activeCategoryNames = categories
    .filter(c => c.status === 'Active' || !c.status)
    .map(c => c.name);

  // no category found ,use default category list 
  const availableCategories = activeCategoryNames.length > 0
    ? activeCategoryNames
    : ['Cake', 'cup cake', 'donuts', 'Custom cakes', 'Wedding cakes'];

  // Keep a target that is no longer in the list, so that editing does not change it
  const currentTarget = editingAction?.category;
  const editTargets = !currentTarget || currentTarget === 'custom_builder' || availableCategories.includes(currentTarget)
    ? availableCategories
    : [currentTarget, ...availableCategories];

  // Products find their occasion by name, so a name must be filled in and unique
  const prepare = (action) => {
    const label = action.label?.trim();
    if (!label) return { problem: 'Please enter an occasion name.' };
    if (quickActions.some(q => q.id !== action.id && sameText(q.label, label))) {
      return { problem: `An occasion called "${label}" already exists.` };
    }
    return { data: { ...action, label, category: action.category || availableCategories[0] } };
  };

  // Save new occasion to database
  const addMutation = useSaveMutation({
    mutationFn: async (actionData) => {
      const finalData = {
        ...actionData,
        createdAt: new Date()
      };
      const docRef = await addDoc(collection(db, 'quick_actions'), finalData);
      return { id: docRef.id, ...finalData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick_actions'] });
      setIsAddModalOpen(false);
      setNewAction(EMPTY_ACTION);
    },
    onError: (error) => {
      console.error('Error adding occasion:', error);
      alert(error.code ? 'Failed to add the occasion. Please try again.' : error.message);
    },
  });

  // Update occasion in Firestore database
  const editMutation = useSaveMutation({
    mutationFn: async (actionData) => {
      const { id, ...data } = actionData;
      const finalData = {
        ...data,
        updatedAt: new Date()
      };
      const docRef = doc(db, 'quick_actions', id);
      await updateDoc(docRef, finalData);
      const oldLabel = quickActions.find(q => q.id === id)?.label;
      if (oldLabel && oldLabel !== finalData.label) {
        await renameOccasionReferences(oldLabel, finalData.label);
      }
      return { id, ...finalData };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick_actions'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setIsEditModalOpen(false);
      setEditingAction(null);
    },
    onError: (error) => {
      console.error('Error saving occasion:', error);
      alert(error.code ? 'Failed to save the occasion. Please try again.' : error.message);
    },
  });

  // Delete occasion from Firestore database
  const deleteMutation = useSaveMutation({
    mutationFn: async (id) => {
      await deleteDoc(doc(db, 'quick_actions', id));
      return id;
    },
    onError: (error) => {
      console.error('Error deleting occasion:', error);
      alert(error.code ? 'Failed to delete the occasion. Please try again.' : error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick_actions'] });
    }
  });

  // Handle add occasion form submit to db 
  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (addMutation.isPending) return;
    const { problem, data } = prepare(newAction);
    if (problem) {
      alert(problem);
      return;
    }
    addMutation.mutate(data);
  };

  // Handle edit occasion form submit
  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (editMutation.isPending) return;
    const { problem, data } = prepare(editingAction);
    if (problem) {
      alert(problem);
      return;
    }
    editMutation.mutate(data);
  };

  // Confirm before deleting an occasion
  const handleDelete = (action) => {
    if (window.confirm(`Are you sure you want to delete "${action.label}"?`)) {
      deleteMutation.mutate(action.id);
    }
  };

  // Combine loading and error states
  const isLoading = isActionsLoading || isCategoriesLoading;
  const isError = isActionsError;

  // UI
  // text
  // button 
  return (
    <div className="animate-fade-in">
      {/* Page title and add button */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Shop by Occasion Management</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>Configure quick-access categories for the customer app home screen.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsAddModalOpen(true)}>
          <Plus size={18} /> Add Occasion
        </button>
      </div>

      {/* Show loading, error, or table */}
      <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
          </div>
        ) : isError ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
            Failed to load shop by occasion from database.
          </div>
        ) : (
          /* Display occasions in data table */
          <table className="custom-table" style={{ minWidth: '800px' }}>
            {/* Table column headers */}
            <thead>
              <tr>
                <th>Emoji Icon</th>
                <th>Occasion Label</th>
                <th>Mapped Category / Action</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            {/* get occasion from db */}
            <tbody>
              {quickActions.map((action, i) => (
                <tr key={action.id || i}>
                  {/* Show occasion emoji icon */}
                  <td>
                    <div style={{ fontSize: '24px', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', borderRadius: '8px' }}>
                      {action.emoji || '🎉'}
                    </div>
                  </td>
                  {/*  display Occasion ,category ,custom*/}
                  <td style={{ fontWeight: '600' }}>{action.label}</td>
                  <td>
                    <span style={{
                      padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '600',
                      background: 'rgba(135,206,235,0.15)',
                      color: 'var(--color-primary-dark)'
                    }}>
                      {action.category === 'custom_builder' ? '⚙️ Custom Cake Builder' : action.category}
                    </span>
                  </td>
                  {/* Active or disabled status badge */}
                  <td>
                    <span style={{
                      padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '600',
                      background: action.status === 'Active' || !action.status ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                      color: action.status === 'Active' || !action.status ? '#15803d' : '#b91c1c'
                    }}>
                      {action.status || 'Active'}
                    </span>
                  </td>
                  {/* Edit and delete action buttons */}
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        title={`Edit ${action.label}`}
                        style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px' }}
                        onClick={() => {
                          setEditingAction(action);
                          setIsEditModalOpen(true);
                        }}
                      >
                        <Edit size={18} />
                      </button>
                      <button
                        title={`Delete ${action.label}`}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}
                        onClick={() => handleDelete(action)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {quickActions.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
                    No occasions found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Popup modal to add occasion */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            {/* Modal title and close button */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Add Occasion</h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }} onClick={() => setIsAddModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            {/* Add occasion form fields */}
            <form onSubmit={handleAddSubmit}>
              {/* Occasion label text input */}
              <div className="form-group">
                <label>Action Label *</label>
                <input
                  type="text"
                  required
                  aria-label="Occasion Name"
                  value={newAction.label}
                  onChange={(e) => setNewAction({ ...newAction, label: e.target.value })}
                  placeholder="e.g. Birthday Cakes, Engagement"
                />
              </div>

              {/* Occasion emoji icon input */}
              <div className="form-group">
                <label>Emoji Icon *</label>
                <input
                  type="text"
                  required
                  value={newAction.emoji}
                  onChange={(e) => setNewAction({ ...newAction, emoji: e.target.value })}
                  placeholder="e.g. 🎉, 🎂"
                />
              </div>

              {/* Select target category or builder */}
              <div className="form-group">
                <label>Mapped Category / Target *</label>
                <select
                  aria-label="Target"
                  value={newAction.category || availableCategories[0]}
                  onChange={(e) => setNewAction({ ...newAction, category: e.target.value })}
                >
                  {availableCategories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="custom_builder">Custom Cake Builder (Special Screen)</option>
                </select>
              </div>

              {/* status Active or disabled  */}
              <div className="form-group">
                <label>Status</label>
                <select
                  value={newAction.status}
                  onChange={(e) => setNewAction({ ...newAction, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Disabled">Disabled</option>
                </select>
              </div>

              {/* Cancel and submit form buttons */}
              <div className="form-actions" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={addMutation.isPending}>
                  {addMutation.isPending ? 'Adding...' : 'Add Occasion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup modal to edit occasion */}
      {isEditModalOpen && editingAction && (
        <div className="modal-overlay" onClick={() => {
          setIsEditModalOpen(false);
          setEditingAction(null);
        }}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            {/* Edit modal header and close */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Edit Occasion</h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }} onClick={() => {
                setIsEditModalOpen(false);
                setEditingAction(null);
              }}>
                <X size={20} />
              </button>
            </div>
            {/* Edit occasion form fields */}
            <form onSubmit={handleEditSubmit}>
              {/* Edit occasion label input */}
              <div className="form-group">
                <label>Action Label *</label>
                <input
                  type="text"
                  required
                  aria-label="Occasion Name"
                  value={editingAction.label || ''}
                  onChange={(e) => setEditingAction({ ...editingAction, label: e.target.value })}
                  placeholder="e.g. Birthday Cakes, Engagement"
                />
              </div>

              {/* Edit occasion emoji input */}
              <div className="form-group">
                <label>Emoji Icon *</label>
                <input
                  type="text"
                  required
                  value={editingAction.emoji || ''}
                  onChange={(e) => setEditingAction({ ...editingAction, emoji: e.target.value })}
                  placeholder="e.g. 🎉, 🎂"
                />
              </div>

              {/* Edit mapped category dropdown */}
              <div className="form-group">
                <label>Mapped Category / Target *</label>
                <select
                  aria-label="Target"
                  value={editingAction.category || availableCategories[0]}
                  onChange={(e) => setEditingAction({ ...editingAction, category: e.target.value })}
                >
                  {editTargets.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="custom_builder">Custom Cake Builder (Special Screen)</option>
                </select>
              </div>

              {/* Edit occasion status dropdown */}
              <div className="form-group">
                <label>Status</label>
                <select
                  value={editingAction.status || 'Active'}
                  onChange={(e) => setEditingAction({ ...editingAction, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Disabled">Disabled</option>
                </select>
              </div>

              {/* Cancel and save changes buttons */}
              <div className="form-actions" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setIsEditModalOpen(false);
                  setEditingAction(null);
                }}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={editMutation.isPending}>
                  {editMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};


export default QuickActions;
