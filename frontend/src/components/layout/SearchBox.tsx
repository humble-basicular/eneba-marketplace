import { useQuery } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogApi } from '../../api/endpoints';
import { displayTitle } from '../../api/types';
import { formatMoney } from '../../lib/money';
import { useDebounce } from '../../lib/useDebounce';
import { SearchIcon } from '../Icons';
import { Cover } from '../Cover';

/**
 * Header search with autocomplete (WAI-ARIA combobox pattern).
 * Typing is debounced 200 ms so we call GET /api/search once per pause, not per key.
 * Keyboard: ↓/↑ move through suggestions, Enter opens the highlighted product
 * (or the full results page when nothing is highlighted), Esc closes the list.
 */
export function SearchBox({ autoFocus = false, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const navigate = useNavigate();
  const listId = useId();
  const wrapRef = useRef<HTMLFormElement>(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1); // -1 = nothing highlighted
  const q = useDebounce(text.trim(), 200);

  const { data, isFetching } = useQuery({
    queryKey: ['search', q],
    queryFn: ({ signal }) => catalogApi.search(q, signal),
    enabled: q.length >= 2, // contract: shorter queries return nothing anyway
    staleTime: 60_000,
  });
  const items = q.length >= 2 ? data?.items ?? [] : [];

  // New results → reset the highlight so Enter doesn't open a stale row.
  useEffect(() => {
    setActive(-1);
  }, [q]);

  // Close when clicking anywhere outside the search box.
  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const finish = (to: string) => {
    setOpen(false);
    setActive(-1);
    navigate(to);
    onDone?.();
  };

  const goToResults = (query: string) => {
    if (!query.trim()) return;
    finish(`/store?q=${encodeURIComponent(query.trim())}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      if (items.length) setActive((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const item = open && active >= 0 ? items[active] : undefined;
      if (item) finish(`/product/${item.slug}`);
      else goToResults(text);
    }
  };

  const showList = open && q.length >= 2 && (items.length > 0 || !isFetching);

  return (
    <form
      ref={wrapRef}
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        goToResults(text);
      }}
    >
      <SearchIcon className="search__icon" />
      <label htmlFor={`${listId}-input`} className="sr-only">Search</label>
      <input
        id={`${listId}-input`}
        className="search__input"
        type="search"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="Search for games, top-ups and more"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-opt-${active}` : undefined}
      />
      {showList && (
        <div className="search__dropdown">
          {data?.didYouMean && (
            <p className="search__dym">
              Did you mean{' '}
              <button type="button" className="link-accent" onClick={() => setText(data.didYouMean ?? '')}>
                {data.didYouMean}
              </button>
              ?
            </p>
          )}
          <ul id={listId} role="listbox" aria-label="Search suggestions">
            {items.map((p, i) => (
              <li
                key={p.id}
                id={`${listId}-opt-${i}`}
                role="option"
                aria-selected={i === active}
                className={'search__opt' + (i === active ? ' is-active' : '')}
                // mousedown (not click) fires before the input blurs
                onMouseDown={(e) => {
                  e.preventDefault();
                  finish(`/product/${p.slug}`);
                }}
                onMouseEnter={() => setActive(i)}
              >
                <Cover product={p} className="search__thumb" />
                <span className="search__name">{displayTitle(p)}</span>
                <span className="search__price">
                  {p.fromPriceCents !== null ? formatMoney(p.fromPriceCents) : 'Sold out'}
                </span>
              </li>
            ))}
          </ul>
          {items.length === 0 && <p className="search__empty">No matches for “{q}”.</p>}
          <Link
            className="search__all"
            to={`/store?q=${encodeURIComponent(q)}`}
            onClick={() => {
              setOpen(false);
              onDone?.();
            }}
          >
            See all results for “{q}”
          </Link>
        </div>
      )}
    </form>
  );
}
