import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { collection, getDocs, orderBy, query, doc, onSnapshot, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';
import { Coins, ShoppingBag, Users, Loader2, TrendingUp, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from 'recharts';
import { useAccess } from '../context/access';
import { compressImage, isImageFile } from '../utils/image';
import { getDashboardMetrics } from '../utils/metrics';
import { statusLabel } from '../utils/orderStatus';
import { useLiveOrders } from '../utils/useLiveOrders';
import SourceBadge from '../components/SourceBadge';
import SystemCheck from '../components/SystemCheck';
import SourceReport from '../components/SourceReport';
import './Dashboard.css';

const fetchUsers = async () => {
  const snapshot = await getDocs(collection(db, 'users'));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

const Dashboard = () => {
  const { isOwner } = useAccess();
  // All orders, live: the cards show totals, so a part of the orders would be wrong
  const live = useLiveOrders();
  const users = useQuery({ queryKey: ['dashboard_users'], queryFn: fetchUsers });
  const isLoading = live.isLoading || users.isLoading;
  const isError = live.isError || users.isError;
  const data = useMemo(() => getDashboardMetrics(live.orders, users.data || []), [live.orders, users.data]);

  const [sliders, setSliders] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isAddingSlider, setIsAddingSlider] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    const q = query(collection(db, 'homeSliders'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setSliders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (error) => console.error('Error loading sliders:', error));
    return () => unsubscribe();
  }, []);

  const handleAddSlider = async () => {
    if (!selectedFile) return;
    setIsAddingSlider(true);
    try {
      await addDoc(collection(db, 'homeSliders'), {
        imageUrl: await compressImage(selectedFile),
        createdAt: serverTimestamp()
      });
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('Error adding slider:', error);
      alert(error.code ? 'Failed to upload image. Please try again.' : error.message);
    } finally {
      setIsAddingSlider(false);
    }
  };

  const handleDeleteSlider = async (id) => {
    if (!window.confirm('Remove this image from the customer app slider?')) return;
    try {
      await deleteDoc(doc(db, 'homeSliders', id));
    } catch (error) {
      console.error('Error deleting slider:', error);
      alert('Failed to delete slider image.');
    }
  };
  // actual start :text 
  return (
    <div className="dashboard animate-fade-in">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem', alignItems: 'center' }}>
        <div>
          <h1>Dashboard Overview</h1>
          <p>Welcome back, Admin. Here's what's happening today.</p>
        </div>
      </div>

      {/* rotate loading icon */}
      {isLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
          <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
        </div>
      ) : isError ? (
        <div className="glass" style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
          Failed to load the dashboard from database.
        </div>
      ) : (
        //glass cards

        <>

          <div className="stats-grid">
            <div className="stat-card glass">
              <div className="stat-icon-wrapper green">
                <Coins size={24} />
              </div>
              <div className="stat-details">
                <h3>Total Revenue</h3>
                <div className="stat-value">PKR {data?.revenue?.toLocaleString()}</div>
                <div className="stat-change positive">From delivered orders</div>
              </div>
            </div>


            <div className="stat-card glass">
              <div className="stat-icon-wrapper blue">
                <ShoppingBag size={24} />
              </div>
              <div className="stat-details">
                <h3>Orders Completed</h3>
                <div className="stat-value">{data?.completedOrdersCount} / {data?.ordersCount}</div>
                <div className="stat-change positive">Delivered vs total</div>
              </div>
            </div>

            <div className="stat-card glass">
              <div className="stat-icon-wrapper purple">
                <TrendingUp size={24} />
              </div>
              <div className="stat-details">
                <h3>Success Rate</h3>
                <div className="stat-value">{data?.successRate}%</div>
                <div className="stat-change positive">Order completion rate</div>
              </div>
            </div>

            <div className="stat-card glass">
              <div className="stat-icon-wrapper orange">
                <Users size={24} />
              </div>
              <div className="stat-details">
                <h3>Total Customers</h3>
                <div className="stat-value">{data?.usersCount}</div>
                <div className="stat-change positive">Registered accounts</div>
              </div>
            </div>
          </div>
          {isOwner && <SystemCheck />}
          <SourceReport orders={live.orders} />
          {/* graph  */}

          <div className="charts-grid">
            <div className="chart-card glass">
              <div className="card-header">
                <h3>Sales & Order Trends (Last 7 Days)</h3>
              </div>
              <div className="chart-container" style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 300, height: 200 }}>
                  <AreaChart
                    data={data?.trendData}
                    margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#db7093" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#db7093" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3a9ad9" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#3a9ad9" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    {/* horizontal dash lines read */}
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.15)" />
                    {/* date graph bottom,x left revenue,y right order  */}
                    <XAxis dataKey="date" stroke="var(--color-text-muted)" fontSize={12} tickLine={false} />
                    <YAxis yAxisId="left" stroke="#db7093" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `PKR ${v}`} />
                    <YAxis yAxisId="right" orientation="right" stroke="#3a9ad9" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v} ord`} />
                    {/* information box ,mouse  */}
                    <Tooltip
                      contentStyle={{
                        background: 'rgba(255, 255, 255, 0.95)',
                        border: '1px solid var(--glass-border)',
                        borderRadius: 'var(--radius-sm)',
                        fontFamily: 'Outfit'
                      }}
                    />
                    {/* graph colour */}
                    <Legend wrapperStyle={{ fontFamily: 'Outfit', fontSize: 12 }} />
                    <Area yAxisId="left" type="monotone" dataKey="revenue" name="Revenue (PKR)" stroke="#db7093" fillOpacity={1} fill="url(#colorRevenue)" strokeWidth={2} />
                    <Area yAxisId="right" type="monotone" dataKey="orders" name="Orders Count" stroke="#3a9ad9" fillOpacity={0.1} fill="url(#colorOrders)" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>


          { /* recent orders  */}


          <div className="dashboard-content">
            <div className="glass recent-orders">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.25rem' }}>Recent Orders</h3>
              </div>
              <div className="table-responsive">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Customer Name</th>
                      <th>Source</th>
                      <th>Total Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.recentOrders?.map((order) => (
                      <tr key={order.id}>
                        <td className="font-semibold">
                          {order.customerName}
                          <div style={{ fontSize: '0.75rem', fontWeight: 'normal', color: 'var(--color-text-muted)', marginTop: '2px' }}>
                            {order.fulfillmentType === 'pickup' ? '🏪 Pickup' : '🚚 Delivery'}
                          </div>
                        </td>
                        <td><SourceBadge order={order} /></td>
                        <td>PKR {Number(order.totalAmount || 0).toLocaleString()}</td>
                        <td>
                          <span className={`badge ${order.status === 'delivered' ? 'badge-success' :
                            order.status === 'cancelled' || order.status === 'rejected' ? 'badge-danger' :
                              ['pending', 'awaiting_confirmation', 'waiting_for_approval'].includes(order.status) ? 'badge-warning' :
                                'badge-primary'
                            }`}>
                            {statusLabel(order.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!data?.recentOrders || data.recentOrders.length === 0) && (
                      <tr>
                        <td colSpan="4" style={{ textAlign: 'center', padding: '2rem' }}>No recent orders.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>


          {/* slider */}
          {isOwner && <div className="dashboard-content" style={{ marginTop: '2rem' }}>
            <div className="glass recent-orders" style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ImageIcon size={20} className="text-primary" /> App Sliders Gallery
                  </h3>
                  <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
                    Manage the image slideshow that appears below "Today's Offers" in the Customer App.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'center' }}>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  aria-label="Slider image"
                  style={{ flex: 1, padding: '10px 14px', border: '1px dashed var(--color-primary)', borderRadius: '8px', cursor: 'pointer' }}
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file || isImageFile(file)) {
                      setSelectedFile(file || null); // no file: the dialog was cancelled
                    } else {
                      setSelectedFile(null);
                      alert('Please select a valid image file');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }
                  }}
                />
                <button
                  className="btn btn-primary"
                  onClick={handleAddSlider}
                  disabled={isAddingSlider || !selectedFile}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                >
                  {isAddingSlider ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                  {isAddingSlider ? 'Uploading...' : 'Upload Image'}
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                {sliders.map(slider => (
                  <div key={slider.id} style={{ position: 'relative', borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--glass-border)', height: '140px' }}>
                    <img src={slider.imageUrl} alt="Slider" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      title="Remove slider image"
                      onClick={() => handleDeleteSlider(slider.id)}
                      style={{ position: 'absolute', top: '8px', right: '8px', background: 'rgba(239, 68, 68, 0.9)', color: 'white', border: 'none', borderRadius: '50%', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>}
        </>
      )}
    </div>
  );
};

export default Dashboard;
