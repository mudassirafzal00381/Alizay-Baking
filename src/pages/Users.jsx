import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, doc, getDocs, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useSaveMutation } from '../utils/useSaveMutation';
import { Loader2, Search, X } from 'lucide-react';
import { getRole, useAccess } from '../context/access';
import { resetSecondStep } from '../services/security';
import { formatDay } from '../utils/format';

const fetchUsersAndOrderCounts = async () => {
  const [usersSnapshot, ordersSnapshot] = await Promise.all([
    getDocs(collection(db, 'users')),
    getDocs(collection(db, 'orders'))
  ]);
  const orderCounts = {};
  ordersSnapshot.docs.forEach(item => {
    const { userId } = item.data();
    if (userId && userId !== 'guest') orderCounts[userId] = (orderCounts[userId] || 0) + 1;
  });
  return usersSnapshot.docs
    .map(item => ({ id: item.id, ...item.data(), totalOrders: orderCounts[item.id] || 0 }))
    .filter(user => (user.name || user.displayName || '').toLowerCase() !== 'documentation demo');
};

const roleOf = (user) => getRole({ role: user.role }) || 'customer';

const Users = () => {
  const { user: me } = useAccess();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const urlTerm = searchParams.get('search');
  const [searchTerm, setSearchTerm] = useState(urlTerm || '');
  const [lastUrlTerm, setLastUrlTerm] = useState(urlTerm);
  if (urlTerm !== lastUrlTerm) {
    setLastUrlTerm(urlTerm);
    if (urlTerm !== null) setSearchTerm(urlTerm);
  }

  const { data: users = [], isLoading, isError } = useQuery({
    queryKey: ['users'],
    queryFn: fetchUsersAndOrderCounts
  });

  const mutation = useSaveMutation({
    mutationFn: ({ id, changes }) => {
      // An owner who removes their own access could lock everyone out
      if (id === me.uid) throw new Error('You cannot change your own access.');
      if (changes.resetTwoStep) return resetSecondStep(id);
      // Signed, so that the owners can be told who gave the access (functions/team.js)
      return updateDoc(doc(db, 'users', id), { ...changes, accessChangedBy: me.uid, accessChangedAt: serverTimestamp() });
    },
    onError: (error) => {
      console.error('Error updating user:', error);
      alert(error.code && !(error.code === 'functions/failed-precondition') ? 'Failed to update the user. Please try again.' : error.message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['users'] })
  });

  const nameOf = (user) => user.name || user.displayName || user.email || 'this user';

  const changeRole = (user, role) => {
    const question = role === 'customer'
      ? `Remove admin panel access from ${nameOf(user)}?`
      : `Give ${nameOf(user)} ${role} access to the admin panel?`;
    if (window.confirm(question)) mutation.mutate({ id: user.id, changes: { role } });
  };

  const toggleBlocked = (user) => {
    const question = user.isBlocked
      ? `Unblock ${nameOf(user)}?`
      : `Block ${nameOf(user)}? They will be signed out of the app.`;
    if (window.confirm(question)) mutation.mutate({ id: user.id, changes: { isBlocked: !user.isBlocked } });
  };

  const resetTwoStep = (user) => {
    if (window.confirm(`Reset two-step login of ${nameOf(user)}? Only do this when you have spoken to them yourself. They will be signed out everywhere.`)) {
      mutation.mutate({ id: user.id, changes: { resetTwoStep: true } });
    }
  };

  const term = searchTerm.trim().toLowerCase();
  const filteredUsers = users.filter(user =>
    [user.id, user.name, user.displayName, user.email, user.phone].some(value => String(value || '').toLowerCase().includes(term)));

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem' }}>User Management</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>Manage registered customers and staff access.</p>
      </div>

      <div className="glass-panel" style={{ padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '2rem', background: 'rgba(255, 255, 255, 0.4)' }}>
        <div style={{ display: 'flex', alignItems: 'center', background: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)' }}>
          <Search size={18} style={{ color: 'var(--color-text-muted)', marginRight: '0.5rem' }} />
          <input
            type="text"
            placeholder="Search by name, email or phone..."
            style={{ border: 'none', outline: 'none', width: '100%', fontFamily: 'Outfit' }}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm('')} title="Clear search" style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex' }}>
              <X size={16} color="var(--color-text-muted)" />
            </button>
          )}
        </div>
      </div>

      <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
          </div>
        ) : isError ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
            Failed to load users from database.
          </div>
        ) : (
          <table className="custom-table" style={{ minWidth: '1000px' }}>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Total Orders</th>
                <th>Joined Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => {
                const isMe = user.id === me.uid;
                return (
                  <tr key={user.id}>
                    <td>{user.id.slice(0, 8)}</td>
                    <td style={{ fontWeight: '600' }}>
                      {user.name || user.displayName || 'N/A'}{isMe && ' (you)'}
                      {user.isBlocked && <div style={{ color: '#b91c1c', fontSize: '0.75rem' }}>Blocked</div>}
                    </td>
                    <td>{user.email || 'N/A'}</td>
                    <td>{user.phone || 'N/A'}{user.whatsappOffers === true && <div style={{ color: '#0f766e', fontSize: '0.75rem' }}>Wants offers on WhatsApp</div>}</td>
                    <td>
                      <select
                        aria-label={`Role of ${nameOf(user)}`}
                        value={roleOf(user)}
                        disabled={isMe || mutation.isPending}
                        onChange={(e) => changeRole(user, e.target.value)}
                        style={{ padding: '0.3rem 0.5rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--glass-border)' }}
                      >
                        <option value="customer">Customer</option>
                        <option value="staff">Staff</option>
                        <option value="owner">Owner</option>
                      </select>
                    </td>
                    <td>
                      <span style={{ background: 'rgba(59, 130, 246, 0.15)', color: '#1d4ed8', padding: '4px 10px', borderRadius: '12px', fontWeight: 'bold', fontSize: '0.85rem' }}>
                        {user.totalOrders} {user.totalOrders === 1 ? 'Order' : 'Orders'}
                      </span>
                    </td>
                    <td>{formatDay(user.createdAt)}</td>
                    <td>
                      <button
                        className="btn btn-glass"
                        style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem', color: user.isBlocked ? '#15803d' : '#b91c1c' }}
                        disabled={isMe || mutation.isPending}
                        onClick={() => toggleBlocked(user)}
                      >
                        {user.isBlocked ? 'Unblock' : 'Block'}
                      </button>
                      {roleOf(user) !== 'customer' && !isMe && (
                        <button className="btn btn-glass" style={{ padding: '0.25rem 0.75rem', fontSize: '0.85rem', marginTop: '0.25rem' }} disabled={mutation.isPending} title="For somebody who has lost the phone with the codes" onClick={() => resetTwoStep(user)}>
                          Reset 2-Step
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default Users;
