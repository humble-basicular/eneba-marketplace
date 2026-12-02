import { SortIcon } from '../components/Icons';
import { SORTS, type Sort } from './filters';

/** Native <select> styled like Eneba's sort control: accessible and works on mobile for free. */
export function SortSelect({ value, hasQuery, onChange }: { value: Sort; hasQuery: boolean; onChange: (s: Sort) => void }) {
  // "Relevance" only makes sense when there is a search term.
  const options = SORTS.filter((s) => s.value !== 'relevance' || hasQuery);
  return (
    <label className="sort">
      <SortIcon className="sort__icon" />
      <span className="sr-only">Sort by</span>
      <select className="sort__select" value={value} onChange={(e) => onChange(e.target.value as Sort)}>
        {options.map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
    </label>
  );
}
