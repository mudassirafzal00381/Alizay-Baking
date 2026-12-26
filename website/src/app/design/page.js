import Link from 'next/link';

const Choose = () => (
  <main style={{ maxWidth: 560, margin: '0 auto', padding: '48px 20px', font: '17px/1.6 system-ui, sans-serif' }}>
    <h1 style={{ fontSize: 32, lineHeight: 1.15, marginBottom: 16 }}>Alizay Baking website ke do design</h1>
    <p style={{ marginBottom: 24 }}>Dono ko phone par khol kar dekhein aur jo pasand aaye bata dein.</p>
    <ul style={{ display: 'grid', gap: 12 }}>
      {[['a', 'Design A: Phool', 'Bari tasveer pehle'], ['b', 'Design B: Counter', 'Menu aur order pehle']].map(([id, name, text]) => (
        <li key={id}><Link href={`/design/${id}`} style={{ display: 'block', padding: 20, borderRadius: 14, background: id === 'a' ? 'var(--rose-pale)' : 'var(--peach)', textDecoration: 'none' }}><b>{name}</b><br />{text}</Link></li>
      ))}
    </ul>
  </main>
);
export default Choose;
