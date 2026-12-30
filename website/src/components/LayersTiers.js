// Layers are inside a cake, tiers are cakes on top of each other. Two small drawings say it faster.
const LayersTiers = () => (
  <ul className="explain">
    <li>
      <svg viewBox="0 0 160 120" aria-hidden="true">
        <rect x="20" y="22" width="120" height="82" rx="8" fill="#f58fb0" />
        {[30, 54, 78].map((y) => <rect key={y} x="28" y={y} width="104" height="18" fill="#ffe2ad" />)}
        {[48, 72].map((y) => <rect key={y} x="28" y={y} width="104" height="6" fill="#fffaf4" />)}
        <rect x="8" y="104" width="144" height="8" rx="4" fill="#1b5f8f" />
      </svg>
      <p><b>Layers</b> are inside: sponge, cream, sponge. This cake has 3 layers.</p>
    </li>
    <li>
      <svg viewBox="0 0 160 120" aria-hidden="true">
        <rect x="52" y="18" width="56" height="42" rx="6" fill="#f58fb0" />
        <rect x="24" y="60" width="112" height="44" rx="6" fill="#d9688f" />
        <rect x="8" y="104" width="144" height="8" rx="4" fill="#1b5f8f" />
      </svg>
      <p><b>Tiers</b> stand on top of each other. This cake has 2 tiers.</p>
    </li>
  </ul>
);
export default LayersTiers;
