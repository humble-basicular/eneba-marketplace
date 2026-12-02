import { Link } from 'react-router-dom';
import type { CategoryTile, HomeBlock } from '../../api/types';
import { ErrorBox } from '../../components/ErrorBox';
import { CategoryIcon } from '../../components/Icons';
import { Rail } from '../../components/Rail';
import { useBlock } from './useBlock';

/** Eneba's icon rail: line icon + label for product types and platforms. */
export function CategoryTilesBlock({ block }: { block: HomeBlock }) {
  const { data, isPending, isError, refetch } = useBlock<CategoryTile>(block);

  return (
    <section className="home-cats" aria-label={block.title}>
      <div className="container">
        {isPending ? (
          <div className="skeleton home-cats__skeleton" />
        ) : isError ? (
          <ErrorBox message="Categories could not be loaded." onRetry={() => void refetch()} />
        ) : (
          <Rail label={block.title} className="rail--cats">
            {data.items.map((c) => (
              <Link key={c.slug} to={c.href} className="cat-tile" title={`${c.count} products`}>
                <CategoryIcon name={c.icon} label={c.name} className="cat-tile__icon" />
                <span>{c.name}</span>
              </Link>
            ))}
          </Rail>
        )}
      </div>
    </section>
  );
}
