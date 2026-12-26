'use client';
// Shown when even the menu could not be loaded, so it needs nothing from the database
const Problem = () => (
  <html lang="en-PK"><body style={{ fontFamily: 'system-ui, sans-serif', padding: '12vh 6vw', color: '#1f1b1a' }}>
    <h1>Alizay Baking</h1><p>The website cannot be opened at the moment. Please try again in a few minutes.</p>
    <p><a href="">Try again</a></p>
  </body></html>
);
export default Problem;
