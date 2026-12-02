import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { catalogApi } from '../api/endpoints';
import { displayTitle, type Offer, type ProductDetail } from '../api/types';
import { useCart } from '../cart/CartContext';
import { Cover } from '../components/Cover';
import { ErrorBox } from '../components/ErrorBox';
import { BoltIcon, CheckCircle, ChevronRight, KeyIcon, MonitorIcon } from '../components/Icons';
import { hasPlatformIcon, PlatformIcon } from '../components/PlatformIcon';
import { ProductCard } from '../components/ProductCard';
import { Rail } from '../components/Rail';
import { formatMoney } from '../lib/money';

export function ProductPage() {
  const { slug = '' } = useParams();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => catalogApi.product(slug),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2, // a 404 won't fix itself
  });

  if (isPending) return <ProductSkeleton />;
  if (isError) {
    const notFound = error instanceof ApiError && error.code === 'not_found';
    return (
      <div className="container page">
        {notFound ? (
          <div className="panel">
            <h1 className="page-title">Product not found</h1>
            <Link className="link-accent" to="/store">Browse the store</Link>
          </div>
        ) : (
          <ErrorBox message="This product could not be loaded." onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  const { product: p, offers, similar } = data;
  const inStock = offers.filter((o) => o.stock > 0);

  return (
    <div className="container container--wide page product">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <ChevronRight />
        <Link to="/store">Store</Link>
        <ChevronRight />
        <Link to={`/store?type=${p.type.slug}`}>{p.type.name}</Link>
        <ChevronRight />
        <span aria-current="page">{displayTitle(p)}</span>
      </nav>

      <div className="product__layout">
        <div className="product__main">
          <div className="product__head">
            <Cover product={p} className="product__cover" />
            <div className="product__info">
              <h1 className="product__title">{displayTitle(p)}</h1>
              <Features product={p} />
              {(p.developer || p.publisher || p.releaseDate) && (
                <p className="product__meta">
                  {p.developer && <>Developer: <span>{p.developer}</span> </>}
                  {p.publisher && <>Publisher: <span>{p.publisher}</span> </>}
                  {p.releaseDate && <>Released: <span>{new Date(p.releaseDate).toLocaleDateString('en-GB')}</span></>}
                </p>
              )}
            </div>
          </div>

          {p.screenshots.length > 0 && (
            <Rail label="Screenshots" className="rail--shots">
              {p.screenshots.map((src, i) => (
                <a key={src} href={src} target="_blank" rel="noreferrer" className="shot">
                  <img src={src} alt={`${p.name} screenshot ${i + 1}`} loading="lazy" />
                </a>
              ))}
            </Rail>
          )}

          <OffersList product={p} offers={offers} />

          {p.genres.length > 0 && (
            <section className="product__section">
              <h2 className="product__h2">Product Details</h2>
              <ul className="chips">
                {p.genres.map((g) => (
                  <li key={g.slug}><Link className="chip" to={`/store?genre=${g.slug}`}>{g.name}</Link></li>
                ))}
              </ul>
            </section>
          )}

          <section className="product__section panel product__desc">
            <h2 className="product__h2">Description</h2>
            {p.rating !== null && (
              <p className="product__rating">
                <strong>{p.rating.toFixed(2)}</strong> / 5 from {p.ratingsCount} ratings
              </p>
            )}
            {/* Plain text from the API, split into paragraphs; never injected as HTML. */}
            {p.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
          </section>
        </div>

        <aside className="product__side">
          <BuyBox product={p} cheapest={inStock[0]} sellers={inStock.length} />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="product__similar">
          <h2 className="section-title">Similar products</h2>
          <Rail label="Similar products">
            {similar.map((s) => <ProductCard key={s.id} product={s} />)}
          </Rail>
        </section>
      )}
    </div>
  );
}

/** Eneba's 2×2 feature grid next to the cover. */
function Features({ product: p }: { product: ProductDetail }) {
  return (
    <ul className="features">
      <li>
        <CheckCircle className="features__icon features__icon--teal" />
        <div>
          <strong>{p.region.name}</strong>
          <p>{p.region.slug === 'global' ? 'Can be activated in any country' : `Can be activated in ${p.region.name} only`}</p>
        </div>
      </li>
      <li>
        {hasPlatformIcon(p.platform.slug) ? (
          <PlatformIcon slug={p.platform.slug} className="features__icon" />
        ) : (
          <MonitorIcon className="features__icon" />
        )}
        <div>
          <strong>{p.platform.name}</strong>
          <p>Activate / redeem on <span className="link-accent">{p.platform.name}</span></p>
        </div>
      </li>
      <li>
        <KeyIcon className="features__icon" />
        <div>
          <strong>Digital key</strong>
          <p>This is a digital edition of the product (CD-KEY)</p>
        </div>
      </li>
      <li>
        <BoltIcon className="features__icon" />
        <div>
          <strong>Instant delivery</strong>
          <p>The key appears in your order right after payment</p>
        </div>
      </li>
    </ul>
  );
}

function useAddOffer(p: ProductDetail) {
  const { dispatch } = useCart();
  const [addedId, setAddedId] = useState<number | null>(null);
  const add = (o: Offer) => {
    dispatch({
      type: 'add',
      line: { offerId: o.id, productSlug: p.slug, name: displayTitle(p), coverUrl: p.coverUrl, sellerName: o.seller.name, priceCents: o.priceCents },
    });
    setAddedId(o.id);
    setTimeout(() => setAddedId((cur) => (cur === o.id ? null : cur)), 1500);
  };
  return { add, addedId };
}

function BuyBox({ product: p, cheapest, sellers }: { product: ProductDetail; cheapest: Offer | undefined; sellers: number }) {
  const { add, addedId } = useAddOffer(p);
  if (!cheapest) {
    return (
      <div className="buybox">
        <h2 className="buybox__soldout">Sorry, sold out :(</h2>
        <p className="muted">No seller has keys for this product right now. Check similar products below.</p>
      </div>
    );
  }
  const hasDiscount = p.msrpCents !== null && p.msrpCents > cheapest.priceCents;
  return (
    <div className="buybox">
      <p className="buybox__seller">
        Sold by <strong>{cheapest.seller.name}</strong>{' '}
        <span className="rating">{cheapest.seller.rating}%</span>
      </p>
      {hasDiscount && (
        <p className="pcard__from">
          <s>{formatMoney(p.msrpCents!)}</s> <span className="pcard__pct">-{Math.round(((p.msrpCents! - cheapest.priceCents) / p.msrpCents!) * 100)}%</span>
        </p>
      )}
      <p className="buybox__price">{formatMoney(cheapest.priceCents)}</p>
      <button className="btn btn--primary btn--block btn--lg" onClick={() => add(cheapest)}>
        {addedId === cheapest.id ? 'Added to cart ✓' : 'Add to cart'}
      </button>
      <p className="buybox__note">
        {sellers > 1 ? (
          <a href="#offers" className="link-accent">Compare {sellers} offers</a>
        ) : (
          'Only one seller has this product'
        )}
      </p>
      <ul className="buybox__perks">
        <li><BoltIcon /> Instant digital delivery</li>
        <li><KeyIcon /> Key shown in your order after payment</li>
      </ul>
    </div>
  );
}

/** Every seller's offer so the buyer can compare price, rating and stock. */
function OffersList({ product: p, offers }: { product: ProductDetail; offers: Offer[] }) {
  const { add, addedId } = useAddOffer(p);
  if (offers.length === 0) return null;
  return (
    <section className="product__section" id="offers">
      <h2 className="product__h2">Offers ({offers.length})</h2>
      <ul className="offers">
        {offers.map((o, i) => {
          const out = o.stock <= 0;
          return (
            <li key={o.id} className={'offer' + (i === 0 && !out ? ' offer--best' : '') + (out ? ' offer--out' : '')}>
              <div className="offer__seller">
                <strong>{o.seller.name}</strong>
                <span className="muted">
                  <span className="rating">{o.seller.rating}%</span> positive · {o.seller.ratingsCount.toLocaleString('en-GB')} ratings · {o.seller.country}
                </span>
              </div>
              <span className={'offer__stock' + (out ? ' is-out' : o.stock < 5 ? ' is-low' : '')}>
                {out ? 'Out of stock' : o.stock < 5 ? `Only ${o.stock} left` : 'In stock'}
              </span>
              <span className="offer__price">{formatMoney(o.priceCents)}</span>
              <button className="btn btn--primary" disabled={out} onClick={() => add(o)}>
                {addedId === o.id ? 'Added ✓' : 'Add to cart'}
                <span className="sr-only"> from {o.seller.name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div className="container container--wide page" aria-busy="true" aria-label="Loading product">
      <div className="product__layout">
        <div className="product__head">
          <div className="skeleton product__cover" />
          <div className="product__info">
            <div className="skeleton sk-line" style={{ height: 32, width: '70%' }} />
          </div>
        </div>
        <div className="skeleton buybox" style={{ height: 300 }} />
      </div>
    </div>
  );
}
