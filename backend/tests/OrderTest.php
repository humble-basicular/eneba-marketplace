<?php

declare(strict_types=1);

namespace Tests;

final class OrderTest extends ApiTestCase
{
    private const CARD_OK = ['cardNumber' => '4242 4242 4242 4242', 'expiry' => '12/40', 'cvc' => '123', 'cardholder' => 'Ada Lovelace'];
    private const CARD_DECLINED = ['cardNumber' => '4000 0000 0000 0002', 'expiry' => '12/40', 'cvc' => '123', 'cardholder' => 'Ada Lovelace'];

    /** Creates an offer with exactly $keys keys so stock is predictable. Returns the offer id. */
    private function makeOffer(int $keys, int $priceCents = 1999): int
    {
        static $n = 0;
        $n++;
        $sellerId = (int) $this->scalar("INSERT INTO sellers (name, rating, ratings_count, country) VALUES (:n, 99, 10, 'LT') RETURNING id", [':n' => "Test seller $n " . uniqid()]);
        $offerId = (int) $this->scalar('INSERT INTO offers (product_id, seller_id, price_cents) VALUES (1, :s, :p) RETURNING id', [':s' => $sellerId, ':p' => $priceCents]);
        $stmt = self::$db->prepare('INSERT INTO keys (offer_id, code) VALUES (:o, :c)');
        for ($i = 0; $i < $keys; $i++) {
            $stmt->execute([':o' => $offerId, ':c' => sprintf('TST%02d-%05d-%05d', $n, $offerId % 100000, $i)]);
        }
        return $offerId;
    }

    private function stock(int $offerId): int
    {
        return (int) $this->scalar('SELECT stock FROM offer_stock WHERE offer_id = :o', [':o' => $offerId]);
    }

    private function createOrder(string $token, int $offerId, int $quantity): array
    {
        $res = $this->post('/api/orders', ['items' => [['offerId' => $offerId, 'quantity' => $quantity]]], $token);
        $this->assertStatus(201, $res);
        return $res->data()['order'];
    }

    public function testOrdersRequireSignIn(): void
    {
        $this->assertError(401, 'unauthorized', $this->post('/api/orders', ['items' => []]));
        $this->assertError(401, 'unauthorized', $this->get('/api/orders'));
        $this->assertError(401, 'unauthorized', $this->get('/api/orders/1'));
        $this->assertError(401, 'unauthorized', $this->post('/api/orders/1/pay', self::CARD_OK));
    }

    public function testCreateReservesKeysAndUsesServerPrices(): void
    {
        $token = $this->signUp();
        $offerId = $this->makeOffer(5, 1250);

        $res = $this->post('/api/orders', ['items' => [['offerId' => $offerId, 'quantity' => 2, 'priceCents' => 1]]], $token);
        $this->assertStatus(201, $res);
        $order = $res->data()['order'];

        $this->assertSame('pending', $order['status']);
        $this->assertSame(2500, $order['totalCents']);
        $this->assertNull($order['paidAt']);
        $this->assertNull($order['paymentLast4']);
        $this->assertCount(1, $order['items']);
        $item = $order['items'][0];
        $this->assertSame(['id', 'product', 'seller', 'unitPriceCents', 'quantity', 'keys'], array_keys($item));
        $this->assertProductCard($item['product']);
        $this->assertSame(1250, $item['unitPriceCents']);
        $this->assertSame([], $item['keys'], 'keys stay hidden until paid');

        // Reserved keys are no longer in stock for anyone else.
        $this->assertSame(3, $this->stock($offerId));
    }

    public function testOutOfStock(): void
    {
        $token = $this->signUp();
        $offerId = $this->makeOffer(2);
        $soldOut = $this->makeOffer(0);

        $res = $this->post('/api/orders', ['items' => [
            ['offerId' => $offerId, 'quantity' => 3],
            ['offerId' => $soldOut, 'quantity' => 1],
        ]], $token);
        $this->assertError(409, 'out_of_stock', $res);
        $fields = $res->data()['error']['fields'];
        $this->assertSame([(string) $offerId, (string) $soldOut], array_map('strval', array_keys($fields)));

        // Nothing was reserved: the transaction rolled back.
        $this->assertSame(2, $this->stock($offerId));
        $this->assertSame(0, (int) $this->scalar("SELECT count(*) FROM keys WHERE offer_id = :o AND status <> 'available'", [':o' => $offerId]));
    }

    public function testCreateValidation(): void
    {
        $token = $this->signUp();
        $this->assertError(422, 'validation_failed', $this->post('/api/orders', ['items' => []], $token));
        $this->assertError(422, 'validation_failed', $this->post('/api/orders', ['items' => [['offerId' => 1, 'quantity' => 11]]], $token));
        $this->assertError(422, 'validation_failed', $this->post('/api/orders', ['items' => [['offerId' => 1, 'quantity' => 0]]], $token));
        $this->assertError(422, 'validation_failed', $this->post('/api/orders', ['items' => [['offerId' => 99999999, 'quantity' => 1]]], $token));
    }

    public function testPayRevealsKeysAndDecreasesStock(): void
    {
        $token = $this->signUp();
        $offerId = $this->makeOffer(4);
        $order = $this->createOrder($token, $offerId, 3);

        $res = $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $token);
        $this->assertStatus(200, $res);
        $paid = $res->data()['order'];

        $this->assertSame('paid', $paid['status']);
        $this->assertSame('4242', $paid['paymentLast4']);
        $this->assertNotNull($paid['paidAt']);
        $keys = $paid['items'][0]['keys'];
        $this->assertCount(3, $keys);
        foreach ($keys as $key) {
            $this->assertMatchesRegularExpression('/^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/', $key);
        }
        $this->assertSame(1, $this->stock($offerId));
        $this->assertSame(3, (int) $this->scalar("SELECT count(*) FROM keys WHERE offer_id = :o AND status = 'sold'", [':o' => $offerId]));

        // The order list shows it.
        $list = $this->get('/api/orders', [], $token)->data()['items'];
        $this->assertSame(['id', 'status', 'totalCents', 'createdAt', 'itemsCount'], array_keys($list[0]));
        $this->assertSame($order['id'], $list[0]['id']);
        $this->assertSame(3, $list[0]['itemsCount']);
    }

    public function testPayIsIdempotent(): void
    {
        $token = $this->signUp();
        $order = $this->createOrder($token, $this->makeOffer(2), 1);

        $first = $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $token)->data()['order'];
        // Second click, even with a card that would be declined: returns the paid order unchanged.
        $second = $this->post("/api/orders/{$order['id']}/pay", self::CARD_DECLINED, $token);
        $this->assertStatus(200, $second);
        $this->assertSame($first, $second->data()['order']);
    }

    public function testDeclinedCardKeepsOrderPendingAndCanRetry(): void
    {
        $token = $this->signUp();
        $offerId = $this->makeOffer(2);
        $order = $this->createOrder($token, $offerId, 1);

        $this->assertError(402, 'card_declined', $this->post("/api/orders/{$order['id']}/pay", self::CARD_DECLINED, $token));
        $again = $this->get("/api/orders/{$order['id']}", [], $token)->data()['order'];
        $this->assertSame('pending', $again['status']);
        $this->assertSame(1, $this->stock($offerId), 'key stays reserved after a decline');

        $retry = $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $token);
        $this->assertStatus(200, $retry);
        $this->assertSame('paid', $retry->data()['order']['status']);
    }

    public function testCardValidation(): void
    {
        $token = $this->signUp();
        $order = $this->createOrder($token, $this->makeOffer(1), 1);

        $res = $this->post("/api/orders/{$order['id']}/pay", ['cardNumber' => '4242 4242 4242 4241', 'expiry' => '01/20', 'cvc' => '1', 'cardholder' => ''], $token);
        $this->assertError(422, 'validation_failed', $res);
        $this->assertSame(['cardNumber', 'expiry', 'cvc', 'cardholder'], array_keys($res->data()['error']['fields']));
        $this->assertSame('pending', $this->get("/api/orders/{$order['id']}", [], $token)->data()['order']['status']);
    }

    public function testOtherUserCannotSeeOrPayTheOrder(): void
    {
        $owner = $this->signUp('Owner');
        $intruder = $this->signUp('Intruder');
        $order = $this->createOrder($owner, $this->makeOffer(1), 1);

        $this->assertError(404, 'not_found', $this->get("/api/orders/{$order['id']}", [], $intruder));
        $this->assertError(404, 'not_found', $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $intruder));
        $this->assertSame([], $this->get('/api/orders', [], $intruder)->data()['items']);
        $this->assertError(404, 'not_found', $this->get('/api/orders/abc', [], $owner));
    }

    public function testExpiredReservationReleasesKeysAndBlocksPayment(): void
    {
        $slow = $this->signUp('Slow');
        $fast = $this->signUp('Fast');
        $offerId = $this->makeOffer(1);
        $order = $this->createOrder($slow, $offerId, 1);
        $this->assertSame(0, $this->stock($offerId));

        // Pretend 15 minutes passed.
        self::$db->prepare("UPDATE orders SET reserved_until = now() - interval '1 minute' WHERE id = :id")->execute([':id' => $order['id']]);
        self::$db->prepare("UPDATE keys SET reserved_until = now() - interval '1 minute' WHERE offer_id = :o")->execute([':o' => $offerId]);

        // The key is back in stock and another buyer can take it.
        $this->assertSame(1, $this->stock($offerId));
        $other = $this->createOrder($fast, $offerId, 1);
        $this->assertSame(0, $this->stock($offerId));

        // The slow buyer can no longer pay.
        $this->assertError(409, 'reservation_expired', $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $slow));
        $this->assertSame('cancelled', $this->get("/api/orders/{$order['id']}", [], $slow)->data()['order']['status']);

        // Cancelling the old order must not release the key now held by the other order.
        $this->assertSame(0, $this->stock($offerId));
        $paid = $this->post("/api/orders/{$other['id']}/pay", self::CARD_OK, $fast);
        $this->assertStatus(200, $paid);
        $this->assertCount(1, $paid->data()['order']['items'][0]['keys']);
    }

    public function testExpiredOrderWithUntouchedKeysIsCancelledOnPay(): void
    {
        $token = $this->signUp();
        $offerId = $this->makeOffer(2);
        $order = $this->createOrder($token, $offerId, 2);
        self::$db->prepare("UPDATE orders SET reserved_until = now() - interval '1 minute' WHERE id = :id")->execute([':id' => $order['id']]);
        self::$db->prepare("UPDATE keys SET reserved_until = now() - interval '1 minute' WHERE offer_id = :o")->execute([':o' => $offerId]);

        $this->assertError(409, 'reservation_expired', $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $token));
        $this->assertSame(0, (int) $this->scalar("SELECT count(*) FROM keys WHERE offer_id = :o AND status <> 'available'", [':o' => $offerId]));
        // Paying again stays an error.
        $this->assertError(409, 'reservation_expired', $this->post("/api/orders/{$order['id']}/pay", self::CARD_OK, $token));
    }
}
