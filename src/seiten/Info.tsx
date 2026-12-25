import { Verweis } from '../teile/Verweis';

export function Info({ seite }: { seite: 'info' | 'impressum' | 'datenschutz' }) {
  if (seite !== 'info') return <article><h1>{seite === 'impressum' ? 'Impressum' : 'Datenschutz'}</h1></article>;
  return (
    <article className="text">
      <h1>Info</h1>
      <p><Verweis href="/impressum">Impressum</Verweis></p>
    </article>
  );
}
