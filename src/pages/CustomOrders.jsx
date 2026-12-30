// Import React, Firebase, and icons
import { useState, useEffect } from 'react';
import { collection, doc, updateDoc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase/config';
import ConvertOrderForm from '../components/ConvertOrderForm';
import SourceBadge, { NewBadge } from '../components/SourceBadge';
import { useAccess } from '../context/access';
import { markOpened } from '../services/orders';
import { getRequestDisplayData } from '../utils/customOrder';
import { getRequestChoices } from '../../customer-app/src/utils/customRequest.js';
import { toDate } from '../utils/format';
import { customerPhoto, openImage } from '../utils/image';
import { getSourceKey, SOURCES } from '../utils/orderSource';
import { isNewOrder, orderCode, hasAccount } from '../utils/orderStatus';
import GuestQuote from '../components/GuestQuote';
import { useNavigate } from 'react-router-dom';
import { Eye, Loader2, MessageSquare, ArrowRight, X, Calendar, Search, Clock } from 'lucide-react';

// Map custom order status badges
const CUSTOM_STATUS_MAP = {
  pending_review: { label: 'Pending Review 📝', color: '#6b7280', bg: 'rgba(107, 114, 128, 0.15)' },
  under_discussion: { label: 'Under Discussion 💬', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' },
  quote_sent: { label: 'Quote Sent 💰', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.15)' },
  confirmed: { label: 'Order Confirmed 🎉', color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)' },
  cancelled: { label: 'Cancelled ❌', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.15)' }
};

// The date can be a timestamp or text; text that is not a date is shown as written
const formatRequestDate = (req) => {
  const value = req.deliveryDate || req.deliveryDateTime || req.orderDate;
  if (!value) return 'Not set';
  const date = toDate(value);
  return date ? date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : String(value);
};

// Main CustomOrders page component
const CustomOrders = () => {
  // Navigation, orders, and search states
  const navigate = useNavigate();
  const { person } = useAccess();
  const [sourceFilter, setSourceFilter] = useState('all');
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReq, setSelectedReq] = useState(null);
  const [showConvertForm, setShowConvertForm] = useState(false);
  const [isConverting, setIsConverting] = useState(false);

  // fetch -real-without refresh
  useEffect(() => {
    const q = query(collection(db, 'customOrders'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setOrders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (error) => {
      console.error("Error listening to custom orders:", error);
      setLoadError(true);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // ..Open custom request details modal
  const handleOpenDetails = (req) => {
    setSelectedReq(req);
    setShowConvertForm(false);
    if (isNewOrder(req)) markOpened('customOrders', req, person);
  };



  // Update custom request status in Firestore
  const handleStatusChange = async (req, newStatus) => {
    if (newStatus === 'confirmed' && !req.convertedOrderId) {
      // confirming means creating the order, which needs a price and a date
      setSelectedReq(req);
      setShowConvertForm(true);
      return;
    }
    try {
      await updateDoc(doc(db, 'customOrders', req.id), { status: newStatus });
      alert(`Status updated to ${newStatus.replace(/_/g, ' ').toUpperCase()}`);
    } catch (e) {
      console.error(e);
      alert("Failed to update status.");
    }
  };

  // Open customer chat conversation page
  const handleChatRedirect = (userId) => {
    navigate(`/messages?chatId=chat_${userId}`);
  };

  // Filter requests by search text
  const filteredOrders = orders.filter(order => {
    if (sourceFilter !== 'all' && getSourceKey(order) !== sourceFilter) return false;
    if (!searchTerm) return true;
    const term = searchTerm.trim().toLowerCase().replace(/^#/, '');
    return (
      (order.id && order.id.toLowerCase().includes(term)) ||
      String(order.orderNumber || '').toLowerCase().includes(term) ||
      (order.userName && order.userName.toLowerCase().includes(term)) ||
      (order.userPhone && String(order.userPhone).toLowerCase().includes(term))
    );
  });

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '3rem' }}>
      {/* Page title and instruction banner */}
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>Custom Cake Orders</h1>
          <p style={{ color: 'var(--color-text-muted)', marginTop: '4px' }}>Review, chat, and convert custom cake requests into final bakery orders.</p>
          <div style={{ background: 'rgba(59, 130, 246, 0.1)', borderLeft: '4px solid #3b82f6', padding: '10px 15px', borderRadius: '6px', marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: '#1e3a8a', fontSize: '0.9rem', fontWeight: '500' }}>
            💬 Chat with the customer to finalize the total cost, delivery date, and other important details before confirming the order.
          </div>
        </div>
      </div>

      {/* Custom orders search input bar */}
      <div className="glass-panel" style={{ padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem', display: 'flex', gap: '1rem', background: 'rgba(255, 255, 255, 0.4)' }}>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', background: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)' }}>
          <Search size={18} style={{ color: 'var(--color-text-muted)', marginRight: '0.5rem' }} />
          <input
            type="text"
            placeholder="Search by Request ID, Customer Name, or Phone number..."
            style={{ border: 'none', outline: 'none', width: '100%', fontFamily: 'Outfit' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm.length > 0 && (
            <button
              onClick={() => setSearchTerm('')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0 0 0 8px' }}
              title="Clear search"
            >
              <X size={16} color="var(--color-text-muted)" />
            </button>
          )}
        </div>
        <select
          style={{ border: '1px solid var(--glass-border)', borderRadius: 'var(--radius-sm)', padding: '0.5rem 1rem', fontFamily: 'Outfit', background: 'white', cursor: 'pointer' }}
          aria-label="Filter by source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="all">All Sources</option>
          {['website', 'android', 'ios', 'unverified', 'old'].map(key => <option key={key} value={key}>{SOURCES[key].emoji} {SOURCES[key].label}</option>)}
        </select>
      </div>

      {/* Show loading spinner or table */}
      <div className="glass" style={{ padding: '1rem', overflowX: 'auto', borderRadius: '12px' }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
          </div>
        ) : loadError ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
            Failed to load custom orders from database.
          </div>
        ) : (
          /* Custom cake requests data table */
          <table className="custom-table" style={{ minWidth: '1000px', width: '100%' }}>
            {/* Table column headers */}
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Customer Info</th>
                <th>Cake Specs</th>
                <th>Special Instructions</th>
                <th>Delivery Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            {/* Table rows for each request */}
            <tbody>
              {filteredOrders.map((req, i) => {
                // Format request dates and specs
                const statusInfo = CUSTOM_STATUS_MAP[req.status] || { label: req.status || 'Pending Review', color: '#555', bg: '#eee' };
                const reqDate = req.createdAt ? (req.createdAt.toDate ? req.createdAt.toDate().toLocaleDateString() : new Date(req.createdAt).toLocaleDateString()) : 'N/A';
                const formattedDeliveryDate = formatRequestDate(req);
                const displayData = getRequestDisplayData(req);
                return (
                  <tr key={req.id || i}>
                    {/* Request ID and created date */}
                    <td
                      style={{ fontWeight: '600', color: 'var(--color-primary)', cursor: 'pointer' }}
                      onClick={() => handleOpenDetails(req)}
                    >
                      {orderCode(req)} {isNewOrder(req) && <NewBadge />}
                      <div style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--color-text-muted)', marginTop: '2px' }}>{reqDate}</div>
                      <div style={{ marginTop: '6px' }}><SourceBadge order={req} /></div>
                    </td>
                    {/* Customer name and phone number */}
                    <td>
                      <div style={{ fontWeight: '600' }}>{req.userName || 'Guest'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{req.userPhone || 'N/A'}</div>
                    </td>
                    {/* Cake flavor, weight, and style */}
                    <td>
                      <div style={{ fontWeight: '500' }}>{displayData.flavor} • {displayData.weight}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{displayData.layers} • {displayData.shape} • {displayData.decoration}</div>
                    </td>
                    {/* Customer special instruction notes */}
                    <td style={{ maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={req.specialInstructions || 'None'}>
                      {req.specialInstructions || 'None'}
                    </td>
                    {/* Requested delivery date and time */}
                    <td style={{ minWidth: '140px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '500' }}>
                        <Calendar size={14} style={{ color: 'var(--color-primary)' }} />
                        {formattedDeliveryDate}
                      </div>
                      {(req.timeSlot || req.deliveryTime) && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Clock size={12} /> {req.timeSlot || req.deliveryTime}
                        </div>
                      )}
                    </td>
                    {/* Request status badge column */}
                    <td>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: '20px',
                        background: statusInfo.bg,
                        color: statusInfo.color,
                        fontSize: '0.8rem',
                        fontWeight: 'bold',
                        display: 'inline-block'
                      }}>
                        {statusInfo.label}
                      </span>
                    </td>

                    {/* View, chat, and status actions */}
                    <td>
                      <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <button
                          style={{ background: 'none', border: 'none', color: 'var(--color-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                          onClick={() => handleOpenDetails(req)}
                          title="View Specs & Media"
                        >
                          <Eye size={18} />
                        </button>
                        <button
                          style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                          onClick={() => (hasAccount(req) ? handleChatRedirect(req.userId) : handleOpenDetails(req))}
                          title={hasAccount(req) ? 'Chat with Customer' : 'No chat: contact this guest'}
                        >
                          <MessageSquare size={18} />
                        </button>
                        <select
                          style={{
                            padding: '2px 6px',
                            borderRadius: '4px',
                            border: '1px solid var(--glass-border)',
                            fontSize: '0.8rem',
                            outline: 'none',
                            cursor: 'pointer'
                          }}
                          value={req.status || 'pending_review'}
                          aria-label={`Status of request ${orderCode(req)}`}
                          disabled={Boolean(req.convertedOrderId)}
                          title={req.convertedOrderId ? 'Already an order: change its status on the Orders page' : undefined}
                          onChange={(e) => handleStatusChange(req, e.target.value)}
                        >
                          <option value="pending_review">Pending Review</option>
                          <option value="under_discussion">Under Discussion</option>
                          <option value="quote_sent">Quote Sent</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {/* Show message when table empty */}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-muted)' }}>
                    No custom orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* DETAIL VIEW MODAL */}
      {selectedReq && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(15, 23, 42, 0.6)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          padding: '20px'
        }} onClick={() => { if (!isConverting) setSelectedReq(null); }}>

          <div style={{
            background: 'white',
            borderRadius: '16px',
            padding: '2rem',
            width: '100%',
            maxWidth: '1000px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
            position: 'relative'
          }} onClick={(e) => e.stopPropagation()}>

            {/* Close detail modal button */}
            <button
              style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', border: 'none', background: 'none', cursor: 'pointer', color: '#64748b' }}
              onClick={() => setSelectedReq(null)}
              disabled={isConverting}
            >
              <X size={24} />
            </button>

            {/* Detail modal title and date */}
            <div style={{ borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                🍰 Custom Request Details
                <span style={{ fontSize: '1rem', color: '#64748b', fontWeight: 'normal' }}>#{orderCode(selectedReq)}</span>
                <SourceBadge order={selectedReq} />
              </h2>
              {selectedReq.createdAt && (
                <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Calendar size={14} />
                  Placed: {selectedReq.createdAt.toDate ? selectedReq.createdAt.toDate().toLocaleDateString() : new Date(selectedReq.createdAt).toLocaleDateString()}
                </div>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: showConvertForm ? '1fr' : '1fr 1fr', gap: '2rem' }}>

              {/* LEFT/MAIN BLOCK: SPECIFICATIONS */}
              {!showConvertForm && (
                <div>
                  {(() => {
                    const displayData = getRequestDisplayData(selectedReq);
                    return (
                      <>
                        {/* Customer and cake specification grid */}
                        <h3 style={{ fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--color-primary)' }}>Cake Specifications</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem 0.5rem', background: '#f8fafc', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem' }}>
                          <div><strong>Customer Name:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{selectedReq.userName || 'Customer'}</div></div>
                          <div><strong>Phone:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{selectedReq.userPhone || 'N/A'}</div></div>
                          <div><strong>Cake Flavour:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.flavor}</div></div>
                          <div><strong>Cake Weight:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.weight}</div></div>
                          <div><strong>Frosting Type:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.frosting}</div></div>
                          <div><strong>Decoration Style:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.decoration}</div></div>
                          <div><strong>Shape:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.shape}</div></div>
                          <div><strong>Tiers:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.tiers}</div></div>
                          <div><strong>Layers:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.layers}</div></div>
                          <div><strong>Delivery Date & Time:</strong><div style={{ marginTop: '2px', color: '#334155', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <Calendar size={14} />
                            {formatRequestDate(selectedReq)}
                            {selectedReq.timeSlot || selectedReq.deliveryTime ? `(${selectedReq.timeSlot || selectedReq.deliveryTime})` : ''}
                          </div></div>
                          <div><strong>Theme Colour:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.theme}</div></div>
                          <div><strong>Servings:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.servings}</div></div>
                          <div><strong>Font style:</strong><div style={{ marginTop: '2px', color: '#334155' }}>{displayData.font}</div></div>
                          <div><strong>Message on Cake:</strong><div style={{ marginTop: '2px', color: '#334155', fontStyle: 'italic' }}>{displayData.message ? `"${displayData.message}"` : 'None'}</div></div>
                        </div>

                        {/* Everything else the customer has answered: filling, allergies, budget... */}
                        <div style={{ marginBottom: '1.5rem' }}>
                          <strong>All Answers:</strong>
                          <ul style={{ background: '#f8fafc', padding: '0.75rem 0.75rem 0.75rem 1.75rem', borderRadius: '8px', marginTop: '6px', color: '#334155' }}>
                            {getRequestChoices(selectedReq).map(({ name, value }) => <li key={name}>{name}: <b>{value}</b></li>)}
                            {selectedReq.fulfillmentType && <li>{selectedReq.fulfillmentType === 'pickup' ? 'The customer collects it' : <>Deliver to: <b>{[selectedReq.venue, selectedReq.deliveryAddress, selectedReq.landmark, selectedReq.deliveryArea].filter(Boolean).join(', ')}</b></>}</li>}
                            {selectedReq.estimate && <li>Estimate the customer saw, without delivery: <b>PKR {Number(selectedReq.estimate.low).toLocaleString()}{selectedReq.estimate.high !== selectedReq.estimate.low && ` to ${Number(selectedReq.estimate.high).toLocaleString()}`}</b></li>}
                          </ul>
                        </div>

                        {/* Special instructions text box */}
                        <div style={{ marginBottom: '1.5rem' }}>
                          <strong>Special Instructions:</strong>
                          <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px', marginTop: '6px', color: '#334155', minHeight: '60px' }}>
                            {selectedReq.specialInstructions || 'No special instructions provided.'}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* RIGHT BLOCK: REFERENCE MEDIA OR CONVERSION FORM */}
              {showConvertForm ? (
                <ConvertOrderForm
                  key={selectedReq.id}
                  request={selectedReq}
                  onBack={() => setShowConvertForm(false)}
                  onBusyChange={setIsConverting}
                  onDone={() => {
                    setSelectedReq(null);
                    setShowConvertForm(false);
                  }}
                />
              ) : (
                <div>
                  {!hasAccount(selectedReq) && <GuestQuote key={selectedReq.id} request={selectedReq} />}
                  <h3 style={{ fontWeight: 'bold', fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--color-primary)' }}>Inspiration Media</h3>

                  {/* Design Image Card */}
                  <div style={{ marginBottom: '1.5rem' }}>
                    <strong>Reference Design Image:</strong>
                    <div style={{ marginTop: '8px', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '6px', background: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '180px' }}>
                      {customerPhoto(selectedReq.designImageUrl) ? (
                        <img
                          src={selectedReq.designImageUrl}
                          alt="Design Reference"
                          style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px', cursor: 'zoom-in', objectFit: 'contain' }}
                          onClick={() => openImage(selectedReq.designImageUrl)}
                        />
                      ) : (
                        <div style={{ color: '#94a3b8', fontSize: '0.9rem', textAlign: 'center' }}>No reference image attached.</div>
                      )}
                    </div>
                  </div>

                  {(Array.isArray(selectedReq.moreImages) ? selectedReq.moreImages : []).filter(customerPhoto).map((image, i) => (
                    <img key={i} src={image} alt={`Design Reference ${i + 2}`} style={{ maxWidth: '48%', maxHeight: '160px', borderRadius: '8px', cursor: 'zoom-in', objectFit: 'contain', marginBottom: '1.5rem' }} onClick={() => openImage(image)} />
                  ))}

                  {/* Design Video Card */}
                  <div style={{ marginBottom: '1.5rem' }}>
                    <strong>Inspiration Video:</strong>
                    <div style={{ marginTop: '8px', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '6px', background: '#f8fafc', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '180px' }}>
                      {selectedReq.inspirationVideoUrl ? (
                        <video
                          src={selectedReq.inspirationVideoUrl}
                          controls
                          style={{ width: '100%', maxHeight: '200px', borderRadius: '8px', background: '#0f172a' }}
                        />
                      ) : (
                        <div style={{ color: '#94a3b8', fontSize: '0.9rem', textAlign: 'center' }}>No inspiration video attached.</div>
                      )}
                    </div>
                  </div>

                  {/* CONVERT BUTTON PANEL */}
                  {!selectedReq.convertedOrderId && selectedReq.status !== 'cancelled' ? (
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '12px 20px', fontWeight: 'bold' }}
                        onClick={() => setSelectedReq(null)}
                      >
                        Cancel
                      </button>
                      <button
                        className="btn"
                        style={{ flex: 1, background: '#10b981', color: 'white', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', padding: '12px', fontWeight: 'bold' }}
                        onClick={() => setShowConvertForm(true)}
                      >
                        Confirm & Convert to Formal Order <ArrowRight size={18} />
                      </button>
                    </div>
                  ) : selectedReq.convertedOrderId ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                      <div style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', padding: '12px', borderRadius: '8px', textAlign: 'center', fontWeight: 'bold', fontSize: '0.95rem' }}>
                        ✓ Converted to Order #{orderCode({ orderNumber: selectedReq.orderNumber, id: selectedReq.convertedOrderId })}
                      </div>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '12px 20px', fontWeight: 'bold' }}
                        onClick={() => setSelectedReq(null)}
                      >
                        Close Details
                      </button>
                    </div>
                  ) : (
                    <div style={{ marginTop: '1rem' }}>
                      <button
                        className="btn btn-secondary"
                        style={{ width: '100%', padding: '12px 20px', fontWeight: 'bold' }}
                        onClick={() => setSelectedReq(null)}
                      >
                        Close Details
                      </button>
                    </div>
                  )}
                </div>
              )}

            </div>

          </div>
        </div>
      )}

    </div>
  );
};

// Export CustomOrders page component
export default CustomOrders;
