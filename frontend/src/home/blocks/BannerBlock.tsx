import { Link } from 'react-router-dom';
import type { Banner, HomeBlock } from '../../api/types';
import { ErrorBox } from '../../components/ErrorBox';
import { Rail } from '../../components/Rail';
import { useBlock } from './useBlock';

/** Row of tall promo tiles (Eneba's hero), scrollable when they don't fit. */
export function BannerBlock({ block }: { block: HomeBlock }) {
  const { data, isPending, isError, refetch } = useBlock<Banner>(block);

  return (
    <section className="home-banners" aria-label={block.title}>
      <div className="container">
        {isPending ? (
          <div className="banner-row">
            {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton banner-tile" />)}
          </div>
        ) : isError ? (
          <ErrorBox message="Promotions could not be loaded." onRetry={() => void refetch()} />
        ) : (
          <Rail label={block.title} className="rail--banners">
            {data.items.map((b) => (
              <BannerLink key={b.id} banner={b} />
            ))}
          </Rail>
        )}
      </div>
    </section>
  );
}

function BannerLink({ banner: b }: { banner: Banner }) {
  // External links open normally, internal ones go through the router (no reload).
  const inner = (
    <>
      <img src={b.imageUrl} alt="" className="banner-tile__img" loading="lazy" />
      <div className="banner-tile__text">
        <h2>{b.title}</h2>
        <p>{b.subtitle}</p>
        <span className="btn btn--primary">{b.ctaLabel}</span>
      </div>
    </>
  );
  return b.ctaHref.startsWith('/') ? (
    <Link to={b.ctaHref} className="banner-tile" aria-label={`${b.title}: ${b.ctaLabel}`}>{inner}</Link>
  ) : (
    <a href={b.ctaHref} className="banner-tile" aria-label={`${b.title}: ${b.ctaLabel}`}>{inner}</a>
  );
}
