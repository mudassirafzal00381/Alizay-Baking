// Import React, Firebase, and icons
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { flavourChoicesOf } from '../../customer-app/src/utils/cakeChoices.js';
import { missingFacts, SUGAR_CHOICES } from '../../customer-app/src/utils/shopWords.js';
import FoodFields from '../components/FoodFields';
import GroupFields from '../components/GroupFields';
import { flavoursOf, occasionsOf, uniqueNames } from '../../customer-app/src/utils/occasions.js';
import { isLeadTime } from '../utils/deliverySettings';
import { MAX_LEAD } from '../../customer-app/src/utils/delivery.js';
import { useSaveMutation } from '../utils/useSaveMutation';
import { isBoxCount, MAX_IN_BOX, perUnit, PRICE_UNITS } from '../../customer-app/src/utils/units.js';
import { isInStock, parsePrice, toNumber } from '../utils/format';
import { slugify } from '../../customer-app/src/utils/links.js';
import { photoSource } from '../../customer-app/src/utils/productPhoto.js';
import PriceUnitFields from '../components/PriceUnitFields';
import { compressImage, isImageFile } from '../utils/image';
import { Plus, Search, Filter, Edit, Trash2, Image as ImageIcon, Loader2, X } from 'lucide-react';
import './Products.css';

// Get all products from Firestore
const fetchProducts = async () => {
  const querySnapshot = await getDocs(collection(db, 'products'));
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
};

// Get all categories from Firestore
const fetchCategories = async () => {
  const querySnapshot = await getDocs(collection(db, 'categories'));
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
};

// Get all occasions from Firestore
const fetchQuickActions = async () => {
  const querySnapshot = await getDocs(collection(db, 'quick_actions'));
  return querySnapshot.docs.map(doc => ({
    id: doc.id,
    ...doc.data()
  }));
};

// Category is empty until the admin picks one; the form then shows the first category
const EMPTY_PRODUCT = { name: '', category: '', price: '', priceUnit: '', unitCount: '', stock: 99, featured: false };

// Check the form and prepare the values to save
const prepareProduct = ({ flavourText, choiceText, ...form }, defaultCategory) => {
  const name = String(form.name || '').trim();
  const price = parsePrice(form.price);
  if (!name) return { problem: 'Please enter a product name.' };
  if (price === null) return { problem: 'Please enter a price above 0.' };
  if (!PRICE_UNITS.some(([unit]) => unit === form.priceUnit)) return { problem: 'Please choose what the price is for: per lb, per piece, per box or per dozen.' };
  if (form.priceUnit === 'box' && !isBoxCount(form.unitCount)) return { problem: `Please enter how many are in one box, from 2 to ${MAX_IN_BOX}.` };
  if (!isLeadTime(form.leadHours)) return { problem: `The preparation time must be a whole number from 0 to ${MAX_LEAD} hours.` };
  const allergens = Array.isArray(form.allergens) ? form.allergens : [];
  if (form.eggless && allergens.includes('Egg')) return { problem: 'A product cannot be eggless and contain egg. Please untick one of them.' };
  const flavourChoices = choiceText === undefined ? flavourChoicesOf(form) : uniqueNames(choiceText.split(','));
  if (flavourChoices.length === 1) return { problem: 'Please enter at least two flavours to choose from, or leave this field empty.' };
  if (flavourChoices.some((name) => name.length > 100)) return { problem: 'Please separate the flavours to choose from with commas.' };
  const inStock = isInStock(form);
  return {
    data: {
      ...form,
      name,
      price,
      unitCount: form.priceUnit === 'box' ? Number(form.unitCount) : null,
      category: form.category || defaultCategory,
      occasions: occasionsOf(form),
      occasion: occasionsOf(form)[0] || '',
      flavours: flavourText === undefined ? flavoursOf(form) : uniqueNames(flavourText.split(',')),
      flavourChoices,
      stock: inStock ? Math.max(parseInt(form.stock, 10) || 99, 1) : 0,
      isAvailable: inStock,
      leadHours: Number(form.leadHours) || 0,
      ingredients: String(form.ingredients || '').trim(),
      allergens,
      allergensChecked: form.allergensChecked === true,
      sugarFree: SUGAR_CHOICES.includes(form.sugarFree) ? form.sugarFree : '',
      storage: String(form.storage || '').trim(),
      eggless: form.eggless === true,
      halal: form.halal === true,
      ownWork: form.ownWork === true,
      bestseller: form.bestseller === true,
      featured: !!form.featured,
      isFeatured: !!form.featured
    }
  };
};

// Keep a value that is no longer in the list, so that editing does not hide or change it
const withCurrent = (options, current) => (!current || options.includes(current) ? options : [current, ...options]);

// Main Products page component
const Products = () => {
  // Search and category filter states
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');

  // Sync search box with URL (a new search from the results page)
  const urlTerm = searchParams.get('search');
  const [lastUrlTerm, setLastUrlTerm] = useState(urlTerm);
  if (urlTerm !== lastUrlTerm) {
    setLastUrlTerm(urlTerm);
    if (urlTerm !== null) setSearchTerm(urlTerm);
  }

  // add popup, product details
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState(EMPTY_PRODUCT);
  const [newProductImageFile, setNewProductImageFile] = useState(null);
  const [newProductImagePreview, setNewProductImagePreview] = useState(null);

  // Edit popup, product details
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editProductImageFile, setEditProductImageFile] = useState(null);
  const [editProductImagePreview, setEditProductImagePreview] = useState(null);
  const [shouldRemoveCurrentImage, setShouldRemoveCurrentImage] = useState(false);

  // Fetch products, categories, and occasions
  const queryClient = useQueryClient();

  const { data: products = [], isLoading, isError, error } = useQuery({
    queryKey: ['products'],
    queryFn: fetchProducts
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories
  });

  const { data: quickActions = [] } = useQuery({
    queryKey: ['quick_actions'],
    queryFn: fetchQuickActions
  });

  // Filter active categories and occasions,default ,first 
  const activeCategories = categories.length > 0
    ? categories.filter(c => c.status === 'Active' || !c.status).map(c => c.name)
    : ['Cake', 'Cupcakes', 'Donuts', 'Custom Cakes', 'Wedding Cakes'];

  const activeOccasions = quickActions.filter(q => (q.status === 'Active' || !q.status) && q.category !== 'custom_builder').map(q => q.label);

  const defaultCategory = activeCategories[0] || 'Cake';

  const closeAdd = () => {
    setIsAddModalOpen(false);
    setNewProductImageFile(null);
    setNewProductImagePreview(null);
  };
  const closeEdit = () => {
    setIsEditModalOpen(false);
    setEditingProduct(null);
    setEditProductImageFile(null);
    setEditProductImagePreview(null);
    setShouldRemoveCurrentImage(false);
  };

  // Show the chosen picture, or explain why the file cannot be used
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

  // Save new product to database
  const addProductMutation = useSaveMutation({
    mutationFn: async ({ productData, imageFile }) => {
      let imageUrl = '';
      if (imageFile) {
        imageUrl = await compressImage(imageFile);
      }

      const finalData = {
        ...productData,
        image: imageUrl,
        hasPhoto: Boolean(imageUrl), // the website asks this instead of loading every photo
      };
      const docRef = await addDoc(collection(db, 'products'), finalData);
      return { id: docRef.id, ...finalData };
    },
    // clear screen for next adding 
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      closeAdd();
      setNewProduct(EMPTY_PRODUCT);
    },
    onError: (error) => {
      console.error('Error adding product:', error);
      alert(error.code ? 'Failed to add the product. Please try again.' : error.message);
    },
  });

  // Handle add product form submit
  // click submit,check n p,convert ,send db
  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (addProductMutation.isPending) return;
    const { problem, data } = prepareProduct(newProduct, defaultCategory);
    if (problem) {
      alert(problem);
      return;
    }

    addProductMutation.mutate({
      productData: data,
      imageFile: newProductImageFile
    });
  };

  // Update product in Firestore database
  const editProductMutation = useSaveMutation({
    mutationFn: async ({ productData, imageFile, removeImage }) => {
      const { id, ...data } = productData;
      let imageUrl = data.image || '';

      if (removeImage) {
        imageUrl = '';
      }

      // Upload new image if provided
      if (imageFile) {
        imageUrl = await compressImage(imageFile);
      }

      // The name is the address of the page on the website: links with the old one still arrive
      const before = products.find((item) => item.id === id);
      const renamed = before?.name && slugify(before.name) !== slugify(data.name);
      const earlierNames = renamed ? [...new Set([...(before.earlierNames || []), before.name])].slice(-20) : null;
      const finalData = { ...data, image: imageUrl, hasPhoto: Boolean(photoSource(imageUrl)), ...(earlierNames ? { earlierNames } : {}) };
      const docRef = doc(db, 'products', id);
      await updateDoc(docRef, finalData);
      return { id, ...finalData };
    },
    //clear 
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      closeEdit();
    },
    onError: (error) => {
      console.error('Error saving product:', error);
      alert(error.code ? 'Failed to save the product. Please try again.' : error.message);
    },
  });

  // Handle edit product form submit
  // click submit,check n p,convert ,send db
  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (editProductMutation.isPending) return;
    const { problem, data } = prepareProduct(editingProduct, defaultCategory);
    if (problem) {
      alert(problem);
      return;
    }

    editProductMutation.mutate({
      productData: data,
      imageFile: editProductImageFile,
      removeImage: shouldRemoveCurrentImage
    });
  };

  // Delete product from Firestore database
  const deleteProductMutation = useSaveMutation({
    mutationFn: async (product) => {
      const { id } = product;
      await deleteDoc(doc(db, 'products', id));
      return id;
    },
    onError: (error) => {
      console.error('Error deleting product:', error);
      alert(error.code ? 'Failed to delete the product. Please try again.' : error.message);
    },
    // clear
    onSuccess: (deletedId) => {
      queryClient.setQueryData(['products'], (old) => old ? old.filter(p => p.id !== deletedId) : []);
      queryClient.invalidateQueries({ queryKey: ['products'] });
    }
  });

  // Confirm before deleting a product
  const handleDelete = (product) => {
    if (window.confirm(`Are you sure you want to delete "${product.name}"?`)) {
      deleteProductMutation.mutate(product);
    }
  };

  // Filter products by search text
  const term = searchTerm.trim().toLowerCase();
  const filteredProducts = products.filter(product => {
    const matchesSearch = [product.name, product.category].some(value => String(value || '').toLowerCase().includes(term));
    const matchesCategory = categoryFilter === 'All Categories' || product.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });
  const incomplete = products.filter((product) => missingFacts(product).length > 0);
  const openEdit = (product) => {
    setEditingProduct(product);
    setIsEditModalOpen(true);
    setShouldRemoveCurrentImage(false);
  };
  //actual screen ui
  // text*
  return (
    <div className="products-page animate-fade-in">
      {/* Page title and add button */}
      <div className="page-header">
        <div>
          <h1>Product Management</h1>
          <p>Add, edit, or remove bakery products.</p>
        </div>

        {/* add button  */}
        <button className="btn btn-primary" onClick={() => setIsAddModalOpen(true)}>
          <Plus size={18} />
          Add Product
        </button>
      </div>

      {/* Search box  */}
      <div className="glass-panel controls-bar">
        <div className="search-box" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={18} className="icon" />
          <input
            type="text"
            placeholder="Search products..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ paddingRight: searchTerm ? '30px' : '10px' }}
          />
          {searchTerm && (
            <X
              size={16}
              onClick={() => setSearchTerm('')}
              style={{ position: 'absolute', right: '10px', cursor: 'pointer', color: 'var(--color-text-muted)' }}
            />
          )}
        </div>
        {/* category */}
        <div className="filter-box">
          <Filter size={18} className="icon" />
          <select
            aria-label="Filter by category"
            style={{ cursor: 'pointer' }}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="All Categories">All Categories</option>
            {activeCategories.map(catName => (
              <option key={catName} value={catName}>{catName}</option>
            ))}
          </select>
        </div>
      </div>

      {/* What customers cannot read yet, because nobody has filled it in */}
      {incomplete.length > 0 && (
        <details className="glass-panel" style={{ padding: '14px 20px', marginBottom: '20px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>{incomplete.length} {incomplete.length === 1 ? 'product needs' : 'products need'} food facts</summary>
          <p style={{ margin: '8px 0', color: 'var(--color-text-muted)' }}>Until then customers read "Please ask us before ordering". Click a product to complete it.</p>
          <ul style={{ margin: 0, paddingLeft: '18px', maxHeight: '260px', overflowY: 'auto' }}>
            {incomplete.map((product) => (
              <li key={product.id}><button type="button" style={{ background: 'none', border: 'none', padding: '6px 0', font: 'inherit', cursor: 'pointer', color: 'var(--color-primary)', textDecoration: 'underline' }} onClick={() => openEdit(product)}>{product.name}</button>: {missingFacts(product).join(', ')}</li>
            ))}
          </ul>
        </details>
      )}

      {/* Show loading, error, or products */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
        </div>
      ) : isError ? (
        <div className="glass" style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
          Failed to load products from database.<br />
          Error: {error?.message}
        </div>
      ) : (
        /* Display all filtered product cards */
        <div className="products-grid">
          {filteredProducts.map((product) => (
            <div key={product.id} className="product-card glass">
              {/* Product image and featured badge */}
              <div className="product-image-placeholder" style={{ background: 'none' }}>
                {product.image ? (
                  <img
                    src={product.image}
                    alt={product.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <ImageIcon size={40} className="placeholder-icon" style={{ display: 'block', margin: 'auto' }} />
                )}
                {/* feature only feature  */}
                {product.featured && <span className="featured-badge">Featured</span>}
              </div>


              {/*display all Product name, price, and stock */}
              <div className="product-info">
                <span className="product-category">{product.category}</span>
                <h3>{product.name}</h3>
                <div className="product-meta">
                  <span className="price">
                    PKR {toNumber(product.price).toLocaleString()} {perUnit(product)}
                  </span>
                  <span className={`stock ${isInStock(product) ? '' : 'low'}`}>
                    {isInStock(product) ? 'Stock In' : 'Stock Out'}
                  </span>
                </div>

                {/* Edit and delete mini buttons */}
                <div className="product-actions">
                  <button
                    className="btn-icon edit"
                    title={`Edit ${product.name}`}
                    onClick={() => openEdit(product)}
                  >
                    <Edit size={16} />
                  </button>
                  <button
                    className="btn-icon delete"
                    title={`Delete ${product.name}`}
                    onClick={() => handleDelete(product)}
                    disabled={deleteProductMutation.isPending}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {/* no search or category found  */}
          {filteredProducts.length === 0 && (
            <div style={{ gridColumn: '1 / -1', padding: '2rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
              No products found.
            </div>
          )}
        </div>
      )}

      {/*  add products */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={closeAdd}>
          <div className="modal-content-fixed" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New Product</h2>
            </div>
            <form onSubmit={handleAddSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', margin: 0 }}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Product Name *</label>
                  <input
                    type="text"
                    required
                    aria-label="Product Name"
                    value={newProduct.name || ''}
                    onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                    placeholder="e.g. Chocolate Truffle Cake"
                  />
                </div>

                <div className="form-group">
                  <label>Category (What It Is)</label>
                  <select
                    aria-label="Category"
                    value={newProduct.category || defaultCategory}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                  >
                    {activeCategories.map(catName => (
                      <option key={catName} value={catName}>{catName}</option>
                    ))}
                  </select>
                </div>

                <GroupFields product={newProduct} names={activeOccasions} onChange={setNewProduct} />

                <div className="form-group">
                  <label>Price (PKR) *</label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    aria-label="Price"
                    value={newProduct.price ?? ''}
                    onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                    placeholder="e.g. 1200"
                  />
                </div>
                <PriceUnitFields product={newProduct} onChange={setNewProduct} />

                <div className="form-group">
                  <label>Description (Optional)</label>
                  <textarea
                    value={newProduct.description || ''}
                    onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                    placeholder="Enter a brief product description..."
                    rows="3"
                  />
                </div>

                <FoodFields product={newProduct} onChange={setNewProduct} />

                <div className="form-group">
                  <label>Stock Status *</label>
                  <select
                    style={{ cursor: 'pointer' }}
                    aria-label="Stock Status"
                    value={isInStock(newProduct) ? 'in' : 'out'}
                    onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value === 'in' ? 99 : 0, isAvailable: e.target.value === 'in' })}
                  >
                    <option value="in">Stock In</option>
                    <option value="out">Stock Out</option>
                  </select>
                </div>

                <div className="form-group checkbox-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', margin: '10px 0' }}>
                  <input
                    type="checkbox"
                    id="new-featured"
                    checked={newProduct.featured || false}
                    onChange={(e) => setNewProduct({ ...newProduct, featured: e.target.checked })}
                    style={{ width: 'auto', cursor: 'pointer' }}
                  />
                  <label htmlFor="new-featured" style={{ marginBottom: 0, cursor: 'pointer', fontWeight: '500' }}>Featured Product (show in homepage carousel)</label>
                </div>

                <div className="form-group">
                  <label>Product Image</label>
                  <input
                    type="file"
                    aria-label="Product Image"
                    accept="image/*"
                    onChange={(e) => pickImage(e, setNewProductImageFile, setNewProductImagePreview)}
                    style={{ border: 'none', padding: '6px 0' }}
                  />
                  {newProductImagePreview && (
                    <div style={{ marginTop: '10px', textAlign: 'center', position: 'relative', display: 'inline-block' }}>
                      <img src={newProductImagePreview} alt="Preview" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                      <button
                        type="button"
                        style={{ display: 'block', margin: '8px auto 0 auto', background: '#cbd5e1', color: '#334155', border: 'none', borderRadius: '4px', padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}
                        onClick={() => {
                          setNewProductImageFile(null);
                          setNewProductImagePreview(null);
                        }}
                      >
                        Remove Selected
                      </button>
                    </div>
                  )}
                </div>

              </div>
              <div className="modal-footer form-actions" style={{ margin: 0, borderTop: 'none' }}>
                <button type="button" className="btn btn-secondary" onClick={closeAdd}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={addProductMutation.isPending}>
                  {addProductMutation.isPending ? 'Adding Product...' : 'Add Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Popup modal to edit product */}
      {isEditModalOpen && editingProduct && (
        <div className="modal-overlay" onClick={closeEdit}>
          <div className="modal-content-fixed" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Product</h2>
            </div>
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', margin: 0 }}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Product Name *</label>
                  <input
                    type="text"
                    required
                    aria-label="Product Name"
                    value={editingProduct.name || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    placeholder="e.g. Chocolate Truffle Cake"
                  />
                </div>

                <div className="form-group">
                  <label>Category (What It Is)</label>
                  <select
                    aria-label="Category"
                    value={editingProduct.category || defaultCategory}
                    onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}
                  >
                    {withCurrent(activeCategories, editingProduct.category).map(catName => (
                      <option key={catName} value={catName}>{catName}</option>
                    ))}
                  </select>
                </div>

                <GroupFields product={editingProduct} names={activeOccasions} onChange={setEditingProduct} />

                <div className="form-group">
                  <label>Price (PKR) *</label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    required
                    aria-label="Price"
                    value={editingProduct.price ?? ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: e.target.value })}
                    placeholder="e.g. 1200"
                  />
                </div>
                <PriceUnitFields product={editingProduct} onChange={setEditingProduct} />

                <div className="form-group">
                  <label>Description (Optional)</label>
                  <textarea
                    value={editingProduct.description || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                    placeholder="Enter a brief product description..."
                    rows="3"
                  />
                </div>

                <FoodFields product={editingProduct} onChange={setEditingProduct} />

                <div className="form-group">
                  <label>Stock Status *</label>
                  <select
                    style={{ cursor: 'pointer' }}
                    aria-label="Stock Status"
                    value={isInStock(editingProduct) ? 'in' : 'out'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: e.target.value === 'in' ? 99 : 0, isAvailable: e.target.value === 'in' })}
                  >
                    <option value="in">Stock In</option>
                    <option value="out">Stock Out</option>
                  </select>
                </div>

                <div className="form-group checkbox-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px', margin: '10px 0' }}>
                  <input
                    type="checkbox"
                    id="edit-featured"
                    checked={editingProduct.featured || false}
                    onChange={(e) => setEditingProduct({ ...editingProduct, featured: e.target.checked })}
                    style={{ width: 'auto', cursor: 'pointer' }}
                  />
                  <label htmlFor="edit-featured" style={{ marginBottom: 0, cursor: 'pointer', fontWeight: '500' }}>Featured Product (show in homepage carousel)</label>
                </div>

                <div className="form-group">
                  <label>Product Image</label>
                  {editingProduct.image && !shouldRemoveCurrentImage ? (
                    <div style={{ margin: '10px 0', textAlign: 'center' }}>
                      <img src={editingProduct.image} alt="Current product" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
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
                        onChange={(e) => pickImage(e, setEditProductImageFile, setEditProductImagePreview)}
                        style={{ border: 'none', padding: '6px 0' }}
                      />
                      {editProductImagePreview && (
                        <div style={{ marginTop: '10px', textAlign: 'center' }}>
                          <img src={editProductImagePreview} alt="Preview" style={{ maxWidth: '100%', maxHeight: '150px', borderRadius: '8px', border: '1px solid #e2e8f0' }} />
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ display: 'block', margin: '8px auto 0 auto', padding: '4px 10px', fontSize: '0.8rem', cursor: 'pointer' }}
                            onClick={() => {
                              setEditProductImageFile(null);
                              setEditProductImagePreview(null);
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

              </div>
              <div className="modal-footer form-actions" style={{ margin: 0, borderTop: 'none' }}>
                <button type="button" className="btn btn-secondary" onClick={closeEdit}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={editProductMutation.isPending}>
                  {editProductMutation.isPending ? 'Saving Product...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

// Export Products page component
export default Products;
