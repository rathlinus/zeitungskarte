import { useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gehe } from '../router';
import { index, suche, type Fund } from '../suche';
import type { Ortsdaten, Schuldaten, Zeitungsdaten } from '../typen';
import { Icon } from './Icon';

type Props = { zeitungen: Zeitungsdaten | null; orte: Ortsdaten | null; schulen: Schuldaten | null; platzhalter: string; onBenutzt: () => void; onOrt?: (i: number) => void };

export function Suchfeld({ zeitungen, orte, schulen, platzhalter, onBenutzt, onOrt }: Props) {
  const [text, setText] = useState('');
  const [offen, setOffen] = useState(false);
  const [benutzt, setBenutzt] = useState(false);
  const [aktiv, setAktiv] = useState(0);
  const id = useId();
  const feld = useRef<HTMLInputElement>(null);
  const liste = useMemo(() => (benutzt ? index(zeitungen, orte, schulen) : []), [benutzt, zeitungen, orte, schulen]);
  const q = useDeferredValue(text);
  const funde = useMemo(() => suche(liste, q), [liste, q]);
  useEffect(() => setAktiv(0), [q]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target as HTMLElement).closest('input, textarea')) { e.preventDefault(); feld.current?.focus(); }
    };
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, []);
  const nimm = (f: Fund | undefined) => {
    if (!f) return;
    if (f.ort !== undefined && onOrt) onOrt(f.ort);
    else gehe(f.pfad);
    setText('');
    setOffen(false);
    feld.current?.blur();
  };
  const zeige = offen && text.trim() !== '';
  const waehle = (i: number) => {
    setAktiv(i);
    document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' });
  };
  // The results end at the edge of what is visible, which on a phone is above the keyboard.
  const treffer = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const v = window.visualViewport;
    if (!zeige || !v) return;
    const h = () => { const l = treffer.current!; l.style.maxHeight = `${v.offsetTop + v.height - l.getBoundingClientRect().top - 8}px`; };
    h();
    v.addEventListener('resize', h);
    return () => v.removeEventListener('resize', h);
  }, [zeige]);
  return (
    <div className="suche" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOffen(false); }}>
      <Icon name="suche" />
      <input
        ref={feld} type="search" value={text} placeholder={platzhalter} aria-label={platzhalter} autoComplete="off" spellCheck={false}
        role="combobox" aria-expanded={zeige} aria-controls={id} aria-activedescendant={zeige && funde.length ? `${id}-${aktiv}` : undefined}
        onFocus={() => { setOffen(true); setBenutzt(true); onBenutzt(); }}
        onChange={(e) => { setText(e.target.value); setOffen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); waehle(Math.min(aktiv + 1, funde.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); waehle(Math.max(aktiv - 1, 0)); }
          else if (e.key === 'Enter') nimm(funde[aktiv]);
          else if (e.key === 'Escape') { setText(''); feld.current?.blur(); }
        }}
      />
      {zeige && (
        <ul id={id} ref={treffer} role="listbox" className="funde">
          {funde.map((f, i) => (
            <li key={f.pfad} id={`${id}-${i}`} role="option" aria-selected={i === aktiv} onPointerMove={(e) => { if (e.movementX || e.movementY) setAktiv(i); }} onMouseDown={(e) => { e.preventDefault(); nimm(f); }}>
              <b>{f.text}</b> <span>{f.zusatz}</span>
            </li>
          ))}
          {!funde.length && liste.length > 0 && <li className="nichts">Nichts gefunden für „{text.trim()}“</li>}
        </ul>
      )}
    </div>
  );
}
