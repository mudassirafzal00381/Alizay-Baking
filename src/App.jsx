import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { useQueryClient } from '@tanstack/react-query';
import { auth, db } from './firebase/config';
import { AccessContext, getRole } from './context/access';
import Layout from './components/Layout';
import NoAccess from './components/NoAccess';
import OwnerOnly from './components/OwnerOnly';
import SecurityGate from './components/SecurityGate';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import Orders from './pages/Orders';
import Payments from './pages/Payments';
import CustomOrders from './pages/CustomOrders';
import Users from './pages/Users';
import Messages from './pages/Messages';
import Reviews from './pages/Reviews';
import Settings from './pages/Settings';
import Categories from './pages/Categories';
import Inventory from './pages/Inventory';
import Notifications from './pages/Notifications';
import QuickActions from './pages/QuickActions';
import OurWork from './pages/OurWork';
import Search from './pages/Search';
import BuilderOptions from './pages/BuilderOptions';
import Login from './pages/Login';
import './index.css';

const NotFound = () => (
  <div className="glass" style={{ padding: '3rem', textAlign: 'center', borderRadius: '12px' }}>
    <h1 style={{ fontSize: '1.5rem' }}>Page not found</h1>
    <p style={{ color: 'var(--color-text-muted)', margin: '0.5rem 0 1.5rem' }}>This page does not exist.</p>
    <Link to="/" className="btn btn-primary">Back to Dashboard</Link>
  </div>
);

function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const queryClient = useQueryClient();

  // Follow the signed-in account and its role; a removed role takes effect at once
  useEffect(() => {
    let stopProfile = () => {};
    const stopAuth = onAuthStateChanged(auth, (currentUser) => {
      stopProfile();
      stopProfile = () => {};
      setUser(currentUser);
      setProfile(null);
      setLoadError(false);
      if (!currentUser) {
        queryClient.clear(); // the next person must not see this account's data
        setLoading(false);
        return;
      }
      setLoading(true);
      stopProfile = onSnapshot(doc(db, 'users', currentUser.uid), (snapshot) => {
        setProfile(snapshot.exists() ? snapshot.data() : null);
        setLoading(false);
      }, (error) => {
        console.error('Could not load the account role:', error);
        setLoadError(true);
        setLoading(false);
      });
    });
    return () => {
      stopProfile();
      stopAuth();
    };
  }, [queryClient]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500">Loading...</div>;
  }

  if (!user) {
    return <Login />;
  }

  const role = getRole(profile);
  if (!role) {
    return <NoAccess user={user} profile={profile} loadError={loadError} />;
  }

  const ownerPage = (page) => <OwnerOnly>{page}</OwnerOnly>;

  return (
    <AccessContext.Provider value={{ user, profile, person: { uid: user.uid, name: profile.name }, role, isOwner: role === 'owner' }}>
      <SecurityGate user={user}><Router>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Dashboard />} />
            <Route path="login" element={<Navigate to="/" replace />} />
            <Route path="orders" element={<Orders />} />
            <Route path="custom-orders" element={<CustomOrders />} />
            <Route path="messages" element={<Messages />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="inventory" element={<Inventory />} />
            <Route path="search" element={<Search />} />
            {/* Keep this list in step with OWNER_PATHS in context/access.js */}
            <Route path="products" element={ownerPage(<Products />)} />
            <Route path="categories" element={ownerPage(<Categories />)} />
            <Route path="quick-actions" element={ownerPage(<QuickActions />)} />
            <Route path="users" element={ownerPage(<Users />)} />
            <Route path="notifications" element={ownerPage(<Notifications />)} />
            <Route path="builder-options" element={ownerPage(<BuilderOptions />)} />
            <Route path="payments" element={ownerPage(<Payments />)} />
            <Route path="our-work" element={ownerPage(<OurWork />)} />
            <Route path="settings" element={ownerPage(<Settings />)} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Router></SecurityGate>
    </AccessContext.Provider>
  );
}

export default App;
