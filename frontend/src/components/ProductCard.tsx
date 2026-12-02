import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { displayTitle, type ProductCard as Product } from '../api/types';
import { formatMoney } from '../lib/money';
import { Cover } from './Cover';
import { InfoIcon } from './Icons';
import { PlatformIcon } from './PlatformIcon';
import { useAddCheapest } from './useAddCheapest';

/**
 * Eneba-style product card:
 * cover + dark platform strip, 2-line title, region label (teal GLOBAL, pink others),
 * "From €x -y%" line, big price, yellow "Add to cart" + outlined "View offers".
 * `badge` lets a block (e.g. deals countdown) put something on the cover.
 */
export function ProductCard({ product: p, badge }: { product: Product; badge?: ReactNode }) {
  const { add, busySlug } = useAddCheapest();
  const [added, setAdded] = useState(false);
  const title = displayTitle(p);
  const soldOut = p.fromPriceCents === null;
  const url = `/product/${p.slug}`;
  const hasDiscount = !soldOut && p.msrpCents !== null && (p.discountPercent ?? 0) > 0;

  const onAdd = async () => {
    if (await add(p)) {
      setAdded(true);
      setTimeout(() => setAdded(false), 1500);
    }
  };

  return (
    <article className={'pcard' + (hasDiscount ? ' pcard--hl' : '')}>
      <Link to={url} className="pcard__media" tabIndex={-1} aria-hidden="true">
        <Cover product={p} className="pcard__cover" />
        {badge && <div className="pcard__badge">{badge}</div>}
        <div className="pcard__platform">
          <PlatformIcon slug={p.platform.slug} />
          {p.platform.name}
        </div>
      </Link>
      <div className="pcard__body">
        <h3 className="pcard__title">
          <Link to={url} title={title}>{title}</Link>
        </h3>
        <p className={'pcard__region' + (p.region.slug === 'global' ? '' : ' pcard__region--other')}>{p.region.name}</p>
        <div className="pcard__prices">
          {soldOut ? (
            <p className="pcard__soldout">Sold out</p>
          ) : (
            <>
              <p className="pcard__from">
                From{' '}
                {hasDiscount && (
                  <>
                    <s>{formatMoney(p.msrpCents!)}</s> <span className="pcard__pct">-{p.discountPercent}%</span>
                  </>
                )}
              </p>
              <p className="pcard__price">
                {formatMoney(p.fromPriceCents!)}
                <InfoIcon className="info-dot" />
              </p>
            </>
          )}
        </div>
        <div className="pcard__actions">
          <button className="btn btn--primary btn--block" disabled={soldOut || busySlug === p.slug} onClick={() => void onAdd()}>
            {added ? 'Added ✓' : busySlug === p.slug ? 'Adding…' : 'Add to cart'}
            <span className="sr-only"> {title}</span>
          </button>
          <Link to={url} className="btn btn--outline btn--block pcard__offers">
            View offers<span className="sr-only"> for {title}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="pcard pcard--skeleton" aria-hidden="true">
      <div className="pcard__media">
        <div className="skeleton pcard__cover" />
      </div>
      <div className="pcard__body">
        <div className="skeleton sk-line" />
        <div className="skeleton sk-line sk-line--short" />
        <div className="skeleton sk-line sk-line--price" />
      </div>
    </div>
  );
}
