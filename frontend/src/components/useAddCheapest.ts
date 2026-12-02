import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { catalogApi } from '../api/endpoints';
import { displayTitle, type ProductCard } from '../api/types';
import { useCart } from '../cart/CartContext';

/**
 * "Add to cart" on a product card. A card only knows the product, but the cart
 * holds a specific seller offer, so we load the product (same query the product
 * page uses, so it is cached) and add its cheapest in-stock offer.
 */
export function useAddCheapest() {
  const qc = useQueryClient();
  const { dispatch } = useCart();
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function add(p: ProductCard): Promise<boolean> {
    setBusySlug(p.slug);
    setError(null);
    try {
      const data = await qc.fetchQuery({ queryKey: ['product', p.slug], queryFn: () => catalogApi.product(p.slug), staleTime: 30_000 });
      // Offers come in-stock first, then price asc (contract), so the first in-stock one is cheapest.
      const offer = data.offers.find((o) => o.stock > 0);
      if (!offer) {
        setError('Sold out');
        return false;
      }
      dispatch({
        type: 'add',
        line: {
          offerId: offer.id,
          productSlug: p.slug,
          name: displayTitle(p),
          coverUrl: p.coverUrl,
          sellerName: offer.seller.name,
          priceCents: offer.priceCents,
        },
      });
      return true;
    } catch {
      setError('Could not add, try again');
      return false;
    } finally {
      setBusySlug(null);
    }
  }

  return { add, busySlug, error };
}
