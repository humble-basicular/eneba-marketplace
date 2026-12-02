<?php

declare(strict_types=1);

namespace Tests;

final class SearchTest extends ApiTestCase
{
    /** @return array<string, array{string, string}> */
    public static function typoQueries(): array
    {
        return [
            'missing letter' => ['eldn ring', 'Elden Ring'],
            'exact word' => ['witcher', 'The Witcher 3: Wild Hunt'],
            'misspelled' => ['cyberpnk', 'Cyberpunk 2077'],
            'upper case' => ['HOLLOW KNIGHT', 'Hollow Knight'],
            'accents' => ['éldén ring', 'Elden Ring'],
        ];
    }

    #[\PHPUnit\Framework\Attributes\DataProvider('typoQueries')]
    public function testAutocompleteFindsTheRightProduct(string $query, string $expected): void
    {
        $res = $this->get('/api/search', ['q' => $query, 'limit' => 8]);
        $this->assertStatus(200, $res);
        $data = $res->data();
        $this->assertSame($query, $data['query']);
        $this->assertNotEmpty($data['items']);
        $this->assertSame($expected, $data['items'][0]['name']);
        $this->assertProductCard($data['items'][0]);
    }

    public function testDidYouMeanOnlyForTypos(): void
    {
        $this->assertSame('Elden Ring', $this->get('/api/search', ['q' => 'eldn ring'])->data()['didYouMean'] ?? null);
        $this->assertSame('Cyberpunk 2077', $this->get('/api/search', ['q' => 'cyberpnk'])->data()['didYouMean'] ?? null);
        // A correctly spelled query gets no suggestion.
        $this->assertArrayNotHasKey('didYouMean', $this->get('/api/search', ['q' => 'witcher'])->data());
    }

    public function testShortQueryReturnsNothing(): void
    {
        $this->assertSame(['query' => 'e', 'items' => []], $this->get('/api/search', ['q' => 'e'])->data());
        $this->assertSame(['query' => '', 'items' => []], $this->get('/api/search')->data());
    }

    public function testLimit(): void
    {
        $this->assertCount(2, $this->get('/api/search', ['q' => 'call of duty', 'limit' => 2])->data()['items']);
    }

    public function testNonsenseFindsNothing(): void
    {
        $data = $this->get('/api/search', ['q' => 'qqxxzzvv'])->data();
        $this->assertSame([], $data['items']);
        $this->assertArrayNotHasKey('didYouMean', $data);
    }

    public function testLikeWildcardsAreLiteral(): void
    {
        $this->assertSame([], $this->get('/api/search', ['q' => '%%'])->data()['items']);
    }

    public function testFullResultsPageUsesRelevanceAndSuggests(): void
    {
        $data = $this->get('/api/products', ['q' => 'cyberpnk'])->data();
        $this->assertSame('Cyberpunk 2077', $data['didYouMean']);
        $this->assertGreaterThanOrEqual(2, $data['total']);
        foreach ($data['items'] as $card) {
            $this->assertStringContainsString('Cyberpunk', $card['name']);
        }
        // Search combines with filters and facets.
        $psn = $this->get('/api/products', ['q' => 'elden ring', 'platform' => 'psn'])->data();
        $this->assertSame(1, $psn['total']);
        $this->assertSame('psn', $psn['items'][0]['platform']['slug']);
        $this->assertGreaterThan(1, array_sum(array_column($psn['facets']['platform'], 'count')));
    }
}
