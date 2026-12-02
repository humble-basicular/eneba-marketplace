import { Link } from 'react-router-dom';
import type { DealCard, HomeBlock, ProductCard as Product } from '../../api/types';
import { Countdown } from '../../components/Countdown';
import { ErrorBox } from '../../components/ErrorBox';
import { InfoIcon } from '../../components/Icons';
import { ProductCard, ProductCardSkeleton } from '../../components/ProductCard';
import { Rail } from '../../components/Rail';
import { useBlock } from './useBlock';

/**
 * "Show all" target. The contract has no link per block, so we map the block's
 * source to the matching store sort; anything unknown just opens the store.
 */
export function showAllHref(source: string): string {
  if (source.includes('deals')) return '/store?sort=discount';
  if (source.includes('new-releases')) return '/store?sort=newest';
  return '/store';
}

/** Full-width band: title + horizontal row of product cards + "Show all". */
export function ProductRailBlock({ block, dark, deals = false }: { block: HomeBlock; dark: boolean; deals?: boolean }) {
  const { data, isPending, isError, refetch } = useBlock<Product | DealCard>(block);

  return (
    <section className={'band' + (dark ? ' band--dark' : '')} aria-labelledby={`block-${block.id}`}>
      <div className="container">
        <h2 className="section-title" id={`block-${block.id}`}>
          {block.title} <InfoIcon className="info-dot" />
        </h2>
        {isPending ? (
          <div className="rail__track rail__track--static">
            {Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : isError ? (
          <ErrorBox message={`“${block.title}” could not be loaded.`} onRetry={() => void refetch()} />
        ) : data.items.length === 0 ? (
          <p className="muted">Nothing here right now.</p>
        ) : (
          <Rail label={block.title}>
            {data.items.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                badge={deals && 'dealEndsAt' in p ? <Countdown endsAt={p.dealEndsAt} /> : undefined}
              />
            ))}
          </Rail>
        )}
        <div className="band__more">
          <Link to={showAllHref(block.source)} className="btn btn--outline band__show-all">
            Show all
          </Link>
        </div>
      </div>
    </section>
  );
}
