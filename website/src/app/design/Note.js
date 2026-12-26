import Link from 'next/link';

const Note = ({ name, other, href }) => (
  <p style={{ background: '#1f1b1a', color: '#fff', padding: '10px 16px', font: '14px/1.45 system-ui, sans-serif', textAlign: 'center' }}>
    {name}. Namoona: qeematein aur cakes misaal hain, buttons abhi kaam nahi karte. <Link href={href} style={{ color: '#fed387' }}>{other} dekhein</Link>
  </p>
);
export default Note;
