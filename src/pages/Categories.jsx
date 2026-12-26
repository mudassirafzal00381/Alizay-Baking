// Import React, Firebase, and icons
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useSaveMutation } from '../utils/useSaveMutation';
import { renameCategoryReferences } from '../services/catalog';
import { sameText } from '../utils/format';
import { compressImage, isImageFile } from '../utils/image';
import { Plus, Edit, Trash2, Loader2, X } from 'lucide-react';

// Get all categories from Firestore
const fetchCategories = async () => {
  const querySnapshot = await getDocs(collection(db, 'categories'));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Get all products from Firestore
const fetchProducts = async () => {
  const querySnapshot = await getDocs(collection(db, 'products'));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Main Categories page component
const Categories = () => {
  //  add popup, category details
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: '', emoji: '🎂', status: 'Active' });
  const [newCategoryImageFile, setNewCategoryImageFile] = useState(null);
  const [newCategoryImagePreview, setNewCategoryImagePreview] = useState(null);

  // Edit popup, category details

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editCategoryImageFile, setEditCategoryImageFile] = useState(null);
  const [editCategoryImagePreview, setEditCategoryImagePreview] = useState(null);
  const [shouldRemoveCurrentImage, setShouldRemoveCurrentImage] = useState(false);

  // Fetch categories and products data
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading: isCategoriesLoading, isError: isCategoriesError } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories
  });

  const { data: products = [], isLoading: isProductsLoading } = useQuery({
    queryKey: ['products'],
    queryFn: fetchProducts
  });

  // Closing also forgets the chosen picture; otherwise the next category would get it
  const closeAdd = () => {
    setIsAddModalOpen(false);
    setNewCategoryImageFile(null);
    setNewCategoryImagePreview(null);
  };
  const closeEdit = () => {
    setIsEditModalOpen(false);
    setEditingCategory(null);
    setEditCategoryImageFile(null);
    setEditCategoryImagePreview(null);
    setShouldRemoveCurrentImage(false);
  };

  const pickImage = (e, setFile, setPreview) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!isImageFile(file)) {
      alert('Please select a valid image file.');
      e.target.value = '';
      return;
    }
    setFile(file);
    setPreview(URL.createObjectURL(file));
  };

  // Products find their category by name, so a name must be filled in and unique
  const checkName = (category) => {
    if (!category.name?.trim()) return 'Please enter a category name.';
    if (categories.some(c => c.id !== category.id && sameText(c.name, category.name))) {
      return `A category called "${category.name.trim()}" already exists.`;
    }
    return null;
  };

  // Save new category to database
  const addMutation = useSaveMutation({
    mutationFn: async ({ categoryData, imageFile }) => {
      let imageUrl = '';
      if (imageFile) {
        imageUrl = await compressImage(imageFile);
      }
      const finalData = {
        ...categoryData,
        image: imageUrl,
        createdAt: new Date()
      };
      const docRef = await addDoc(collection(db, 'categories'), finalData);
      return { id: docRef.id, ...finalData };
    },
    //clear
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      closeAdd();
      setNewCategory({ name: '', emoji: '🎂', status: 'Active' });
    },
    onError: (error) => {
      console.error('Error adding category:', error);
      alert(error.code ? 'Failed to add the category. Please try again.' : error.message);
    },
  });

  // Update category in Firestore database
  const editMutation = useSaveMutation({
    mutationFn: async ({ categoryData, imageFile, removeImage }) => {
      const { id, ...data } = categoryData;
      let imageUrl = data.image || '';

      if (removeImage) {
        imageUrl = '';
      }

      if (imageFile) {
        imageUrl = await compressImage(imageFile);
      }

      const finalData = {
        ...data,
        image: imageUrl,
        updatedAt: new Date()
      };
      const docRef = doc(db, 'categories', id);
      await updateDoc(docRef, finalData);
      const oldName = categories.find(c => c.id === id)?.name;
      if (oldName && oldName !== finalData.name) {
        await renameCategoryReferences(oldName, finalData.name);
      }
      return { id, ...finalData };
    },
    //clear
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['quick_actions'] });
      closeEdit();
    },
    onError: (error) => {
      console.error('Error saving category:', error);
      alert(error.code ? 'Failed to save the category. Please try again.' : error.message);
    },
  });

  // Delete category from Firestore database
  const deleteMutation = useSaveMutation({
    mutationFn: async (category) => {
      // Count again with fresh data: a product may have been added in the meantime
      const count = (await fetchProducts()).filter(p => sameText(p.category, category.name)).length;
      if (count > 0) {
        throw new Error(`Cannot delete category "${category.name}" because it contains ${count} product(s). Please move the products to another category first.`);
      }
      await deleteDoc(doc(db, 'categories', category.id));
    },
    onError: (error) => {
      console.error('Error deleting category:', error);
      alert(error.code ? 'Failed to delete the category. Please try again.' : error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    }
  });

  //click submit,check new ,send db
  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (addMutation.isPending) return;
    const problem = checkName(newCategory);
    if (problem) {
      alert(problem);
      return;
    }
    addMutation.mutate({
      categoryData: { ...newCategory, name: newCategory.name.trim() },
      imageFile: newCategoryImageFile
    });
  };

  // Handle edit category form submit
  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (editMutation.isPending) return;
    const problem = checkName(editingCategory);
    if (problem) {
      alert(problem);
      return;
    }
    editMutation.mutate({
      categoryData: { ...editingCategory, name: editingCategory.name.trim() },
      imageFile: editCategoryImageFile,
      removeImage: shouldRemoveCurrentImage
    });
  };

  // Check products before deleting category
  const handleDelete = (category) => {
    // Count products inside this category
    const count = products.filter(p => sameText(p.category, category.name)).length;
    if (count > 0) {
      alert(`Cannot delete category "${category.name}" because it contains ${count} product(s). Please move the products to another category first.`);
      return;
    }

    if (window.confirm(`Are you sure you want to delete "${category.name}"?`)) {
      deleteMutation.mutate(category);
    }
  };

  // Combine loading and error states
  const isLoading = isCategoriesLoading || isProductsLoading;
  const isError = isCategoriesError;



  // UI
  // TEXT
  //button
  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Categories Management</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>Organize your products into categories.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsAddModalOpen(true)}>
          <Plus size={18} /> Add Category
        </button>
      </div>

      {/* Show loading, error */}
      <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
          </div>
        ) : isError ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
            Failed to load categories from database.
          </div>
        ) : (

          //display
          <table className="custom-table" style={{ minWidth: '800px' }}>
            {/* Table column headers */}
            <thead>
              <tr>
                <th>Icon/Image</th>
                <th>Category Name</th>
                <th>Products Count</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            {/* get all cate & count */}
            <tbody>
              {categories.map((cat, i) => {
                const count = products.filter(p => sameText(p.category, cat.name)).length;
                return (
                  <tr key={cat.id || i}>

                    {/* Show category image or emoji */}
                    <td>
                      {cat.image ? (
                        <img
                          src={cat.image}
                          alt={cat.name}
                          style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                        />
                      ) : (
                        <div style={{ fontSize: '24px', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f1f5f9', borderRadius: '8px' }}>
                          {cat.emoji || '🎂'}
                        </div>
                      )}
                    </td>

                    {/* display Category  and product count */}
                    <td style={{ fontWeight: '600' }}>{cat.name}</td>
                    <td>{count} items</td>
                    {/* status Active or disabled  */}
                    <td>
                      <span style={{
                        padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem', fontWeight: '600',
                        background: cat.status === 'Active' || !cat.status ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                        color: cat.status === 'Active' || !cat.status ? '#15803d' : '#b91c1c'
                      }}>
                        {cat.status || 'Active'}
                      </span>
                    </td>
                    {/* Edit and delete action buttons */}
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          title={`Edit ${cat.name}`}
                          style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px' }}
                          onClick={() => {
                            setEditingCategory(cat);
                            setIsEditModalOpen(true);
                            setShouldRemoveCurrentImage(false);
                          }}
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          title={`Delete ${cat.name}`}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px' }}
                          onClick={() => handleDelete(cat)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {categories.length === 0 && (
                <tr>
                  <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
                    No categories found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* click add category  */}
      {/* Popup modal to add category */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={closeAdd}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            {/* Modal title and close button */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Add New Category</h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }} aria-label="Close" onClick={closeAdd}>
                <X size={20} />
              </button>
            </div>
            {/* Add category form fields */}
            <form onSubmit={handleAddSubmit}>
              {/* Category name text input */}
              <div className="form-group">
                <label>Category Name *</label>
                <input
                  type="text"
                  required
                  aria-label="Category Name"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  placeholder="e.g. Cupcakes, Brownies"
                />
              </div>

              {/* Fallback emoji icon input */}
              <div className="form-group">
                <label>Emoji Icon (used if no image is uploaded)</label>
                <input
                  type="text"
                  value={newCategory.emoji}
                  onChange={(e) => setNewCategory({ ...newCategory, emoji: e.target.value })}
                  placeholder="e.g. 🧁, 🍩"
                />
              </div>

              {/* status Active or disabled  */}
              <div className="form-group">
                <label>Status</label>
                <select
                  value={newCategory.status}
                  onChange={(e) => setNewCategory({ ...newCategory, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Disabled">Disabled</option>
                </select>
              </div>

              {/* Category image upload and preview */}
              <div className="form-group">
                <label>Category Image/Icon</label>
                <input
                  type="file"
                  accept="image/*"
                  aria-label="Category Image"
                  onChange={(e) => pickImage(e, setNewCategoryImageFile, setNewCategoryImagePreview)}
                  style={{ border: 'none', padding: '6px 0' }}
                />
                {newCategoryImagePreview && (
                  <div style={{ marginTop: '10px', textAlign: 'center', position: 'relative', display: 'inline-block' }}>
                    <img src={newCategoryImagePreview} alt="Preview" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                    <button
                      type="button"
                      style={{ display: 'block', margin: '8px auto 0 auto', background: '#cbd5e1', color: '#334155', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}
                      onClick={() => {
                        setNewCategoryImageFile(null);
                        setNewCategoryImagePreview(null);
                      }}
                    >
                      Remove Selected
                    </button>
                  </div>
                )}
              </div>

              {/* Cancel and submit form buttons */}
              <div className="form-actions" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={closeAdd}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={addMutation.isPending}>
                  {addMutation.isPending ? 'Adding Category...' : 'Add Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup modal to edit category */}
      {isEditModalOpen && editingCategory && (
        <div className="modal-overlay" onClick={closeEdit}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            {/* Edit modal header and close */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>Edit Category</h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer' }} onClick={closeEdit}>
                <X size={20} />
              </button>
            </div>
            {/* Edit category form fields */}
            <form onSubmit={handleEditSubmit}>
              {/* Edit category name input */}
              <div className="form-group">
                <label>Category Name *</label>
                <input
                  type="text"
                  required
                  aria-label="Category Name"
                  value={editingCategory.name || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                  placeholder="e.g. Cupcakes, Brownies"
                />
              </div>

              {/* Edit category emoji input */}
              <div className="form-group">
                <label>Emoji Icon (used if no image is uploaded)</label>
                <input
                  type="text"
                  value={editingCategory.emoji || ''}
                  onChange={(e) => setEditingCategory({ ...editingCategory, emoji: e.target.value })}
                  placeholder="e.g. 🧁, 🍩"
                />
              </div>

              {/* Edit category status dropdown */}
              <div className="form-group">
                <label>Status</label>
                <select
                  value={editingCategory.status || 'Active'}
                  onChange={(e) => setEditingCategory({ ...editingCategory, status: e.target.value })}
                >
                  <option value="Active">Active</option>
                  <option value="Disabled">Disabled</option>
                </select>
              </div>

              {/* Update or remove category image */}
              <div className="form-group">
                <label>Category Image/Icon</label>
                {editingCategory.image && !shouldRemoveCurrentImage ? (
                  <div style={{ margin: '10px 0', textAlign: 'center' }}>
                    <img src={editingCategory.image} alt="Current category icon" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                    <button
                      type="button"
                      style={{ display: 'block', margin: '8px auto 0 auto', background: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}
                      onClick={() => setShouldRemoveCurrentImage(true)}
                    >
                      Remove Current Image
                    </button>
                  </div>
                ) : (
                  <div>
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Category Image"
                  onChange={(e) => pickImage(e, setEditCategoryImageFile, setEditCategoryImagePreview)}
                      style={{ border: 'none', padding: '6px 0' }}
                    />
                    {editCategoryImagePreview && (
                      <div style={{ marginTop: '10px', textAlign: 'center' }}>
                        <img src={editCategoryImagePreview} alt="Preview" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ display: 'block', margin: '8px auto 0 auto', padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}
                          onClick={() => {
                            setEditCategoryImageFile(null);
                            setEditCategoryImagePreview(null);
                          }}
                        >
                          Remove Selected
                        </button>
                      </div>
                    )}
                    {shouldRemoveCurrentImage && (
                      <div style={{ fontSize: '0.85rem', color: '#dc2626', marginTop: '5px', fontWeight: '500' }}>
                        * Current image will be deleted upon saving.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Cancel and save changes buttons */}
              <div className="form-actions" style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1rem', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-secondary" onClick={closeEdit}>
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


export default Categories;
