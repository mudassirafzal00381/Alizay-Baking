import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { collection, getDocs, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useSaveMutation } from '../utils/useSaveMutation';
import AddReview from '../components/AddReview';
import { useAccess } from '../context/access';
import { isRealReview } from '../../customer-app/src/utils/ourWork.js';
import { Star, CheckCircle, XCircle, Loader2 } from 'lucide-react';

const fetchReviews = async () => {
  const querySnapshot = await getDocs(collection(db, 'reviews'));
  // Reported reviews first
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (b.reports || 0) - (a.reports || 0));
};

// The customer app shows a review when `isApproved` is true; older reviews have no `status`
const getStatus = (review) => review.status || (review.isApproved ? 'Approved' : 'Pending');

const updateReviewStatus = async ({ reviewId, status, reports }) => {
  const reviewRef = doc(db, 'reviews', reviewId);
  await updateDoc(reviewRef, { 
    status, 
    isApproved: status === 'Approved',
    ...(reports > 0 ? { reports: 0 } : {}), // looked at
  });
};

const Reviews = () => {
  const queryClient = useQueryClient();
  const { isOwner } = useAccess();
  const [adding, setAdding] = useState(false);

  const { data: reviews = [], isLoading, isError } = useQuery({
    queryKey: ['reviews'],
    queryFn: fetchReviews
  });

  const mutation = useSaveMutation({
    mutationFn: updateReviewStatus,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reviews'] }),
    onError: (error) => {
      console.error('Error updating review:', error);
      alert('Failed to update the review. Please try again.');
    }
  });

  const handleStatus = (review, newStatus) => {
    mutation.mutate({ reviewId: review.id, status: newStatus, reports: review.reports });
  };

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.75rem' }}>Reviews & Ratings</h1>
        <p style={{ color: 'var(--color-text-muted)' }}>Moderate customer reviews for your products.</p>
        {isOwner && <button className="btn btn-primary" onClick={() => setAdding(true)}>Add a Review from Google or WhatsApp</button>}
      </div>
      {adding && <AddReview onClose={() => setAdding(false)} onSaved={() => { setAdding(false); queryClient.invalidateQueries({ queryKey: ['reviews'] }); }} />}
      <div className="glass" style={{ padding: '1rem', overflowX: 'auto' }}>
        {isLoading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loader2 className="animate-spin" size={40} color="var(--color-primary)" />
          </div>
        ) : isError ? (
           <div style={{ padding: '2rem', textAlign: 'center', color: '#ef4444' }}>
             Failed to load reviews from database.
           </div>
        ) : (
          <table className="custom-table" style={{ minWidth: '800px' }}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Product</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((rev, i) => (
                <tr key={rev.id || i}>
                  <td style={{ fontWeight: '600' }}>{rev.userName || 'Guest'}</td>
                  <td>{rev.productName || (rev.addedBy ? [`From ${rev.source}`, rev.occasion].filter(Boolean).join(', ') : 'Unknown Product')}</td>
                  <td>
                    {rev.addedBy && !rev.rating ? 'No stars given' : <div style={{ display: 'flex', color: '#f59e0b' }}>
                      {[...Array(5)].map((_, index) => (
                        <Star key={index} size={16} fill={index < (rev.rating || 0) ? 'currentColor' : 'none'} />
                      ))}
                    </div>}
                  </td>
                  <td style={{ maxWidth: '300px', fontStyle: 'italic', color: 'var(--color-text-muted)' }}>{rev.comment ? `"${rev.comment}"` : 'No comment'}{rev.addedBy && rev.image && <img src={rev.image} alt={`Photo from ${rev.userName}`} style={{ display: 'block', width: '80px', height: '80px', objectFit: 'cover', borderRadius: '8px', marginTop: '6px' }} />}</td>
                  <td>
                    <span style={{ 
                      padding: '4px 8px', borderRadius: '4px', fontSize: '0.85rem',
                      background: getStatus(rev) === 'Approved' ? 'rgba(34,197,94,0.1)' : getStatus(rev) === 'Rejected' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                      color: getStatus(rev) === 'Approved' ? '#15803d' : getStatus(rev) === 'Rejected' ? '#b91c1c' : '#b45309'
                    }}>
                      {getStatus(rev)}
                    </span>
                    {!isRealReview(rev) && <div style={{ marginTop: '6px', fontSize: '0.85rem' }}>Sample, never on the website</div>}
                    {rev.reports > 0 && <div style={{ marginTop: '6px', color: '#b91c1c', fontSize: '0.85rem', fontWeight: 600 }}>🚩 Reported by {rev.reports}</div>}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        title={rev.reports > 0 ? 'Keep this review' : 'Approve Review'}
                        disabled={mutation.isPending || (getStatus(rev) === 'Approved' && !rev.reports)}
                        onClick={() => handleStatus(rev, 'Approved')} 
                        style={{ background: 'none', border: 'none', color: '#15803d', cursor: 'pointer', opacity: getStatus(rev) === 'Approved' && !rev.reports ? 0.3 : 1 }}
                      >
                        <CheckCircle size={20}/>
                      </button>
                      <button 
                        title="Reject Review"
                        disabled={mutation.isPending || getStatus(rev) === 'Rejected'}
                        onClick={() => handleStatus(rev, 'Rejected')} 
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', opacity: getStatus(rev) === 'Rejected' ? 0.3 : 1 }}
                      >
                        <XCircle size={20}/>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {reviews.length === 0 && (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
                    No reviews found.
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

export default Reviews;
