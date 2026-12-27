// "Report" under a review in the app. Anybody who can read a review may report it, also without
// a login. A report hides nothing by itself: otherwise a rival could empty the page. Staff decide.
const MOST = 50; // more reports of one review tell nothing new

const createReviewApi = ({ db, FieldValue, HttpsError }) => {
  const reportReview = async (data) => {
    const { reviewId } = data || {};
    if (typeof reviewId !== 'string' || !/^[\w-]{1,100}$/.test(reviewId)) throw new HttpsError('invalid-argument', 'This review could not be found.');
    const ref = db.collection('reviews').doc(reviewId);
    return db.runTransaction(async (tx) => {
      const saved = await tx.get(ref);
      // The same answer for a review that is hidden or gone: nobody learns what is waiting
      if (!saved.exists || saved.data().isApproved !== true) return { reported: true };
      const reports = saved.data().reports || 0;
      if (reports >= MOST) return { reported: true };
      tx.update(ref, { reports: reports + 1, reportedAt: FieldValue.serverTimestamp() });
      if (reports === 0) {
        tx.create(db.collection('notifications').doc(), {
          userId: 'admin',
          title: 'A review was reported',
          body: 'Somebody finds a review in the app not right. Please look at it under Reviews.',
          type: 'review_report',
          isRead: false,
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      return { reported: true };
    });
  };
  return { reportReview };
};

module.exports = { createReviewApi };
