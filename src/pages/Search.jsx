import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAccess } from '../context/access';
import SourceBadge, { NewBadge } from '../components/SourceBadge';
import { isNewOrder, orderCode, statusLabel } from '../utils/orderStatus';
import { Search as SearchIcon, Package, ShoppingBag, User, Loader2 } from 'lucide-react';

const read = async (name) => {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
};

// Staff cannot open the product and user pages, so they only search orders
const fetchAllData = async (isOwner) => {
  const [orders, products, users] = await Promise.all([
    read('orders'),
    isOwner ? read('products') : [],
    isOwner ? read('users') : []
  ]);
  return { orders, products, users };
};

const findMatches = (data, term) => {
  const q = term.toLowerCase().trim().replace(/^#/, '');
  if (!data || !q) return { orders: [], products: [], users: [] };
  const has = (...values) => values.some(value => String(value ?? '').toLowerCase().includes(q));
  return {
    orders: data.orders.filter(o => has(o.id, o.orderNumber, o.userName, o.userPhone, o.shippingAddress?.phone)),
    products: data.products.filter(p => has(p.name, p.category)),
    users: data.users.filter(u => has(u.name, u.email, u.phone))
  };
};

const Search = () => {
  const [searchParams] = useSearchParams();
  const queryParam = searchParams.get('q') || '';
  const navigate = useNavigate();

  const { isOwner } = useAccess();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['global_search', isOwner],
    queryFn: () => fetchAllData(isOwner)
  });

  const results = findMatches(data, queryParam);

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
        <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="glass" style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
        The search could not be loaded. Please try again.
      </div>
    );
  }

  const totalResults = results.orders.length + results.products.length + results.users.length;

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '3rem' }}>
      <div className="page-header" style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 'bold' }}>Search Results</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>
          {totalResults} results found for "<strong style={{color: 'var(--color-primary)'}}>{queryParam}</strong>"
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
        
        {/* Orders */}
        {results.orders.length > 0 && (
          <div className="glass" style={{ padding: '1.5rem', borderRadius: '12px' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShoppingBag size={20} color="var(--color-primary)" /> Orders ({results.orders.length})
            </h2>
            <div style={{ display: 'grid', gap: '10px' }}>
              {results.orders.slice(0, 10).map(order => (
                <div key={order.id} style={{ padding: '1rem', background: 'rgba(255,255,255,0.5)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => navigate(`/orders?search=${order.id}`)}>
                  <div>
                    <strong>#{orderCode(order)}</strong> - {order.userName || 'Guest'} <SourceBadge order={order} /> {isNewOrder(order) && <NewBadge />}
                  </div>
                  <span className="badge badge-primary">{statusLabel(order.status)}</span>
                </div>
              ))}
              {results.orders.length > 10 && <div style={{textAlign: 'center', fontSize: '0.8rem', color: '#64748b'}}>...and {results.orders.length - 10} more. Go to Orders page.</div>}
            </div>
          </div>
        )}

        {/* Products */}
        {results.products.length > 0 && (
          <div className="glass" style={{ padding: '1.5rem', borderRadius: '12px' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Package size={20} color="var(--color-primary)" /> Products ({results.products.length})
            </h2>
            <div style={{ display: 'grid', gap: '10px' }}>
              {results.products.slice(0, 10).map(product => (
                <div key={product.id} style={{ padding: '1rem', background: 'rgba(255,255,255,0.5)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => navigate(`/products?search=${encodeURIComponent(product.name || '')}`)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    {product.image && <img src={product.image} alt="" style={{ width: '40px', height: '40px', borderRadius: '6px', objectFit: 'cover' }} />}
                    <strong>{product.name}</strong>
                  </div>
                  <span style={{ color: 'var(--color-text-muted)' }}>{product.category}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Users */}
        {results.users.length > 0 && (
          <div className="glass" style={{ padding: '1.5rem', borderRadius: '12px' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={20} color="var(--color-primary)" /> Users ({results.users.length})
            </h2>
            <div style={{ display: 'grid', gap: '10px' }}>
              {results.users.slice(0, 10).map(user => (
                <div key={user.id} style={{ padding: '1rem', background: 'rgba(255,255,255,0.5)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => navigate(`/users?search=${encodeURIComponent(user.name || user.email || '')}`)}>
                  <div>
                    <strong>{user.name || 'No Name'}</strong> - {user.phone || 'No Phone'}
                  </div>
                  <span style={{ color: 'var(--color-text-muted)' }}>{user.email || 'No Email'}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {totalResults === 0 && queryParam && (
          <div className="glass" style={{ padding: '3rem', textAlign: 'center', borderRadius: '12px' }}>
            <SearchIcon size={40} color="var(--color-text-muted)" style={{ marginBottom: '1rem' }} />
            <h3 style={{ margin: 0, color: 'var(--color-text-main)' }}>No results found</h3>
            <p style={{ color: 'var(--color-text-muted)' }}>Try searching for a different term.</p>
          </div>
        )}

      </div>
    </div>
  );
};

export default Search;
