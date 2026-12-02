import { useQuery } from '@tanstack/react-query';
import { homeApi } from '../api/endpoints';
import { ErrorBox } from '../components/ErrorBox';
import { BlockErrorBoundary } from './BlockErrorBoundary';
import { BannerBlock } from './blocks/BannerBlock';
import { CategoryTilesBlock } from './blocks/CategoryTilesBlock';
import { ProductRailBlock } from './blocks/ProductRailBlock';
import type { HomeBlock } from '../api/types';

/**
 * The homepage is fully data-driven: GET /api/home/layout says which blocks to show,
 * in what order, with which title and which API path (`source`) holds the content.
 * Each block then fetches its own source, with its own loading and error state,
 * so one broken service only affects its own block.
 */
export function HomePage() {
  const layout = useQuery({ queryKey: ['home-layout'], queryFn: homeApi.layout });

  if (layout.isPending) return <HomeSkeleton />;
  if (layout.isError)
    return (
      <div className="container page">
        <ErrorBox message="The homepage could not be loaded." onRetry={() => void layout.refetch()} />
      </div>
    );

  // Alternate rail bands between the two purples like Eneba; banners/tiles sit on the base colour.
  let railIndex = 0;
  return (
    <div className="home">
      {layout.data.blocks.map((block) => {
        const content = renderBlock(block, block.type === 'product_rail' || block.type === 'deals' ? railIndex++ % 2 === 1 : false);
        if (!content) return null; // unknown type → skipped, page keeps working
        return (
          <BlockErrorBoundary key={block.id} title={block.title}>
            {content}
          </BlockErrorBoundary>
        );
      })}
    </div>
  );
}

function renderBlock(block: HomeBlock, dark: boolean) {
  switch (block.type) {
    case 'banner':
      return <BannerBlock block={block} />;
    case 'category_tiles':
      return <CategoryTilesBlock block={block} />;
    case 'product_rail':
      return <ProductRailBlock block={block} dark={dark} />;
    case 'deals':
      return <ProductRailBlock block={block} dark={dark} deals />;
    default:
      if (import.meta.env.DEV) console.info(`Skipping unknown home block type "${block.type}"`);
      return null;
  }
}

function HomeSkeleton() {
  return (
    <div className="container home-skeleton" aria-busy="true" aria-label="Loading homepage">
      <div className="skeleton home-skeleton__hero" />
      <div className="skeleton home-skeleton__row" />
      <div className="skeleton home-skeleton__row" />
    </div>
  );
}
