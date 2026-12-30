import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { collection, getDocs, doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { builderConfigId } from '../services/catalog';
import { Plus, Trash2, Save, Loader2 } from 'lucide-react';

const fetchCategories = async () => {
  const snapshot = await getDocs(collection(db, 'categories'));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

const defaultFieldsFallback = {
  cake: [
    { name: 'Flavour', type: 'select', options: 'Chocolate, Vanilla, Red Velvet, Marble, Strawberry' },
    { name: 'Sponge Type', type: 'select', options: 'Standard, Premium' },
    { name: 'Cream/Frosting', type: 'select', options: 'Buttercream, Fondant, Whipped Cream, Ganache' },
    { name: 'Filling', type: 'text', options: '' },
    { name: 'Theme', type: 'text', options: '' },
    { name: 'Colours', type: 'text', options: '' },
    { name: 'Toppings', type: 'text', options: '' },
    { name: 'Message on Cake', type: 'text', options: '' },
    { name: 'Number of Layers', type: 'select', options: '1 Layer, 2 Layers, 3 Layers, 4+ Layers' },
    { name: 'Shape', type: 'select', options: 'Round, Square, Heart, Custom' },
    { name: 'Pound/Weight', type: 'select', options: '1 lb, 2 lb, 3 lb, 4 lb, 5 lb, Custom' },
    { name: 'Number of Servings', type: 'select', options: '6-8 People, 10-15 People, 20-30 People, 40+ People' }
  ],
  cupcake: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Sponge Flavour', type: 'select', options: 'Vanilla, Chocolate, Red Velvet, Strawberry, Oreo' },
    { name: 'Cream Flavour', type: 'select', options: 'Vanilla, Chocolate, Strawberry, Cream Cheese' },
    { name: 'Cream Colour', type: 'text', options: '' },
    { name: 'Filling', type: 'text', options: '' },
    { name: 'Chocolate Drizzle', type: 'select', options: 'Yes, No' },
    { name: 'Chocolate Chunks', type: 'select', options: 'Yes, No' },
    { name: 'Sprinkles', type: 'select', options: 'Yes, No' }
  ],
  cookie: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Cookie Flavour', type: 'select', options: 'Chocolate Chip, Double Chocolate, Sugar, Oatmeal, Peanut Butter' },
    { name: 'Cookie Type', type: 'select', options: 'Soft/Chewy, Crispy, Filled' },
    { name: 'Toppings', type: 'text', options: '' },
    { name: 'Chocolate Chips', type: 'select', options: 'Yes, No' },
    { name: 'Nuts', type: 'text', options: '' },
    { name: 'Filling', type: 'text', options: '' }
  ],
  donut: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Donut Flavour', type: 'select', options: 'Classic Yeast, Cake Donut' },
    { name: 'Glaze Flavour', type: 'select', options: 'Vanilla, Chocolate, Strawberry, Caramel, Maple' },
    { name: 'Chocolate Coating', type: 'select', options: 'None, White Chocolate, Dark Chocolate, Milk Chocolate' },
    { name: 'Sprinkles', type: 'select', options: 'Yes, No' },
    { name: 'Nuts', type: 'text', options: '' },
    { name: 'Other Toppings', type: 'text', options: 'Oreo Crumbs, KitKat Pieces, Kinder Topping, Ferrero Topping' }
  ],
  brownie: [
    { name: 'Quantity', type: 'select', options: '6 pcs, 12 pcs, 18 pcs, 24 pcs, Custom' },
    { name: 'Brownie Flavour', type: 'select', options: 'Fudge, Cakey, Blondie' },
    { name: 'Chocolate Type', type: 'select', options: 'Milk, Dark, White' },
    { name: 'Nuts', type: 'text', options: 'Walnut, Almond, None' },
    { name: 'Toppings', type: 'text', options: 'Oreo, Caramel Drizzle, Chocolate Chips, Ganache' }
  ]
};

// Same choice as the customer app makes when nothing has been saved
const getDefaultFields = (categoryName) => {
  const name = String(categoryName || '').toLowerCase();
  let key = 'cake';
  if (/cup\s*cake/.test(name)) key = 'cupcake';
  else if (name.includes('cookie')) key = 'cookie';
  else if (name.includes('donut') || name.includes('doughnut')) key = 'donut';
  else if (name.includes('brownie')) key = 'brownie';
  return defaultFieldsFallback[key];
};

// Older documents can hold options as a list, or miss values
const toFields = (fields) => (Array.isArray(fields) ? fields : []).map(field => ({
  ...field,
  name: field?.name || '',
  type: field?.type === 'select' ? 'select' : 'text',
  options: Array.isArray(field?.options) ? field.options.join(', ') : (field?.options || '')
}));

// Check the questions before saving; an unfinished one would show up empty in the app
const prepareFields = (fields) => {
  const seen = new Set();
  const result = [];
  for (const field of fields) {
    const name = field.name.trim();
    if (!name) return { problem: 'Every field needs a name.' };
    if (seen.has(name.toLowerCase())) return { problem: `The field "${name}" is there twice.` };
    seen.add(name.toLowerCase());
    const options = field.options.split(',').map(option => option.trim()).filter(Boolean).join(', ');
    if (field.type === 'select' && !options) return { problem: `Please add at least one option to "${name}".` };
    result.push({ ...field, name, options });
  }
  return { fields: result };
};

const BuilderOptions = () => {
  const { data: categories, isLoading: isLoadingCats, isError: isCatsError } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories
  });

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [fields, setFields] = useState([]);
  const [loadedId, setLoadedId] = useState(null); // category that `fields` belongs to
  const [loadError, setLoadError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const isLoadingConfig = Boolean(selectedCategory) && loadedId !== selectedCategory.id;

  const selectCategory = (category) => {
    if (category.id === selectedCategory?.id) return;
    setLoadedId(null);
    setLoadError(false);
    setSelectedCategory(category);
  };

  useEffect(() => {
    if (!selectedCategory) return undefined;
    let active = true; // a slow answer for the previous category is ignored
    getDoc(doc(db, 'builderConfig', builderConfigId(selectedCategory.name)))
      .then((snapshot) => {
        if (!active) return;
        setFields(toFields(snapshot.exists() ? snapshot.data().fields : getDefaultFields(selectedCategory.name)));
        setLoadedId(selectedCategory.id);
      })
      .catch((error) => {
        console.error("Error loading config:", error);
        if (active) setLoadError(true);
      });
    return () => { active = false; };
  }, [selectedCategory]);

  const handleSave = async () => {
    if (!selectedCategory || isLoadingConfig || isSaving) return;
    const { problem, fields: checked } = prepareFields(fields);
    if (problem) {
      alert(problem);
      return;
    }
    setIsSaving(true);
    try {
      const docRef = doc(db, 'builderConfig', builderConfigId(selectedCategory.name));
      await setDoc(docRef, {
        categoryId: selectedCategory.id,
        categoryName: selectedCategory.name,
        fields: checked
      });
      alert('Configuration saved successfully!');
    } catch (error) {
      console.error("Error saving config:", error);
      alert('Failed to save configuration.');
    }
    setIsSaving(false);
  };

  const addField = () => {
    setFields([...fields, { name: '', type: 'text', options: '' }]);
  };

  const removeField = (index) => {
    const newFields = [...fields];
    newFields.splice(index, 1);
    setFields(newFields);
  };

  const updateField = (index, key, value) => {
    setFields(fields.map((field, i) => (i === index ? { ...field, [key]: value } : field)));
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem' }}>Custom Builder Options</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>Configure dynamic form fields for each category in the Custom Cake Builder.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '250px 1fr', gap: '2rem', alignItems: 'start' }}>
        {/* Categories List */}
        <div className="glass" style={{ padding: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '1rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '0.5rem' }}>Select Category</h2>
          {isLoadingCats ? (
            <div style={{ padding: '2rem', textAlign: 'center' }}><Loader2 className="animate-spin" /></div>
          ) : isCatsError ? (
            <div style={{ color: '#ef4444' }}>Failed to load categories.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {categories?.map(cat => (
                <button
                  key={cat.id}
                  style={{
                    padding: '0.75rem',
                    textAlign: 'left',
                    borderRadius: '8px',
                    backgroundColor: selectedCategory?.id === cat.id ? 'var(--color-primary)' : 'transparent',
                    color: selectedCategory?.id === cat.id ? 'white' : 'var(--color-text)',
                    border: '1px solid',
                    borderColor: selectedCategory?.id === cat.id ? 'var(--color-primary)' : 'var(--color-border)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onClick={() => selectCategory(cat)}
                >
                  {cat.emoji} {cat.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Configuration Editor */}
        <div className="glass" style={{ padding: '1.5rem', minHeight: '400px' }}>
          {!selectedCategory ? (
            <div style={{ textAlign: 'center', color: 'var(--color-text-muted)', marginTop: '4rem' }}>
              Select a category from the left to configure its customization fields.
            </div>
          ) : loadError ? (
            <div style={{ textAlign: 'center', padding: '4rem', color: '#ef4444' }}>Failed to load this configuration. Please try again.</div>
          ) : isLoadingConfig ? (
            <div style={{ textAlign: 'center', padding: '4rem' }}><Loader2 className="animate-spin" size={32} /></div>
          ) : (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h2 style={{ fontSize: '1.25rem' }}>Configuring: {selectedCategory.name}</h2>
                <button className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                  {isSaving ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>

              {fields.length === 0 ? (
                <div style={{ padding: '2rem', textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.02)', borderRadius: '8px', border: '1px dashed var(--color-border)' }}>
                  No fields configured for this category yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {fields.map((field, idx) => (
                    <div key={idx} style={{ padding: '1rem', border: '1px solid var(--color-border)', borderRadius: '8px', backgroundColor: '#fdfdfd' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 40px', gap: '1rem', alignItems: 'start' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: 'var(--color-text-muted)' }}>Field Name</label>
                          <input
                            type="text"
                            aria-label="Field Name"
                            value={field.name}
                            onChange={(e) => updateField(idx, 'name', e.target.value)}
                            placeholder="e.g. Flavour"
                            style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: 'var(--color-text-muted)' }}>Type</label>
                          <select
                            aria-label="Field Type"
                            value={field.type}
                            onChange={(e) => updateField(idx, 'type', e.target.value)}
                            style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
                          >
                            <option value="text">Text Input</option>
                            <option value="select">Dropdown / Pills</option>
                          </select>
                        </div>
                        <div style={{ paddingTop: '1.5rem', textAlign: 'right' }}>
                          <button aria-label={`Remove field ${field.name}`} onClick={() => removeField(idx)} style={{ color: '#ef4444', background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.25rem' }}>
                            <Trash2 size={20} />
                          </button>
                        </div>
                      </div>
                      {field.type === 'select' && (
                        <div style={{ marginTop: '0.75rem' }}>
                          <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', color: 'var(--color-text-muted)' }}>Options (comma-separated)</label>
                          <input
                            type="text"
                            aria-label="Field Options"
                            value={field.options}
                            onChange={(e) => updateField(idx, 'options', e.target.value)}
                            placeholder="e.g. Chocolate, Vanilla, Strawberry"
                            style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--color-border)' }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={addField}
                style={{ marginTop: '1.5rem', padding: '0.75rem', width: '100%', border: '1px dashed var(--color-primary)', borderRadius: '8px', color: 'var(--color-primary)', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontWeight: '500' }}
              >
                <Plus size={18} /> Add Field
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BuilderOptions;
