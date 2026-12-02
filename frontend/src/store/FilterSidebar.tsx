import { useState, type ReactNode } from 'react';
import type { Facet, FacetKey, ProductListResponse } from '../api/types';
import { ChevronDown, ChevronUp } from '../components/Icons';
import { centsToEuros, eurosToCents } from '../lib/money';
import { toggleValue, type StoreFilters } from './filters';

const FACET_TITLES: [FacetKey, string][] = [
  ['type', 'Product type'],
  ['platform', 'Platform'],
  ['genre', 'Genres'],
  ['region', 'Regions'],
];
const VISIBLE = 5; // facet values shown before "N more"

type Props = { filters: StoreFilters; data: ProductListResponse | undefined; onChange: (patch: Partial<StoreFilters>) => void };

export function FilterSidebar({ filters, data, onChange }: Props) {
  return (
    <div className="filters">
      <Section title="Price range (EUR)">
        <PriceRange
          key={`${filters.minPrice}-${filters.maxPrice}`}
          min={filters.minPrice}
          max={filters.maxPrice}
          placeholder={data?.priceRange}
          onApply={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })}
        />
        <label className="check">
          <input type="checkbox" checked={filters.inStock} onChange={(e) => onChange({ inStock: e.target.checked })} />
          <span className="check__label">In stock only</span>
        </label>
      </Section>
      {FACET_TITLES.map(([key, title]) => (
        <Section key={key} title={title}>
          <FacetList
            facetKey={key}
            facets={data?.facets[key] ?? []}
            selected={filters[key]}
            onToggle={(slug) => onChange({ [key]: toggleValue(filters[key], slug) })}
          />
        </Section>
      ))}
    </div>
  );
}

/** Collapsible sidebar section with a chevron, like Eneba's. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="filters__section">
      <h3>
        <button className="filters__head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {title}
          {open ? <ChevronUp /> : <ChevronDown />}
        </button>
      </h3>
      {open && <div className="filters__body">{children}</div>}
    </section>
  );
}

function FacetList({ facetKey, facets, selected, onToggle }: { facetKey: FacetKey; facets: Facet[]; selected: string[]; onToggle: (slug: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  // Selected values stay visible even if they are beyond the first five.
  const visible = expanded ? facets : facets.filter((f, i) => i < VISIBLE || selected.includes(f.slug));
  const hidden = facets.length - visible.length;

  if (facets.length === 0) return <p className="muted filters__none">No options</p>;
  return (
    <>
      <ul>
        {visible.map((f) => (
          <li key={f.slug}>
            <label className="check">
              <input
                type="checkbox"
                name={facetKey}
                value={f.slug}
                checked={selected.includes(f.slug)}
                onChange={() => onToggle(f.slug)}
                // A zero-count option would give an empty page, unless it is already ticked.
                disabled={f.count === 0 && !selected.includes(f.slug)}
              />
              <span className="check__label">{f.name}</span>
              <span className="check__count">{f.count}</span>
            </label>
          </li>
        ))}
      </ul>
      {(hidden > 0 || expanded) && facets.length > VISIBLE && (
        <button className="link-accent filters__more" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
          {expanded ? 'Show less' : `${hidden} more`} {expanded ? <ChevronUp /> : <ChevronDown />}
        </button>
      )}
    </>
  );
}

/** Two euro inputs; applied on Enter or the button, not per keystroke. URL keeps cents. */
function PriceRange({ min, max, placeholder, onApply }: {
  min: number | null; max: number | null;
  placeholder?: { minCents: number; maxCents: number };
  onApply: (min: number | null, max: number | null) => void;
}) {
  const [lo, setLo] = useState(min !== null ? centsToEuros(min) : '');
  const [hi, setHi] = useState(max !== null ? centsToEuros(max) : '');
  const loC = eurosToCents(lo);
  const hiC = eurosToCents(hi);
  const invalid = (lo !== '' && loC === null) || (hi !== '' && hiC === null) || (loC !== null && hiC !== null && loC > hiC);

  return (
    <form
      className="price-range"
      onSubmit={(e) => {
        e.preventDefault();
        if (!invalid) onApply(loC, hiC);
      }}
    >
      <div className="price-range__row">
        <label className="sr-only" htmlFor="price-min">Minimum price in euros</label>
        <input id="price-min" className="input" inputMode="decimal" value={lo} onChange={(e) => setLo(e.target.value)}
          placeholder={placeholder ? centsToEuros(placeholder.minCents) : 'Min'} aria-invalid={invalid} />
        <span aria-hidden="true">-</span>
        <label className="sr-only" htmlFor="price-max">Maximum price in euros</label>
        <input id="price-max" className="input" inputMode="decimal" value={hi} onChange={(e) => setHi(e.target.value)}
          placeholder={placeholder ? centsToEuros(placeholder.maxCents) : 'Max'} aria-invalid={invalid} />
      </div>
      {invalid && <p className="field-error">Enter a valid range, min ≤ max.</p>}
      <button type="submit" className="btn btn--outline btn--block" disabled={invalid}>Apply</button>
    </form>
  );
}
