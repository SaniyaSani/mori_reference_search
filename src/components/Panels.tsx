'use client';
import { useEffect, useState } from 'react';
import type { CategoryId, Colour, Filters, ImageKind, Mood, RefImage, Region, Scale, Season } from '@/lib/types';
import { CATEGORIES, SEED_BY_ID } from '@/lib/engine/vocab';
import type { StoreApi } from './store';

export function CategoryBar({ selected, onChange }: { selected: CategoryId[]; onChange: (c: CategoryId[]) => void }) {
  const toggle = (id: CategoryId) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div className="cats" role="group" aria-label="Categories">
      <button className={`cat${selected.length ? '' : ' on'}`} onClick={() => onChange([])} aria-pressed={!selected.length}>Everything</button>
      {CATEGORIES.map((c) => (
        <button key={c.id} className={`cat${selected.includes(c.id) ? ' on' : ''}`} onClick={() => toggle(c.id)} aria-pressed={selected.includes(c.id)}>
          {c.label} <span lang="ja" aria-hidden="true">{c.ja}</span>
        </button>
      ))}
    </div>
  );
}

const MOODS: Mood[] = ['peaceful', 'mysterious', 'melancholic', 'whimsical', 'eerie', 'nostalgic'];
const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];
const COLOURS: [Colour, string][] = [['green', '#6b7c45'], ['brown', '#7a5a3c'], ['ochre', '#c49a3f'], ['grey', '#8d8d86'], ['white', '#f4f1ea'], ['red', '#a4453a'], ['blue', '#4f6f8f'], ['black', '#2b2a26'], ['pink', '#d49aa0']];
const SCALES: [Scale, string][] = [['macro', 'Macro detail'], ['subject', 'Full subject'], ['env', 'Environmental view']];
const KINDS: [ImageKind, string][] = [['photo', 'Real photography'], ['illustration', 'Historical illustration']];
const CX: [1 | 2 | 3, string][] = [[1, 'Simple shapes'], [2, 'Balanced'], [3, 'Intricate']];
const REGIONS: [Region, string][] = [['japan', 'Japan'], ['europe', 'Europe'], ['asia', 'Asia'], ['north-america', 'North America'], ['south-america', 'South America'], ['africa', 'Africa'], ['oceania', 'Oceania']];
export const unusualLabel = (v: number) => v < 20 ? 'Familiar nature' : v < 45 ? 'A little off the path' : v < 70 ? 'Overlooked things' : v < 90 ? 'Obscure organisms' : 'Extremely obscure & experimental';

function Group<T extends string | number>({ title, options, value, onPick, swatch }: { title: string; options: [T, string][]; value?: T; onPick: (v?: T) => void; swatch?: boolean }) {
  return (
    <fieldset className="fgroup">
      <legend>{title}</legend>
      <div className="chips">
        {options.map(([v, label]) => (
          <button key={String(v)} type="button" className={`chip${value === v ? ' on' : ''}${swatch ? ' chip-colour' : ''}`} aria-pressed={value === v} onClick={() => onPick(value === v ? undefined : v)}>
            {swatch && <i style={{ background: label }} />}{swatch ? String(v) : label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function FiltersDrawer({ store, open, onClose }: { store: StoreApi; open: boolean; onClose: () => void }) {
  const { s, actions } = store;
  const f = s.filters;
  const set = (patch: Partial<Filters>) => actions.setFilters({ ...f, ...patch });
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);
  if (!open) return null;
  const count = ['mood', 'season', 'colour', 'scale', 'kind', 'complexity', 'region'].filter((k) => (f as any)[k] != null).length;
  return (
    <div className="drawer-wrap" onClick={onClose}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filters">
        <header>
          <h2>Tune the search</h2>
          <button className="link" onClick={onClose}>Done</button>
        </header>

        <fieldset className="fgroup">
          <legend>Unusualness</legend>
          <input type="range" min={0} max={100} step={5} value={f.unusual} onChange={(e) => set({ unusual: Number(e.target.value) })} aria-label="Unusualness" aria-valuetext={unusualLabel(f.unusual)} />
          <div className="range-ends"><span>familiar</span><strong>{unusualLabel(f.unusual)}</strong><span>obscure</span></div>
        </fieldset>

        <Group title="Mood" options={MOODS.map((m) => [m, m] as [Mood, string])} value={f.mood} onPick={(mood) => set({ mood })} />
        <Group title="Season" options={SEASONS.map((m) => [m, m] as [Season, string])} value={f.season} onPick={(season) => set({ season })} />
        <Group title="Colour leaning" options={COLOURS} value={f.colour} onPick={(colour) => set({ colour })} swatch />
        <Group title="View" options={SCALES} value={f.scale} onPick={(scale) => set({ scale })} />
        <Group title="Medium" options={KINDS} value={f.kind} onPick={(kind) => set({ kind })} />
        <Group title="Drawing complexity" options={CX} value={f.complexity} onPick={(complexity) => set({ complexity })} />
        <Group title="Region" options={REGIONS} value={f.region} onPick={(region) => set({ region })} />

        <fieldset className="fgroup">
          <legend>Viewing</legend>
          <div className="chips" style={{ marginBottom: 12 }}>
            {(['auto', 'light', 'dark'] as const).map((t) => (
              <button key={t} type="button" className={`chip${s.theme === t ? ' on' : ''}`} aria-pressed={s.theme === t} onClick={() => actions.setTheme(t)}>{t === 'auto' ? 'Follow device' : `${t} mode`}</button>
            ))}
          </div>
          <label className="switch"><input type="checkbox" checked={s.grayscale} onChange={actions.toggleGray} /> Grayscale — study light and shadow</label>
        </fieldset>

        <footer>
          <button className="link" disabled={!count} onClick={() => actions.setFilters({ unusual: f.unusual })}>Clear {count || ''} filter{count === 1 ? '' : 's'}</button>
          <button className="link" onClick={actions.forgetHistory} title="MORI avoids repeating what it has shown you. This resets that memory.">Forget what I have seen</button>
        </footer>
        <p className="muted small">Colour, mood and complexity steer which subjects and search words are chosen; they are matched on metadata, not on pixels.</p>
      </aside>
    </div>
  );
}

export interface ChallengeData { date: string; title: string; prompt: string; images: RefImage[] }
export function ChallengeCard({ store, onOpen }: { store: StoreApi; onOpen: (img: RefImage, list: RefImage[]) => void }) {
  const [c, setC] = useState<ChallengeData | null>(null);
  const [failed, setFailed] = useState(false);
  const open = store.s.challengeOpen;
  useEffect(() => {
    const d = new Date();
    const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    fetch(`/api/challenge?date=${local}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(setC).catch(() => setFailed(true));
  }, []);
  if (failed) return null;
  return (
    <section className={`challenge${open ? '' : ' closed'}`} aria-label="Daily drawing challenge">
      <button className="challenge-head" onClick={() => store.actions.setChallengeOpen(!open)} aria-expanded={open}>
        <span className="eyebrow">Daily drawing challenge{c ? ` · ${new Date(c.date + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}` : ''}</span>
        <span aria-hidden="true">{open ? '–' : '+'}</span>
      </button>
      {open && (c ? (
        <div className="challenge-body">
          <p className="challenge-prompt">{c.prompt}</p>
          <div className="challenge-refs">
            {c.images.map((i) => (
              <button key={i.id} onClick={() => onOpen(i, c.images)} aria-label={`Open reference: ${i.title}`}>
                <img className="ref" src={i.thumb} alt={i.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { const b = e.currentTarget.parentElement; if (b) b.style.display = 'none'; }} />
              </button>
            ))}
          </div>
        </div>
      ) : <p className="muted challenge-body">Choosing today’s subject…</p>)}
    </section>
  );
}

export function HiddenList({ store }: { store: StoreApi }) {
  const { s, actions } = store;
  if (!s.hiddenSeeds.length && !s.hiddenTaxa.length) return <p className="muted">Nothing is hidden. Use “Hide” on any image to stop seeing a subject or species.</p>;
  return (
    <ul className="hidden-list">
      {s.hiddenSeeds.map((id) => <li key={id}>{SEED_BY_ID[id]?.label ?? id} <button className="link" onClick={() => actions.unhide('seed', id)}>Show again</button></li>)}
      {s.hiddenTaxa.map((t) => <li key={t}><em>{t}</em> <button className="link" onClick={() => actions.unhide('taxon', t)}>Show again</button></li>)}
    </ul>
  );
}
