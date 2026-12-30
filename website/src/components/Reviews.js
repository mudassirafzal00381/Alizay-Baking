const longDay = (day) => { const date = new Date(`${day}T12:00:00Z`); return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); };

// Only real ones (getReviews). Without any there is no section, and nothing is claimed.
const Reviews = ({ reviews, rating }) => (reviews.length === 0 ? null : (
  <section className="band reviews">
    <h2>What customers say</h2>
    <p className="stars">{rating.average} out of 5, from {rating.count} {rating.count === 1 ? 'review' : 'reviews'}</p>
    <ul>
      {reviews.slice(0, 6).map((review) => (
        <li key={review.id}>
          <blockquote>{review.comment}</blockquote>
          <p><b>{review.name}</b>, {review.rating} out of 5{longDay(review.day) && <small>{longDay(review.day)}</small>}</p>
        </li>
      ))}
    </ul>
  </section>
));
export default Reviews;
