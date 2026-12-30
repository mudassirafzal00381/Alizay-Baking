import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  CakeSlice, 
  ListOrdered, 
  Wand2, 
  Users, 
  MessageSquare, 
  Star, 
  Camera,
  Settings,
  Tags,
  Zap,
  Archive,
  Bell,
  Wrench,
  LogOut,
  Wallet
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase/config';
import { OWNER_PATHS, useAccess } from '../context/access';
import logo from '../assets/logo.png';
import './Sidebar.css';

const Sidebar = ({ open = false, onNavigate }) => {
  const { user, profile, isOwner } = useAccess();
  const name = profile?.name || user?.email || 'Admin';

  const menuItems = [
    { name: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/' },
    { name: 'Products', icon: <CakeSlice size={20} />, path: '/products' },
    { name: 'Categories', icon: <Tags size={20} />, path: '/categories' },
    { name: 'Occasions', icon: <Zap size={20} />, path: '/quick-actions' },
    { name: 'Inventory', icon: <Archive size={20} />, path: '/inventory' },
    { name: 'Orders', icon: <ListOrdered size={20} />, path: '/orders' },
    { name: 'Custom Orders', icon: <Wand2 size={20} />, path: '/custom-orders' },
    { name: 'Payments', icon: <Wallet size={20} />, path: '/payments' },
    { name: 'Users', icon: <Users size={20} />, path: '/users' },
    { name: 'Messages', icon: <MessageSquare size={20} />, path: '/messages' },
    { name: 'Reviews', icon: <Star size={20} />, path: '/reviews' },
    { name: 'Our Work', icon: <Camera size={20} />, path: '/our-work' },
    { name: 'Notifications', icon: <Bell size={20} />, path: '/notifications' },
    { name: 'Builder Options', icon: <Wrench size={20} />, path: '/builder-options' },
    { name: 'Settings', icon: <Settings size={20} />, path: '/settings' },
  ].filter(item => isOwner || !OWNER_PATHS.includes(item.path));

  return (
    <aside className={`sidebar glass-panel ${open ? 'open' : ''}`}>
      <div className="sidebar-header">
        <div className="logo-container">
          <img src={logo} alt="Alizay Baking Logo" className="logo-image" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '50%', overflow: 'hidden', marginRight: '10px' }} />
          <span className="logo-text">Alizay Baking</span>
        </div>
      </div>
      
      <nav className="sidebar-nav">
        <ul className="nav-list">
          {menuItems.map((item) => (
            <li key={item.name} className="nav-item">
              <NavLink 
                to={item.path}
                onClick={onNavigate}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {item.icon}
                <span className="nav-text">{item.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      
      <div className="sidebar-footer">
        <div className="admin-info">
          <div className="admin-avatar">{name.charAt(0).toUpperCase()}</div>
          <div className="admin-details">
            <span className="admin-name">{name}</span>
            <span className="admin-role">{isOwner ? 'Owner' : 'Staff'}</span>
          </div>
          <button className="sidebar-logout" title="Sign out" aria-label="Sign out" onClick={() => signOut(auth)}>
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
