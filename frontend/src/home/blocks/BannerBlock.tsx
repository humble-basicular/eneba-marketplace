import { Link } from 'react-router-dom';
import type { Banner, HomeBlock } from '../../api/types';
import { ErrorBox } from '../../components/ErrorBox';
import { useBlock } from './useBlock';

/**
 * Eneba's hero row, full width (edge to edge): one big `wide` banner on the left,
 * then portrait `tall` tiles filling the rest of the row. How many tall tiles fit is
 * decided by CSS (flex-wrap + a fixed row height hides the ones that would wrap),
 * so it adapts to any screen width without JavaScript.
 * Older data without `variant`: the first banner is treated as the wide one.
 */
export function splitBanners(items: Banner[]): { wide: Banner | undefined; tall: Banner[] } {
  const wide = items.find((b) => b.variant === 'wide') ?? (items.some((b) => b.variant) ? undefined : items[0]);
  return { wide, tall: items.filter((b) => b !== wide) };
}

export function BannerBlock({ block }: { block: HomeBlock }) {
  const { data, isPending, isError, refetch } = useBlock<Banner>(block);

  if (isPending) return <div className="hero hero--loading skeleton" aria-label="Loading promotions" />;
  if (isError)
    return (
      <div className="container hero-error">
        <ErrorBox message="Promotions could not be loaded." onRetry={() => void refetch()} />
      </div>
    );

  const { wide, tall } = splitBanners(data.items);
  return (
    <section className="hero" aria-label={block.title}>
      {wide && <BannerLink banner={wide} kind="wide" />}
      {tall.map((b) => (
        <BannerLink key={b.id} banner={b} kind="tall" />
      ))}
    </section>
  );
}

function BannerLink({ banner: b, kind }: { banner: Banner; kind: 'wide' | 'tall' }) {
  const inner = (
    <>
      <img src={b.imageUrl} alt="" className="banner__img" loading={kind === 'wide' ? 'eager' : 'lazy'} />
      <div className="banner__text">
        <h2 className="banner__title">{b.title}</h2>
        {kind === 'wide' && <p className="banner__sub">{b.subtitle}</p>}
        <span className="btn btn--primary banner__cta">{b.ctaLabel}</span>
      </div>
    </>
  );
  const props = { className: `banner banner--${kind}`, 'aria-label': `${b.title}: ${b.ctaLabel}` };
  // Internal links go through the router (no page reload), external ones are plain <a>.
  return b.ctaHref.startsWith('/') ? <Link to={b.ctaHref} {...props}>{inner}</Link> : <a href={b.ctaHref} {...props}>{inner}</a>;
}
