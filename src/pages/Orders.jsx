// Import React, Firebase, and icons
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useSaveMutation } from '../utils/useSaveMutation';
import { useAccess } from '../context/access';
import AddOrderForm from '../components/AddOrderForm';
import OrderChecks, { RiskBadge } from '../components/OrderChecks';
import OrderContact from '../components/OrderContact';
import OrderHistory from '../components/OrderHistory';
import PaymentPanel from '../components/PaymentPanel';
import SourceBadge, { NewBadge } from '../components/SourceBadge';
import { changeOrderStatus, markOpened } from '../services/orders';
import { confirmPayment } from '../services/payments';
import { readMapLink } from '../../customer-app/src/utils/delivery.js';
import { downloadCsv, ordersToCsv } from '../utils/csv';
import { linePerUnit, packOf, soldByWeight } from '../../customer-app/src/utils/units.js';
import { isCake, todayString, toNumber } from '../utils/format';
import { customerPhoto, openImage } from '../utils/image';
import { getSourceKey, SOURCES } from '../utils/orderSource';
import { FINAL_STATUSES, isNewOrder, ORDER_STATUSES, orderCode, paymentLabel, statusLabel } from '../utils/orderStatus';
import { moneyOf, PAYMENT_STATES, paymentState } from '../utils/payment';
import { printSlip } from '../utils/slips';
import { useLiveOrders } from '../utils/useLiveOrders';
import { Download, Plus, Printer, Search, Filter, Eye, Edit, Trash, Loader2, X, ShoppingBag, Calendar, MapPin, User } from 'lucide-react';

// Getcake size number 
const getMultiplier = (size) => {
  if (!size) return 1;
  const num = parseFloat(size);
  return isNaN(num) ? 1 : num;
};

// Main Orders page component
const Orders = () => {
  // Search and all status 
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [isAdding, setIsAdding] = useState(false);

  // Sync search box with URL (a new search from the results page)
  const urlTerm = searchParams.get('search');
  const [lastUrlTerm, setLastUrlTerm] = useState(urlTerm);
  if (urlTerm !== lastUrlTerm) {
    setLastUrlTerm(urlTerm);
    if (urlTerm !== null) setSearchTerm(urlTerm);
  }

  // Order detail modal states,initial load
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderStatus, setOrderStatus] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const { isOwner, person } = useAccess();

  // All orders, live
  const { orders, isLoading, isError } = useLiveOrders();

  // Update order status in Firestore,notify customer ,refresh order list
  const mutation = useSaveMutation({
    mutationFn: async ({ order, status }) => {
      await changeOrderStatus(order, status, person);
      return true;
    },
    onError: (error) => {
      console.error('Error updating order:', error);
      alert(error.code ? 'Failed to update the order. Please try again.' : error.message);
    }
  });

  // The open window can be older than a payment that was just confirmed in it
  const newest = (order) => orders.find(({ id }) => id === order.id) || order;

  // The rest is normally paid at the door. Without this line the daily totals would miss it.
  const askForCash = async (order) => {
    const { left } = moneyOf(newest(order));
    if (left <= 0 || !window.confirm(`Has the customer paid the rest, PKR ${left.toLocaleString()}, in cash?\n\nOK saves it as cash received. Cancel leaves it open.`)) return;
    try {
      await confirmPayment({ key: crypto.randomUUID(), orderId: order.id, amount: left, method: 'cash' });
    } catch (error) {
      alert(`The order is delivered, but the cash was not saved: ${error.message}`);
    }
  };

  // Returns true when the new status has been saved
  const saveStatus = async (order, status) => {
    if (mutation.isPending) return false;
    if (FINAL_STATUSES.includes(order.status) && order.status !== status &&
      !window.confirm(`This order is already "${statusLabel(order.status)}". Change it to "${statusLabel(status)}" and notify the customer?`)) {
      return false;
    }
    const missing = moneyOf(newest(order)).advanceOpen;
    if (['confirmed', 'baking'].includes(status) && missing > 0 &&
      !window.confirm(`The advance of PKR ${missing.toLocaleString()} has not been confirmed yet. Continue without it?`)) {
      return false;
    }
    try {
      // undefined: ignored, because another change is still being saved
      const isSaved = Boolean(await mutation.mutateAsync({ order, status }));
      if (isSaved && status === 'delivered') await askForCash(order);
      return isSaved;
    } catch {
      return false; // onError has told the admin
    }
  };

  // Delete order from Firestore database
  const deleteMutation = useSaveMutation({
    mutationFn: async (orderId) => {
      if (!isOwner) throw new Error('Only the owner can delete orders.');
      await deleteDoc(doc(db, 'orders', orderId));
    },
    onError: (error) => {
      console.error('Error deleting order:', error);
      alert('Failed to delete the order.');
    }
  });

  // The open order as it is now: a payment can be confirmed while the window is open
  const liveOrder = selectedOrder && newest(selectedOrder);

  // Confirm before deleting an order
  const handleDeleteOrder = (order) => {
    if (window.confirm('Are you sure you want to completely delete this order? This action cannot be undone.')) {
      deleteMutation.mutate(order.id);
    }
  };

  //.. Open order details popup modal
  const openModal = (order) => {
    setSelectedOrder(order);
    setOrderStatus(order.status || 'placed');
    if (isNewOrder(order)) markOpened('orders', order, person);
  };

  const handleExport = () => downloadCsv(ordersToCsv(filteredOrders), `orders-${todayString()}.csv`);

  // Save updated order status
  const handleSaveDetails = async () => {
    if (!selectedOrder) return;
    setIsSaving(true);
    if (await saveStatus(selectedOrder, orderStatus)) setSelectedOrder(null);
    setIsSaving(false);
  };

  // Get orders waiting for approval
  const pendingApprovalOrders = orders.filter(order => order.status === 'waiting_for_approval');

  // search work flow 
  const filteredOrders = orders.filter(order => {
    const term = searchTerm.trim().toLowerCase().replace(/^#/, '');
    const matchesSearch = (order.id && order.id.toLowerCase().includes(term)) ||
      String(order.orderNumber || '').toLowerCase().includes(term) ||
      (order.userName && order.userName.toLowerCase().includes(term)) ||
      (order.userPhone && String(order.userPhone).toLowerCase().includes(term)) ||
      (order.shippingAddress?.phone && String(order.shippingAddress.phone).toLowerCase().includes(term));

    const matchesStatus = statusFilter === 'All Statuses' || (order.status || 'placed') === statusFilter;
    const matchesSource = sourceFilter === 'all' || getSourceKey(order) === sourceFilter;
    const matchesPayment = paymentFilter === 'all' || paymentState(order) === paymentFilter;
    return matchesSearch && matchesStatus && matchesSource && matchesPayment;
  });



  // UI
  // TEXT


  return (
    <div className="orders-page">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem' }}>Order Management</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>Track and update customer orders.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {isOwner && (
            <button type="button" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} disabled={filteredOrders.length === 0} onClick={handleExport} title="Download the orders in this list for Excel">
              <Download size={16} /> Export CSV
            </button>
          )}
          <button type="button" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => setIsAdding(true)}>
            <Plus size={16} /> Add Order
          </button>
        </div>
      </div>

      {/* Search box and status filter */}


      <div className="glass-panel" style={{ padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem', display: 'flex', flexWrap: 'wrap', gap: '1rem', background: 'rgba(255, 255, 255, 0.4)' }}>
        <div style={{ flex: '1 1 240px', display: 'flex', alignItems: 'center', background: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)' }}>
          <Search size={18} style={{ color: 'var(--color-text-muted)', marginRight: '0.5rem' }} />
          <input
            type="text"
            placeholder="Search by Order ID, Customer Name, or Phone number..."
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
        <div style={{ display: 'flex', alignItems: 'center', background: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)' }}>
          <Filter size={18} style={{ color: 'var(--color-text-muted)', marginRight: '0.5rem' }} />
          <select
            style={{ border: 'none', outline: 'none', fontFamily: 'Outfit', background: 'none', cursor: 'pointer' }}
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All Statuses">All Statuses</option>
            {ORDER_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <select
          style={{ background: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', outline: 'none', fontFamily: 'Outfit', cursor: 'pointer' }}
          aria-label="Filter by source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
        >
          <option value="all">All Sources</option>
          {Object.entries(SOURCES).map(([key, { emoji, label }]) => <option key={key} value={key}>{emoji} {label}</option>)}
        </select>
        <select
          style={{ background: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)', outline: 'none', fontFamily: 'Outfit', cursor: 'pointer' }}
          aria-label="Filter by payment"
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
        >
          <option value="all">All Payments</option>
          {Object.entries(PAYMENT_STATES).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      {/* Same-Day Pending Approvals Section */}
      {pendingApprovalOrders.length > 0 && (
        <div style={{
          background: 'rgba(239, 68, 68, 0.06)',
          border: '1px solid rgba(239, 68, 68, 0.25)',
          borderRadius: '12px',
          padding: '1.5rem',
          marginBottom: '2rem',
          boxShadow: '0 4px 20px rgba(239, 68, 68, 0.05)'
        }}>
          <h2 style={{ fontSize: '1.15rem', color: '#dc2626', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 1.25rem 0', fontWeight: '700' }}>
            🚨 Same-Day Delivery Orders Pending Approval ({pendingApprovalOrders.length})
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.25rem' }}>
            {pendingApprovalOrders.map(order => {
              const itemsList = order.products || order.items || [];
              const productsText = itemsList.map(item => {
                const sizeStr = item.customization?.size ? ` (${item.customization.size})` : '';
                return `${item.productName || item.name}${sizeStr} (x${item.quantity || 1})`;
              }).join(', ') || 'No Items';

              return (
                <div key={order.id} className="glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '8px', border: '1px solid rgba(255,255,255,0.7)', background: 'white', borderRadius: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px dashed #e2e8f0', paddingBottom: '8px', marginBottom: '4px' }}>
                    <span style={{ fontWeight: '700', color: 'var(--color-primary)' }}>#{orderCode(order)} {isNewOrder(order) && <NewBadge />}</span>
                    <SourceBadge order={order} />
                    <span style={{ fontSize: '0.8rem', fontWeight: '600', color: '#64748b', background: '#e2e8f0', padding: '2px 8px', borderRadius: '4px' }}>
                      {paymentLabel(order)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.875rem' }}>
                    <strong>Customer:</strong> {order.userName || 'Guest'}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: '#475569' }}>
                    <strong>Phone:</strong> {order.userPhone || order.shippingAddress?.phone || 'N/A'}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: '#475569' }}>
                    <strong>Fulfillment:</strong> {order.fulfillmentType === 'pickup' ? '🏪 Bakery Pickup' : '🚚 Home Delivery'}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: '#475569' }}>
                    <strong>Products:</strong> {productsText}
                  </div>
                  {order.fulfillmentType !== 'pickup' && order.deliveryFee > 0 && (
                    <div style={{ fontSize: '0.875rem', color: '#475569' }}>
                      <strong>Delivery Charge:</strong> PKR {Math.round(order.deliveryFee).toLocaleString()}
                    </div>
                  )}
                  <div style={{ fontSize: '0.875rem', color: '#dc2626', fontWeight: '600' }}>
                    <strong>{order.fulfillmentType === 'pickup' ? 'Pickup' : 'Delivery'} (Same-Day):</strong> {order.deliveryDate} ({order.deliveryTime})
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700', marginTop: '6px' }}>
                    Total: PKR {Math.round(order.totalAmount || 0).toLocaleString()}
                  </div>

                  {/* Approval Actions */}
                  <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                    <button
                      style={{
                        flex: 1,
                        background: '#22c55e',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '10px',
                        fontWeight: '700',
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s',
                        boxShadow: '0 2px 4px rgba(34, 197, 94, 0.2)'
                      }}
                      disabled={mutation.isPending}
                      onClick={() => saveStatus(order, 'confirmed')}
                    >
                      Approve ✅
                    </button>
                    <button
                      style={{
                        flex: 1,
                        background: '#ef4444',
                        color: 'white',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '10px',
                        fontWeight: '700',
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        transition: 'opacity 0.2s',
                        boxShadow: '0 2px 4px rgba(239, 68, 68, 0.2)'
                      }}
                      disabled={mutation.isPending}
                      onClick={() => saveStatus(order, 'rejected')}
                    >
                      Reject ❌
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Show loading, error, or table */}
      <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
          </div>
        ) : isError ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
            Failed to load orders from database.
          </div>
        ) : (
          /* Display orders in data table */
          <table className="custom-table" style={{ minWidth: '1200px' }}>
            {/* Table column headers */}
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Source</th>
                <th>Customer Info</th>
                <th>Product Details</th>
                <th>Delivery Date & Time</th>
                <th>Fulfillment & Address</th>
                <th>Payment Status</th>
                <th>Order Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            {/* Table rows for each order */}
            <tbody>
              {filteredOrders.map((order, index) => {
                // Calculate payment and item summary
                const total = order.totalAmount || 0;
                const itemsList = order.products || order.items || [];
                const productsText = itemsList.map(item => {
                  const sizeStr = item.customization?.size ? ` (${item.customization.size})` : '';
                  return `${item.productName || item.name}${sizeStr} (x${item.quantity || 1})`;
                }).join(', ') || 'No Items';

                return (
                  <tr key={order.id || index}>
                    {/* Order ID and placed date */}
                    <td
                      style={{ fontWeight: '600', color: 'var(--color-primary)', cursor: 'pointer' }}
                      onClick={() => openModal(order)}
                    >
                      {orderCode(order)} {isNewOrder(order) && <NewBadge />} {!FINAL_STATUSES.includes(order.status) && <RiskBadge order={order} orders={orders} />}
                      {order.createdAt && (
                        <div style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--color-text-muted)', marginTop: '4px' }}>
                          Placed: {order.createdAt.toDate ? order.createdAt.toDate().toLocaleDateString() : new Date(order.createdAt).toLocaleDateString()}
                        </div>
                      )}
                    </td>
                    <td><SourceBadge order={order} /></td>
                    {/* Customer name and phone number */}
                    <td>
                      <div style={{ fontWeight: '600' }}>{order.userName || 'Guest'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                        {order.userPhone || order.shippingAddress?.phone || 'N/A'}
                      </div>
                    </td>
                    {/* Ordered product names and quantities */}
                    <td style={{ maxWidth: '250px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={productsText}>
                      {productsText}
                    </td>
                    {/* Scheduled delivery date and time */}
                    <td>
                      <div style={{ fontWeight: '500' }}>{order.deliveryDate || 'N/A'}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{order.deliveryTime || 'N/A'}</div>
                    </td>
                    {/* Delivery or bakery pickup address */}
                    <td>
                      <div style={{ fontWeight: '600', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {order.fulfillmentType === 'pickup' ? '🏪 Pickup' : '🚚 Delivery'}
                      </div>
                      {order.fulfillmentType !== 'pickup' ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', maxWidth: '220px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={`${order.deliveryAddress || 'N/A'}, ${order.deliveryCity || ''}`}>
                          {order.deliveryAddress || 'N/A'}
                          {order.deliveryCity && `, ${order.deliveryCity}`}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                          N/A (Bakery Pickup)
                        </div>
                      )}
                    </td>
                    {/* Payment method and total bill */}
                    <td>
                      <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '2px' }}>
                        {paymentLabel(order)}
                      </div>
                      <div style={{ fontWeight: '600', fontSize: '0.9rem' }}>
                        Total: PKR {Math.round(total).toLocaleString()}
                      </div>
                      {toNumber(order.advancePaid) > 0 && <div style={{ fontSize: '0.75rem', color: '#15803d' }}>Received: PKR {toNumber(order.advancePaid).toLocaleString()}</div>}
                      {toNumber(order.refunded) > 0 && <div style={{ fontSize: '0.75rem', color: '#475569' }}>Given back: PKR {toNumber(order.refunded).toLocaleString()}</div>}
                      <div style={{ fontSize: '0.75rem', color: PAYMENT_STATES[paymentState(order)].color, fontWeight: 600 }}>{PAYMENT_STATES[paymentState(order)].label}</div>
                      {order.fulfillmentType !== 'pickup' && order.deliveryFee > 0 && (
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                          Delivery Fee: PKR {Math.round(order.deliveryFee).toLocaleString()}
                        </div>
                      )}
                    </td>
                    {/* Quick status change dropdown */}
                    <td>
                      <select
                        style={{
                          padding: '0.3rem 0.5rem',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--glass-border)',
                          background: 'rgba(255,255,255,0.7)',
                          outline: 'none',
                          fontFamily: 'Outfit',
                          fontSize: '0.85rem',
                          cursor: 'pointer'
                        }}
                        aria-label={`Status of order ${orderCode(order)}`}
                        value={order.status || 'placed'}
                        disabled={mutation.isPending}
                        onChange={(e) => saveStatus(order, e.target.value)}
                      >
                        {ORDER_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </td>
                    {/* View, edit, and delete buttons */}
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <div
                          style={{ color: 'var(--color-primary)', cursor: 'pointer', padding: '4px' }}
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); openModal(order); }}
                          title="View Details"
                        >
                          <Eye size={18} />
                        </div>
                        <div
                          style={{ color: 'var(--color-text-muted)', cursor: 'pointer', padding: '4px' }}
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); openModal(order); }}
                          title="Edit Order"
                        >
                          <Edit size={18} />
                        </div>
                        {isOwner && (
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px', opacity: deleteMutation.isPending ? 0.5 : 1 }}
                            disabled={deleteMutation.isPending}
                            onClick={() => handleDeleteOrder(order)}
                            title="Delete Order"
                          >
                            <Trash size={18} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
                    No orders found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {isAdding && (
        <AddOrderForm
          orders={orders}
          onClose={() => setIsAdding(false)}
          onAdded={(orderNumber) => {
            setIsAdding(false);
            alert(`Order ${orderNumber} has been saved.`);
          }}
        />
      )}

      {/* Popup modal for order details */}
      {selectedOrder && (
        <div className="modal-overlay" style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.5)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2000,
          padding: '20px'
        }} onClick={() => setSelectedOrder(null)}>

          <div style={{
            background: 'white',
            borderRadius: '16px',
            padding: '2rem',
            width: '100%',
            maxWidth: '700px',
            maxHeight: '90vh',
            overflowY: 'auto',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            fontFamily: 'Outfit',
            position: 'relative'
          }} onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: '1rem', marginBottom: '1.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.35rem', margin: 0, fontWeight: '700' }}>Order Details</h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--color-primary)', fontWeight: '600' }}>#{orderCode(selectedOrder)}</span>
                  <SourceBadge order={selectedOrder} />
                  {selectedOrder.createdAt && (
                    <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', borderLeft: '1px solid #cbd5e1', paddingLeft: '8px' }}>
                      Placed: {selectedOrder.createdAt.toDate ? selectedOrder.createdAt.toDate().toLocaleDateString() : new Date(selectedOrder.createdAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
              <button
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: '4px' }}
                onClick={() => setSelectedOrder(null)}
              >
                <X size={24} />
              </button>
            </div>

            {/* Content Body Grid */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

              {/* Customer and Delivery Info Section */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', background: '#f8fafc', padding: '1rem', borderRadius: '12px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.9rem', color: '#475569', marginBottom: '8px' }}>
                    <User size={16} /> Customer Information
                  </div>
                  <div style={{ fontWeight: '600' }}>{selectedOrder.userName || 'Guest'}</div>
                  <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '2px' }}>Phone: {selectedOrder.userPhone || selectedOrder.shippingAddress?.phone || 'N/A'}</div>
                  <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Email: {selectedOrder.userEmail || 'N/A'}</div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.9rem', color: '#475569', marginBottom: '8px' }}>
                    <MapPin size={16} /> Fulfillment Details
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--color-primary)' }}>
                    Type: {selectedOrder.fulfillmentType === 'pickup' ? '🏪 Bakery Pickup' : '🚚 Home Delivery'}
                  </div>
                  {selectedOrder.fulfillmentType !== 'pickup' ? (
                    <>
                      <div style={{ fontSize: '0.85rem', fontWeight: '500', marginTop: '4px' }}>Address: {selectedOrder.deliveryAddress || 'N/A'}</div>
                      <div style={{ fontSize: '0.85rem', color: '#64748b' }}>City: {selectedOrder.deliveryCity || 'N/A'}</div>
                      {selectedOrder.deliveryArea && <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Area: {selectedOrder.deliveryArea}</div>}
                      {selectedOrder.landmark && <div style={{ fontSize: '0.85rem', color: '#64748b' }}>Landmark: {selectedOrder.landmark}</div>}
                      {readMapLink(selectedOrder.mapLink) && <a href={readMapLink(selectedOrder.mapLink)} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.85rem', color: 'var(--color-primary)' }}>📍 Open map</a>}
                    </>
                  ) : (
                    <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px' }}>Address: Collect from bakery</div>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.85rem', color: '#64748b', marginTop: '6px' }}>
                    <Calendar size={14} /> {selectedOrder.deliveryDate || 'N/A'} ({selectedOrder.deliveryTime || 'N/A'})
                  </div>
                </div>
              </div>

              <OrderContact order={liveOrder} />
              {!FINAL_STATUSES.includes(liveOrder.status) && <OrderChecks order={liveOrder} orders={orders} />}
              {selectedOrder.totalMismatch && (
                <div role="alert" style={{ background: 'rgba(239, 68, 68, 0.08)', borderLeft: '3px solid #ef4444', padding: '10px', fontSize: '0.85rem', color: '#b91c1c' }}>
                  <strong>Check the price:</strong> the menu prices add up to PKR {toNumber(selectedOrder.expectedTotal).toLocaleString()}, but this order says PKR {toNumber(selectedOrder.totalAmount).toLocaleString()}.
                </div>
              )}
              {selectedOrder.bakeryNotes && (
                <div style={{ borderLeft: '3px solid #10b981', paddingLeft: '10px', fontSize: '0.85rem', color: '#475569' }}>
                  <strong>Notes for the baking team:</strong> {selectedOrder.bakeryNotes}
                </div>
              )}
              {/* Special Note */}
              {selectedOrder.specialInstructions && (
                <div style={{ borderLeft: '3px solid var(--color-primary)', paddingLeft: '10px', fontSize: '0.85rem', fontStyle: 'italic', color: '#475569' }}>
                  <strong>Note from customer:</strong> "{selectedOrder.specialInstructions}"
                </div>
              )}

              {/* Ordered Products list */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: '700', fontSize: '0.95rem', marginBottom: '10px', color: '#1e293b' }}>
                  <ShoppingBag size={18} /> Items Ordered
                </div>
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
                  {(selectedOrder.products || selectedOrder.items || []).map((item, idx) => {
                    const isCakeProduct = item.priceUnit ? soldByWeight(item) : isCake(item.productCategory || item.category || '');
                    const size = item.customization?.size || '1lb';
                    // same rule as the customer app, so that both show the same amounts
                    const multiplier = item.sizeMultiplier ?? (isCakeProduct ? getMultiplier(size) : 1);
                    const unitPrice = toNumber(item.productPrice || item.price);
                    const basePrice = unitPrice * multiplier;
                    const discountedPrice = basePrice * (1 - (item.discount || 0) / 100);
                    const itemTotal = discountedPrice * (item.quantity || 1);

                    return (
                      <div key={idx} style={{
                        padding: '1rem',
                        borderBottom: idx === (selectedOrder.products || selectedOrder.items || []).length - 1 ? 'none' : '1px solid #e2e8f0',
                        background: idx % 2 === 0 ? 'rgba(255,255,255,0.8)' : '#f8fafc'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: '600' }}>
                          <span>{item.productName || item.name} <span style={{ color: 'var(--color-primary)' }}>x{item.quantity || 1}</span>{item.eggless && <strong style={{ color: '#15803d' }}> EGGLESS</strong>}</span>
                          <span>PKR {Math.round(itemTotal).toLocaleString()}</span>
                        </div>

                        <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px', marginBottom: '8px' }}>
                          {isCakeProduct ? (
                            <span>Weight: {size} | Unit Price: PKR {unitPrice.toLocaleString()} per lb</span>
                          ) : (
                            <span>Size/Pack: {packOf(item) || size} | Unit Price: PKR {unitPrice.toLocaleString()} {linePerUnit(item) || 'per item'}</span>
                          )}
                          {item.discount > 0 && ` | Discount: ${item.discount}%`}
                        </div>

                        {/* Customization Details (Message on Cake etc.) */}
                        {item.customization && (
                          <div style={{ marginTop: '8px', padding: '8px 12px', background: 'rgba(135,206,235,0.08)', borderRadius: '8px', fontSize: '0.8rem', color: '#475569', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <div>🎨 Customization Details:</div>
                            {item.customization.size && <div>• <strong>Size:</strong> {item.customization.size}</div>}
                            {item.customization.flavor && <div>• <strong>Flavour:</strong> {item.customization.flavor}</div>}
                            {item.customization.themeColor && <div>• <strong>Theme Colour:</strong> {item.customization.themeColor}</div>}
                            {item.customization.message && (
                              <div style={{ background: '#fef08a', padding: '4px 8px', borderRadius: '4px', margin: '4px 0', color: '#854d0e', fontWeight: '600' }}>
                                ✍️ Message on Cake: "{item.customization.message}"
                              </div>
                            )}
                            {item.customization.specialInstructions && <div>• <strong>Custom request:</strong> {item.customization.specialInstructions}</div>}
                            {customerPhoto(item.customization.designImageUrl) && (
                              <div style={{ marginTop: '4px' }}>
                                • <strong>Reference Image:</strong>{' '}
                                <button
                                  type="button"
                                  style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', cursor: 'pointer', color: 'var(--color-primary)', textDecoration: 'underline' }}
                                  onClick={() => openImage(item.customization.designImageUrl)}
                                >
                                  View Attached Design 📷
                                </button>
                                <div style={{ marginTop: '4px' }}>
                                  <img
                                    src={item.customization.designImageUrl}
                                    alt="Custom design"
                                    style={{ maxWidth: '100px', maxHeight: '100px', borderRadius: '6px', border: '1px solid #cbd5e1', cursor: 'zoom-in' }}
                                    onClick={() => openImage(item.customization.designImageUrl)}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Payment & Status Settings Section */}
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* Left side: Order Status select */}
                <div>
                  <label style={{ display: 'block', fontWeight: '600', fontSize: '0.85rem', color: '#475569', marginBottom: '8px' }}>
                    Order Status
                  </label>
                  <select
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      outline: 'none',
                      fontFamily: 'Outfit',
                      fontSize: '0.9rem',
                      cursor: 'pointer'
                    }}
                    aria-label="Order Status"
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value)}
                  >
                    {ORDER_STATUSES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>

                {/* Right side: Payment summary */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                    <span>Payment Method:</span>
                    <strong>{paymentLabel(selectedOrder)}</strong>
                  </div>
                  {selectedOrder.fulfillmentType !== 'pickup' && selectedOrder.deliveryFee > 0 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                      <span>Delivery Charges:</span>
                      <strong>PKR {Math.round(selectedOrder.deliveryFee).toLocaleString()}</strong>
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #cbd5e1', paddingTop: '8px', marginTop: '4px', fontSize: '1rem', fontWeight: '700' }}>
                    <span>Total Bill:</span>
                    <span>PKR {Math.round(selectedOrder.totalAmount || 0).toLocaleString()}</span>
                  </div>
                </div>

              </div>

              {(selectedOrder.campaign || selectedOrder.appVersion) && (
                <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                  {selectedOrder.appVersion && <div>Version: {selectedOrder.appVersion}</div>}
                  {selectedOrder.campaign && <div>Campaign: {Object.values(selectedOrder.campaign).join(' / ')}</div>}
                </div>
              )}
              <PaymentPanel key={selectedOrder.id} order={liveOrder} />
              <OrderHistory orderId={selectedOrder.id} />

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                {[['kitchen', 'Kitchen Slip'], ['delivery', 'Delivery Slip']].map(([kind, label]) => (
                  <button key={kind} type="button" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }} onClick={() => printSlip(liveOrder, kind)}>
                    <Printer size={16} /> {label}
                  </button>
                ))}
              </div>

              {/* Actions Footer */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.25rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', cursor: 'pointer', fontFamily: 'Outfit' }}
                  onClick={() => setSelectedOrder(null)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '0.6rem 1.2rem', borderRadius: '8px', cursor: 'pointer', fontFamily: 'Outfit', display: 'flex', alignItems: 'center', gap: '6px' }}
                  onClick={handleSaveDetails}
                  disabled={isSaving}
                >
                  {isSaving ? <Loader2 className="animate-spin" size={16} /> : 'Save Details'}
                </button>
              </div>

            </div>

          </div>
        </div>
      )}
    </div>
  );
};

// Export Orders page component
export default Orders;
