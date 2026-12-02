import { useQuery } from '@tanstack/react-query';
import { homeApi } from '../../api/endpoints';
import type { HomeBlock, ItemsResponse } from '../../api/types';

/** Fetches one block's content from the path the layout gave us. */
export function useBlock<T>(block: HomeBlock) {
  return useQuery({
    queryKey: ['home-block', block.source],
    queryFn: () => homeApi.block<ItemsResponse<T>>(block.source),
    retry: 1,
  });
}
