import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import ErrorBoundary from './ErrorBoundary';

const Layout = () => {
  const [menuOpen, setMenuOpen] = useState(false); // only used on small screens
  const { pathname } = useLocation();

  return (
    <div className="app-container">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}
      <div className="main-content">
        <Header onMenuClick={() => setMenuOpen(true)} />
        <main className="content-area">
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

export default Layout;
