import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductCard } from '../../api/types';
import { SearchBox } from './SearchBox';

const card = (id: number, name: string): ProductCard => ({
  id, slug: name.toLowerCase().replace(/\s+/g, '-'), name,
  type: { slug: 'game', name: 'Game' }, platform: { slug: 'steam', name: 'Steam' }, region: { slug: 'global', name: 'Global' },
  coverUrl: null, fromPriceCents: 1000 + id, msrpCents: null, discountPercent: null, offersCount: 1,
});

const items = [card(1, 'Elden Ring'), card(2, 'Elden Ring Nightreign'), card(3, 'Eldest Souls')];

function Where() {
  const loc = useLocation();
  return <p data-testid="where">{loc.pathname + loc.search}</p>;
}

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <SearchBox />
        <Routes><Route path="*" element={<Where />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return screen.getByRole('combobox');
}

/** Types, lets the 200 ms debounce pass and the mocked fetch resolve. */
async function typeAndWait(input: HTMLElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });
}

describe('SearchBox keyboard behaviour', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ query: 'eld', items }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('debounces: one request after typing stops', async () => {
    const input = setup();
    fireEvent.change(input, { target: { value: 'e' } });
    fireEvent.change(input, { target: { value: 'el' } });
    fireEvent.change(input, { target: { value: 'eld' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]![0])).toContain('/api/search?q=eld');
    expect(await screen.findAllByRole('option')).toHaveLength(3);
  });

  it('ArrowDown/ArrowUp move the highlight and wrap around', async () => {
    const input = setup();
    await typeAndWait(input, 'eld');
    const options = await screen.findAllByRole('option');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(input).toHaveAttribute('aria-activedescendant', options[0]!.id);

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(options[2]).toHaveAttribute('aria-selected', 'true'); // wrapped to the last
  });

  it('Enter on a highlighted item opens the product', async () => {
    const input = setup();
    await typeAndWait(input, 'eld');
    await screen.findAllByRole('option');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('where')).toHaveTextContent('/product/elden-ring-nightreign');
  });

  it('Enter without a highlight goes to the store results', async () => {
    const input = setup();
    await typeAndWait(input, 'elden rng');
    await screen.findAllByRole('option');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByTestId('where')).toHaveTextContent('/store?q=elden%20rng');
  });

  it('Escape closes the dropdown', async () => {
    const input = setup();
    await typeAndWait(input, 'eld');
    await screen.findAllByRole('option');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not search for fewer than 2 characters', async () => {
    const input = setup();
    await typeAndWait(input, 'e');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
