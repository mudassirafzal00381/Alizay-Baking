import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, doc, setDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { auth, db } from '../firebase/config';
import CakePlanSettings from '../components/CakePlanSettings';
import DeliverySettings from '../components/DeliverySettings';
import OfferSettings from '../components/OfferSettings';
import { prepareOffers } from '../utils/offers';
import { prepareCakePlan } from '../utils/cakePlanSettings';
import { prepareDelivery } from '../utils/deliverySettings';
import MobileAppSettings from '../components/MobileAppSettings';
import SecuritySettings from '../components/SecuritySettings';
import { FACTS } from '../../customer-app/src/utils/shopFacts.js';
import { readMapLink } from '../../customer-app/src/utils/delivery.js';
import { parsePrice } from '../utils/format';
import { Save, Loader2, Plus, Trash2, LogOut } from 'lucide-react';

const fetchSettings = async () => {
  const querySnapshot = await getDocs(collection(db, 'settings'));
  const globalSettings = querySnapshot.docs.find(doc => doc.id === 'global');
  return globalSettings ? globalSettings.data() : { storeName: 'Alizay Baking', currency: 'PKR' };
};

const DEFAULT_SETTINGS = {
  storeName: '',
  email: '',
  phone: '',
  whatsapp: '',
  instagram: '',
  facebook: '',
  tiktok: '',
  address: '',
  mapsLink: '',
  foodLicence: '',
  deliveryAreas: '',
  playStoreLink: '',
  appStoreLink: '',
  paymentAccounts: '',
  advancePercent: 50,
  advanceFrom: '',
  advanceForCustom: true,
  currency: 'PKR',
  openTime: '09:00',
  closeTime: '21:00',
  replyFrom: FACTS.replyFrom,
  replyTo: FACTS.replyTo,
  customPricingTiers: []
};

const listOf = (value) => (Array.isArray(value) ? value : []);
const getInitialSettings = (saved) => ({
  ...DEFAULT_SETTINGS,
  ...saved,
  deliveryZones: listOf(saved?.deliveryZones),
  deliverySlots: listOf(saved?.deliverySlots),
  closedDates: listOf(saved?.closedDates),
  offers: listOf(saved?.offers),
  // Fallback to legacy fields if pricing tiers aren't set up yet
  customPricingTiers: Array.isArray(saved?.customPricingTiers) ? saved.customPricingTiers : [
    { id: 'sponge', name: 'Standard Sponge/Cream', price: Number(saved?.customSpongePrice) || 1200 },
    { id: 'premium', name: 'Premium Flavours (Lotus, Velvet)', price: Number(saved?.customPremiumPrice) || 1500 },
    { id: 'fondant', name: 'Fondant Art Customization', price: Number(saved?.customFondantPrice) || 2000 },
    { id: 'sculpted', name: '3D / Sculpted Cakes', price: Number(saved?.customSculptedPrice) || 2500 }
  ]
});

// Only write here what is true: the website shows it as it is
const WEBSITE_FIELDS = [
  { key: 'address', label: 'Bakery Address', example: 'House, street, area, city', rows: 2 },
  { key: 'mapsLink', label: 'Google Maps Link of the Bakery', example: 'https://maps.app.goo.gl/... (empty: a search for the address)' },
  { key: 'googleLink', label: 'Google Page of the Bakery (Reviews)', example: 'https:// (your Google Business Profile, empty: not shown)' },
  { key: 'foodLicence', label: 'Food Licence Number', example: 'From your food authority licence' },
  { key: 'deliveryAreas', label: 'Delivery Areas Without Charges (one per line)', example: 'One area per line', rows: 4 },
  { key: 'playStoreLink', label: 'Google Play Link', example: 'https:// (when the app is published)' },
  { key: 'appStoreLink', label: 'App Store Link', example: 'https:// (when the app is published)' },
];

const isWebLink = (value) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

// Check the form and prepare the values to save
const prepareSettings = (form) => {
  const text = (key) => String(form[key] || '').trim();
  if (!text('storeName')) return { problem: 'Please enter a store name.' };
  if (text('email') && !/^\S+@\S+\.\S+$/.test(text('email'))) return { problem: 'Please enter a valid contact email.' };
  for (const [key, label] of [['phone', 'phone'], ['whatsapp', 'WhatsApp']]) {
    if (text(key) && !/^\+?\d{10,15}$/.test(text(key).replace(/[\s()-]/g, ''))) return { problem: `Please enter a valid ${label} number.` };
  }
  for (const [key, label] of [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['googleLink', 'Google'], ['playStoreLink', 'Google Play'], ['appStoreLink', 'App Store']]) {
    if (text(key) && !isWebLink(text(key))) return { problem: `The ${label} link must start with https://` };
  }
  if (text('mapsLink') && readMapLink(text('mapsLink')) !== text('mapsLink')) return { problem: 'The Google Maps link must start with https://maps.app.goo.gl/ or https://www.google.com/maps' };
  const percent = text('advancePercent') === '' ? 0 : Number(text('advancePercent'));
  const from = text('advanceFrom') === '' ? 0 : Number(text('advanceFrom'));
  if (!Number.isInteger(percent) || percent < 0 || percent > 100) return { problem: 'The advance must be a whole number from 0 to 100 percent.' };
  if (!Number.isInteger(from) || from < 0) return { problem: 'Please enter the order amount for an advance in whole rupees.' };
  const wantsAdvance = from > 0 || form.advanceForCustom === true;
  if (wantsAdvance && percent === 0) return { problem: 'Please enter how many percent the advance is.' };
  const { problem, data: delivery } = prepareDelivery(form);
  if (problem) return { problem };
  const { problem: offerProblem, data: offers } = prepareOffers(form.offers);
  if (offerProblem) return { problem: offerProblem };
  const { problem: planProblem, data: cakePlan } = prepareCakePlan(form);
  if (planProblem) return { problem: planProblem };
  const tiers = [];
  for (const tier of form.customPricingTiers) {
    const name = String(tier.name || '').trim();
    const price = parsePrice(tier.price);
    if (!name) return { problem: 'Every pricing option needs a name.' };
    if (price === null) return { problem: `Please enter a price above 0 for "${name}".` };
    tiers.push({ ...tier, name, price });
  }
  const cleaned = Object.fromEntries(['storeName', 'email', 'phone', 'whatsapp', 'instagram', 'facebook', 'tiktok', 'address', 'mapsLink', 'googleLink', 'foodLicence', 'deliveryAreas', 'playStoreLink', 'appStoreLink', 'paymentAccounts'].map(key => [key, text(key)]));
  return { data: { ...form, ...cleaned, ...delivery, ...offers, ...cakePlan, advancePercent: percent, advanceFrom: from, advanceForCustom: form.advanceForCustom === true, customPricingTiers: tiers } };
};

const Settings = () => {
  const queryClient = useQueryClient();
  const { data: settingsData, isLoading, isError } = useQuery({
    queryKey: ['settings'],
    queryFn: fetchSettings
  });

  // What the admin has changed; until then the saved settings are shown
  const [edited, setEdited] = useState(null);
  const settings = edited || getInitialSettings(settingsData);
  const setSettings = (change) => setEdited(prev => (
    typeof change === 'function' ? change(prev || getInitialSettings(settingsData)) : change
  ));

  const [isSaving, setIsSaving] = useState(false);

  const handleUpdateTier = (id, field, value) => {
    setSettings(prev => {
      const updatedTiers = prev.customPricingTiers.map(tier => {
        if (tier.id === id) {
          return { ...tier, [field]: value };
        }
        return tier;
      });
      return { ...prev, customPricingTiers: updatedTiers };
    });
  };

  const handleAddTier = () => {
    const newId = `tier_${Date.now()}`;
    setSettings(prev => ({
      ...prev,
      customPricingTiers: [
        ...prev.customPricingTiers,
        { id: newId, name: 'New Cake Pricing Option', price: 1000 }
      ]
    }));
  };

  const handleDeleteTier = (id) => {
    setSettings(prev => ({
      ...prev,
      customPricingTiers: prev.customPricingTiers.filter(tier => tier.id !== id)
    }));
  };

  const handleSave = async () => {
    if (isSaving) return;
    const { problem, data } = prepareSettings(settings);
    if (problem) {
      alert(problem);
      return;
    }
    setIsSaving(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), data, { merge: true });
      queryClient.setQueryData(['settings'], data);
      queryClient.invalidateQueries({ queryKey: ['order_shop'] });
      setEdited(null);
      alert('Settings saved successfully!');
    } catch (err) {
      console.error(err);
      alert('Failed to save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem' }}>Store Settings</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>Manage global application settings and configuration.</p>
      </div>
      
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
        </div>
      ) : isError ? (
        // no form: saving empty fields would erase the real settings
        <div className="glass" style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
          Failed to load settings from database.
        </div>
      ) : (
        <div className="glass" style={{ padding: '2rem', maxWidth: '800px' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>General Information</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Store Name</label>
                <input 
                  type="text" 
                  aria-label="Store Name"
                  value={settings.storeName || ''} 
                  onChange={(e) => setSettings({...settings, storeName: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Contact Email</label>
                <input 
                  type="email" 
                  aria-label="Contact Email"
                  value={settings.email || ''} 
                  onChange={(e) => setSettings({...settings, email: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Phone Number</label>
                <input 
                  type="text" 
                  aria-label="Phone Number"
                  value={settings.phone || ''} 
                  onChange={(e) => setSettings({...settings, phone: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Currency</label>
                <select 
                  className="glass" 
                  aria-label="Currency"
                  value={settings.currency || 'PKR'}
                  onChange={(e) => setSettings({...settings, currency: e.target.value})}
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }}
                >
                  <option value="PKR">PKR (Rs)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
            </div>
          </div>
          
          <div style={{ marginBottom: '2rem', marginTop: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0 }}>Social Media Links</h3>
              <button className="btn btn-primary" onClick={handleSave} disabled={isSaving} style={{ padding: '0.4rem 1rem', fontSize: '0.9rem', display: 'flex', alignItems: 'center' }}>
                {isSaving ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} style={{ marginRight: '6px' }} /> Save Links</>}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>WhatsApp Number</label>
                <input 
                  type="text" 
                  aria-label="WhatsApp Number"
                  value={settings.whatsapp || ''} 
                  onChange={(e) => setSettings({...settings, whatsapp: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                  placeholder="e.g. +923000000000"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Instagram Link</label>
                <input 
                  type="text" 
                  aria-label="Instagram Link"
                  value={settings.instagram || ''} 
                  onChange={(e) => setSettings({...settings, instagram: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                  placeholder="https://instagram.com/alizaybaking"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Facebook Link</label>
                <input 
                  type="text" 
                  aria-label="Facebook Link"
                  value={settings.facebook || ''} 
                  onChange={(e) => setSettings({...settings, facebook: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                  placeholder="https://facebook.com/alizaybaking"
                />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>TikTok Link</label>
                <input 
                  type="text" 
                  aria-label="TikTok Link"
                  value={settings.tiktok || ''} 
                  onChange={(e) => setSettings({...settings, tiktok: e.target.value})}
                  className="glass" 
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                  placeholder="https://www.tiktok.com/@alizay_baking"
                />
              </div>
            </div>
          </div>
          
          <div style={{ marginBottom: '2rem', marginTop: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
            <h3 style={{ marginBottom: '0.5rem' }}>Website</h3>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Shown to customers on the website. Empty fields are left out.</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
              {WEBSITE_FIELDS.filter(({ key }) => key !== 'deliveryAreas' || settings.deliveryZones.length === 0).map(({ key, label, example, rows }) => {
                const Field = rows ? 'textarea' : 'input';
                return (
                  <div key={key}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>{label}</label>
                    <Field
                      aria-label={label}
                      rows={rows}
                      value={settings[key] || ''}
                      onChange={(e) => setSettings({...settings, [key]: e.target.value})}
                      className="glass"
                      style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none', font: 'inherit' }}
                      placeholder={example}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ marginBottom: '2rem', marginTop: '2rem' }}>
            <h3 style={{ marginBottom: '1rem' }}>Business Hours</h3>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              <span style={{ width: '120px' }}>Monday - Sunday</span>
              <input 
                type="time" 
                aria-label="Opening time"
                value={settings.openTime || '09:00'} 
                onChange={(e) => setSettings({...settings, openTime: e.target.value})}
                className="glass" 
                style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--glass-border)' }} 
              />
              <span>to</span>
              <input 
                type="time" 
                aria-label="Closing time"
                value={settings.closeTime || '21:00'} 
                onChange={(e) => setSettings({...settings, closeTime: e.target.value})}
                className="glass" 
                style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--glass-border)' }} 
              />
            </div>
          </div>

          <div style={{ marginBottom: '2rem' }}>
            <h3 style={{ marginBottom: '0.5rem' }}>When You Answer Customers</h3>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Shown on the Contact page.</p>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
              {[['replyFrom', 'Answers from'], ['replyTo', 'Answers until']].map(([key, label]) => (
                <input key={key} type="time" aria-label={label} value={settings[key] || FACTS[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} className="glass" style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--glass-border)' }} />
              ))}
            </div>
          </div>

          <DeliverySettings settings={settings} setSettings={setSettings} />
          <OfferSettings settings={settings} setSettings={setSettings} />

          <div style={{ marginBottom: '2rem', marginTop: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h3 style={{ margin: 0, color: 'var(--color-primary)' }}>Custom Cake Pricing (per pound)</h3>
              <button 
                type="button"
                className="btn btn-secondary" 
                onClick={handleAddTier}
                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem', fontSize: '0.9rem' }}
              >
                <Plus size={16} /> Add Pricing Option
              </button>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {settings.customPricingTiers && settings.customPricingTiers.map((tier) => (
                <div 
                  key={tier.id} 
                  style={{ 
                    display: 'grid', 
                    gridTemplateColumns: '1fr 180px 50px', 
                    gap: '1rem', 
                    alignItems: 'end',
                    padding: '1rem',
                    borderRadius: '8px',
                    border: '1px solid var(--glass-border)',
                    background: 'rgba(255, 255, 255, 0.02)'
                  }}
                >
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Option Name</label>
                    <input 
                      type="text" 
                      aria-label="Option Name"
                      value={tier.name} 
                      onChange={(e) => handleUpdateTier(tier.id, 'name', e.target.value)}
                      className="glass" 
                      style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                      placeholder="e.g. Standard Sponge/Cream"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>Price (PKR/lb)</label>
                    <input 
                      type="number" 
                      min="1"
                      aria-label="Option Price"
                      value={tier.price} 
                      onChange={(e) => handleUpdateTier(tier.id, 'price', e.target.value)}
                      className="glass" 
                      style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} 
                      placeholder="Price"
                    />
                  </div>
                  <button 
                    type="button"
                    onClick={() => handleDeleteTier(tier.id)}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      height: '42px', 
                      width: '42px', 
                      borderRadius: '8px', 
                      border: '1px solid #FF3B30', 
                      background: 'rgba(255, 59, 48, 0.1)', 
                      color: '#FF3B30',
                      cursor: 'pointer',
                      transition: '0.2s',
                      outline: 'none'
                    }}
                    title="Delete Option"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
              {(!settings.customPricingTiers || settings.customPricingTiers.length === 0) && (
                <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', padding: '1.5rem' }}>No custom cake pricing options configured. Click "Add Pricing Option" to create one.</p>
              )}
            </div>
          </div>

          <CakePlanSettings settings={settings} setSettings={setSettings} />

          <div style={{ marginBottom: '2rem', borderTop: '1px solid var(--glass-border)', paddingTop: '2rem' }}>
            <h3 style={{ marginBottom: '0.5rem' }}>Advance Payment</h3>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Protects you from fake orders. Customers see the advance before they order, before the bakery starts.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
              {[['advancePercent', 'Advance in Percent', 'e.g. 50'], ['advanceFrom', 'For Orders From (PKR)', 'Empty: not by amount']].map(([key, label, example]) => (
                <label key={key} style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>{label}
                  <input type="number" min="0" value={settings[key] || ''} placeholder={example} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} className="glass" style={{ width: '100%', marginTop: '0.5rem', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none' }} />
                </label>
              ))}
            </div>
            <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginBottom: '1rem' }}>
              <input type="checkbox" checked={settings.advanceForCustom === true} onChange={(e) => setSettings({ ...settings, advanceForCustom: e.target.checked })} />
              For every custom cake too
            </label>
            <label style={{ display: 'block', fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>Payment Accounts for Your Messages (one per line)
              <textarea rows={3} maxLength={600} value={settings.paymentAccounts || ''} placeholder={'Bank, account title, IBAN\nJazzCash or Easypaisa, account title, number'} onChange={(e) => setSettings({ ...settings, paymentAccounts: e.target.value })} className="glass" style={{ width: '100%', marginTop: '0.5rem', padding: '0.75rem', border: '1px solid var(--glass-border)', borderRadius: '8px', outline: 'none', font: 'inherit' }} />
            </label>
            <p style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>The website and the app do not show them. They are in the ready message &quot;Message to customer&quot; and in the chat, as long as the advance is open.</p>
            {!String(settings.paymentAccounts || '').trim() && <p style={{ marginTop: '0.4rem', fontSize: '0.85rem', color: '#b45309' }}>No account is entered yet: write it into the message yourself.</p>}
          </div>

          <button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={handleSave} disabled={isSaving}>
            {isSaving ? <Loader2 className="animate-spin" size={18} /> : <><Save size={18} /> Save Settings</>}
          </button>

          <SecuritySettings />
          <MobileAppSettings shop={getInitialSettings(settingsData)} />

          <div style={{ marginTop: '3rem', paddingTop: '2rem', borderTop: '1px solid var(--glass-border)' }}>
            <h3 style={{ marginBottom: '1rem', color: '#db7093' }}>Account Actions</h3>
            <button 
              onClick={async () => {
                try {
                  await signOut(auth);
                } catch (err) {
                  console.error('Logout error', err);
                }
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.8rem 1.5rem',
                backgroundColor: '#ffe4e6',
                color: '#be123c',
                border: '1px solid #fecdd3',
                borderRadius: '12px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 4px 12px rgba(225, 29, 72, 0.1)',
                fontFamily: 'Outfit, sans-serif'
              }}
              onMouseOver={(e) => {
                e.currentTarget.style.backgroundColor = '#fecdd3';
                e.currentTarget.style.transform = 'translateY(-2px)';
              }}
              onMouseOut={(e) => {
                e.currentTarget.style.backgroundColor = '#ffe4e6';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              <LogOut size={18} />
              Sign Out of Admin Dashboard
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
