import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { catalogApi } from '../api/endpoints';
import { ErrorBox } from '../components/ErrorBox';
import { CloseIcon, FilterIcon, SearchIcon } from '../components/Icons';
import { ProductCard, ProductCardSkeleton } from '../components/ProductCard';
import { FilterSidebar } from './FilterSidebar';
import { activeFilterCount, filtersToApiQuery, filtersToParams, parseFilters, PER_PAGE, updateFilters, type StoreFilters } from './filters';
import { Pagination } from './Pagination';
import { SortSelect } from './SortSelect';

export function StorePage() {
  const [params, setParams] = useSearchParams();
  const filters = parseFilters(params);
  const apiQuery = filtersToApiQuery(filters);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // The query key is the normalised API query, so equal filters share one cache entry.
  // keepPreviousData keeps the old grid on screen while the next page/filter loads.
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['products', apiQuery],
    queryFn: ({ signal }) => catalogApi.list(apiQuery, signal),
    placeholderData: keepPreviousData,
  });

  // Every change goes through the URL (push → back button undoes it).
  const apply = (patch: Partial<StoreFilters>) => setParams(filtersToParams(updateFilters(filters, patch)));

  // Scroll to the top when the page number changes.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [filters.page]);

  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const nActive = activeFilterCount(filters);

  return (
    <div className="container page store">
      <h1 className="page-title">
        {filters.q ? <>Results for “{filters.q}”</> : 'Games, Gift Cards, Top-Ups & More | Best Deals'}
      </h1>

      <div className="store__layout">
        <aside className={'store__sidebar' + (drawerOpen ? ' is-open' : '')} aria-label="Filters">
          <div className="store__drawer-head">
            <h2>Filters</h2>
            <button className="icon-btn" aria-label="Close filters" onClick={() => setDrawerOpen(false)}>
              <CloseIcon />
            </button>
          </div>
          <FilterSidebar filters={filters} data={data} onChange={apply} />
          <div className="store__drawer-foot">
            <button className="btn btn--primary btn--block btn--lg" onClick={() => setDrawerOpen(false)}>
              Show {total} results
            </button>
          </div>
        </aside>
        {drawerOpen && <div className="store__backdrop" onClick={() => setDrawerOpen(false)} />}

        <section className="store__results" aria-busy={isFetching}>
          <SearchInResults key={filters.q} value={filters.q} onSubmit={(q) => apply({ q, sort: q ? 'relevance' : 'popularity' })} />
          <div className="store__bar">
            <p className="store__count" aria-live="polite">
              Results found: <strong>{data ? total : '…'}</strong>
            </p>
            <button className="store__filter-btn" onClick={() => setDrawerOpen(true)}>
              <FilterIcon /> Sort and filter{nActive > 0 ? ` (${nActive})` : ''}
            </button>
            <SortSelect value={filters.sort} hasQuery={!!filters.q} onChange={(sort) => apply({ sort })} />
          </div>

          {isPending ? (
            <div className="store__grid">
              {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : isError ? (
            <ErrorBox message="Products could not be loaded." onRetry={() => void refetch()} />
          ) : data.items.length === 0 ? (
            <EmptyState didYouMean={data.didYouMean} hasFilters={nActive > 0} onClear={() => setParams(filtersToParams(parseFilters(new URLSearchParams(filters.q ? { q: filters.q } : {}))))} />
          ) : (
            <>
              {data.didYouMean && (
                <p className="store__dym">
                  Did you mean <Link className="link-accent" to={`/store?q=${encodeURIComponent(data.didYouMean)}`}>{data.didYouMean}</Link>?
                </p>
              )}
              <div className={'store__grid' + (isFetching ? ' is-loading' : '')}>
                {data.items.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
              <Pagination page={filters.page} pages={pages} onPage={(page) => apply({ page })} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

/** Local text state, URL updated on submit (not every keystroke, to keep history clean). */
function SearchInResults({ value, onSubmit }: { value: string; onSubmit: (q: string) => void }) {
  const [text, setText] = useState(value);
  return (
    <form
      className="store__search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(text.trim());
      }}
    >
      <label htmlFor="store-q" className="sr-only">Search in results</label>
      <input id="store-q" className="input" type="search" placeholder="Search in results" value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn btn--primary" type="submit" aria-label="Search">
        <SearchIcon />
      </button>
    </form>
  );
}

function EmptyState({ didYouMean, hasFilters, onClear }: { didYouMean?: string; hasFilters: boolean; onClear: () => void }) {
  return (
    <div className="store__empty panel">
      <h2>No products found</h2>
      {didYouMean && (
        <p>
          Did you mean <Link className="link-accent" to={`/store?q=${encodeURIComponent(didYouMean)}`}>{didYouMean}</Link>?
        </p>
      )}
      {hasFilters && (
        <p>
          Try fewer filters. <button className="link-accent" onClick={onClear}>Clear all filters</button>
        </p>
      )}
      {!didYouMean && !hasFilters && <p className="muted">Try a different search term.</p>}
    </div>
  );
}
