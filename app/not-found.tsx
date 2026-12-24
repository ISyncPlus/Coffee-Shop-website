import Link from 'next/link';

export default function NotFound() {
  return <main className="wrap" style={{ minHeight: '100svh', display: 'grid', alignContent: 'center', justifyItems: 'start', color: 'var(--head)' }}>
    <h1 style={{ font: '800 clamp(52px,9vw,150px)/.9 var(--display)', textTransform: 'uppercase' }}>Wrong gate.</h1>
    <p style={{ marginTop: 24, fontSize: 19, fontWeight: 500 }}>There’s no page here. The coffee is this way.</p>
    <Link className="btn" href="/" style={{ marginTop: 28 }}>Go to the shop</Link>
  </main>;
}
