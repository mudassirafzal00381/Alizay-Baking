// Shown until the browser has read the cart or the account: the outline of a form, as high as
// the screen, so that nothing jumps when the real one arrives
const Waiting = ({ children }) => (
  <div className="waiting">
    <p role="status">{children}</p>
    <div className="bones" aria-hidden="true">{[1, 2, 3, 4].map((line) => <span key={line} />)}</div>
  </div>
);
export default Waiting;
