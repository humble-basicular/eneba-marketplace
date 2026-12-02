<?php

declare(strict_types=1);

namespace App\Services;

use App\Http\HttpException;
use PDO;
use Throwable;

/**
 * Checkout: create an order (reserve keys), pay it (sell keys), read orders.
 *
 * How double-selling is prevented
 * --------------------------------
 * Each key is a row. Creating an order runs in one transaction and picks keys
 * with `SELECT ... FOR UPDATE SKIP LOCKED`:
 *   - FOR UPDATE locks the chosen rows until COMMIT, so no other transaction
 *     can reserve the same key;
 *   - SKIP LOCKED makes a parallel buyer skip rows someone else is taking
 *     instead of waiting, so two checkouts never block each other and never
 *     get the same key.
 * Reserved keys carry `reserved_until` (15 min). After that they count as
 * available again (see the offer_stock view) and the next buyer may take
 * them; paying an order whose reservation ran out gives 409.
 */
final class OrderService
{
    public const RESERVATION_MINUTES = 15;
    private const MAX_LINES = 20;
    /** At most this many keys per order, so one buyer cannot lock a whole offer's stock. */
    public const MAX_KEYS_PER_ORDER = 10;

    public function __construct(
        private PDO $db,
        private CatalogService $catalog,
        private PaymentGateway $payments,
    ) {
    }

    // ------------------------------------------------------------ create

    public function create(int $userId, array $input): array
    {
        $lines = $this->validateLines($input['items'] ?? null);

        $this->db->beginTransaction();
        try {
            // One pending reservation per user: a new checkout replaces the old
            // one ("back to cart, change it, order again"). Its keys are freed
            // first, so the new order can pick them up again. FOR UPDATE waits
            // for a payment running right now; the status re-check then skips
            // an order that just got paid. If this order fails, the rollback
            // restores the old reservation.
            $stmt = $this->db->prepare(
                "SELECT id FROM orders WHERE user_id = :u AND status = 'pending' FOR UPDATE"
            );
            $stmt->execute([':u' => $userId]);
            foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $pendingId) {
                $this->cancel((int) $pendingId);
            }

            // Server-side prices: whatever the browser cart said is ignored.
            $sql = new Sql();
            $stmt = $this->db->prepare(
                'SELECT id, product_id, seller_id, price_cents FROM offers WHERE id IN (' .
                $sql->bindList(array_keys($lines)) . ')'
            );
            $stmt->execute($sql->params);
            $offers = [];
            foreach ($stmt->fetchAll() as $o) {
                $offers[(int) $o['id']] = $o;
            }
            $unknown = array_diff(array_keys($lines), array_keys($offers));
            if ($unknown) {
                $fields = [];
                foreach ($unknown as $offerId) {
                    $fields[(string) $offerId] = 'This offer does not exist.';
                }
                throw HttpException::validation($fields);
            }

            // Lock the keys we want. Locked-by-others rows are skipped, so
            // getting fewer rows than asked means "not enough stock".
            $pick = $this->db->prepare(
                "SELECT id FROM keys
                 WHERE offer_id = :offer
                   AND (status = 'available' OR (status = 'reserved' AND reserved_until < now()))
                 ORDER BY id
                 LIMIT :qty
                 FOR UPDATE SKIP LOCKED"
            );
            $picked = [];
            $shortages = [];
            foreach ($lines as $offerId => $quantity) {
                $pick->execute([':offer' => $offerId, ':qty' => $quantity]);
                $ids = array_map('intval', $pick->fetchAll(PDO::FETCH_COLUMN));
                if (count($ids) < $quantity) {
                    $shortages[(string) $offerId] = count($ids) === 0
                        ? 'Sold out.'
                        : sprintf('Only %d left.', count($ids));
                }
                $picked[$offerId] = $ids;
            }
            if ($shortages) {
                throw new HttpException(409, 'out_of_stock', 'Some items are no longer available in that quantity.', $shortages);
            }

            $total = 0;
            foreach ($lines as $offerId => $quantity) {
                $total += (int) $offers[$offerId]['price_cents'] * $quantity;
            }

            $stmt = $this->db->prepare(
                "INSERT INTO orders (user_id, total_cents, reserved_until)
                 VALUES (:u, :t, now() + make_interval(mins => :m))
                 RETURNING id, reserved_until"
            );
            $stmt->execute([':u' => $userId, ':t' => $total, ':m' => self::RESERVATION_MINUTES]);
            $order = $stmt->fetch();
            $orderId = (int) $order['id'];

            $insertItem = $this->db->prepare(
                'INSERT INTO order_items (order_id, offer_id, product_id, seller_id, unit_price_cents, quantity)
                 VALUES (:o, :offer, :p, :s, :price, :q) RETURNING id'
            );
            $reserve = $this->db->prepare(
                "UPDATE keys SET status = 'reserved', reserved_until = :until, order_item_id = :item
                 WHERE id = ANY(CAST(:ids AS bigint[]))"
            );
            foreach ($lines as $offerId => $quantity) {
                $offer = $offers[$offerId];
                $insertItem->execute([
                    ':o' => $orderId, ':offer' => $offerId, ':p' => $offer['product_id'],
                    ':s' => $offer['seller_id'], ':price' => $offer['price_cents'], ':q' => $quantity,
                ]);
                $itemId = (int) $insertItem->fetchColumn();
                $reserve->execute([
                    ':until' => $order['reserved_until'],
                    ':item' => $itemId,
                    ':ids' => '{' . implode(',', $picked[$offerId]) . '}',
                ]);
            }

            $this->db->commit();
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }

        return $this->get($userId, $orderId);
    }

    /**
     * Checks the items array and merges repeated offers into one line.
     * @return array<int,int> offerId => quantity
     */
    private function validateLines(mixed $items): array
    {
        if (!is_array($items) || $items === [] || !array_is_list($items)) {
            throw HttpException::validation(['items' => 'Add at least one item.']);
        }
        if (count($items) > self::MAX_LINES) {
            throw HttpException::validation(['items' => 'Too many lines in one order.']);
        }
        $lines = [];
        $errors = [];
        foreach ($items as $i => $item) {
            $offerId = $item['offerId'] ?? null;
            $quantity = $item['quantity'] ?? null;
            if (!is_int($offerId) || $offerId < 1) {
                $errors["items.$i.offerId"] = 'offerId must be a positive integer.';
                continue;
            }
            if (!is_int($quantity) || $quantity < 1 || $quantity > 10) {
                $errors["items.$i.quantity"] = 'Quantity must be between 1 and 10.';
                continue;
            }
            $lines[$offerId] = ($lines[$offerId] ?? 0) + $quantity;
            if ($lines[$offerId] > 10) {
                $errors["items.$i.quantity"] = 'Quantity must be between 1 and 10.';
            }
        }
        if ($errors) {
            throw HttpException::validation($errors);
        }
        if (array_sum($lines) > self::MAX_KEYS_PER_ORDER) {
            throw HttpException::validation([
                'items' => sprintf('At most %d keys per order.', self::MAX_KEYS_PER_ORDER),
            ]);
        }
        return $lines;
    }

    // ------------------------------------------------------------ pay

    public function pay(int $userId, int $orderId, array $input): array
    {
        $now = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        $expired = false;

        $this->db->beginTransaction();
        try {
            // Row lock on the order: two "Pay" clicks run one after the other,
            // so the second one sees status = paid and just returns it.
            $stmt = $this->db->prepare(
                'SELECT id, user_id, status, total_cents, reserved_until > now() AS still_reserved
                 FROM orders WHERE id = :id FOR UPDATE'
            );
            $stmt->execute([':id' => $orderId]);
            $order = $stmt->fetch();
            if (!$order || (int) $order['user_id'] !== $userId) {
                throw HttpException::notFound('Order not found.');
            }

            if ($order['status'] === 'paid') {
                $this->db->commit();
                return $this->get($userId, $orderId);   // idempotent
            }
            if ($order['status'] === 'cancelled') {
                // The only way an order gets cancelled here is an expired reservation.
                throw new HttpException(409, 'reservation_expired', 'The reservation expired. Please place the order again.');
            }

            $card = $this->payments->validate($input, $now);

            // Lock the keys this order still holds. If time ran out or another
            // buyer already took an expired key, the order cannot be paid.
            $stmt = $this->db->prepare(
                "SELECT k.id FROM keys k JOIN order_items oi ON oi.id = k.order_item_id
                 WHERE oi.order_id = :id AND k.status = 'reserved' AND k.reserved_until > now()
                 FOR UPDATE OF k"
            );
            $stmt->execute([':id' => $orderId]);
            $keyIds = array_map('intval', $stmt->fetchAll(PDO::FETCH_COLUMN));
            $needed = (int) $this->value('SELECT sum(quantity) FROM order_items WHERE order_id = :id', [':id' => $orderId]);

            if (!$order['still_reserved'] || count($keyIds) < $needed) {
                $this->cancel($orderId);
                $this->db->commit();
                $expired = true;
            } elseif (!$this->payments->charge($card['number'], (int) $order['total_cents'])) {
                $this->db->rollBack();   // nothing changed; order stays pending and can be retried
                throw new HttpException(402, 'card_declined', 'Your card was declined.');
            } else {
                $this->db->prepare(
                    "UPDATE keys SET status = 'sold', sold_at = now(), reserved_until = NULL
                     WHERE id = ANY(CAST(:ids AS bigint[]))"
                )->execute([':ids' => '{' . implode(',', $keyIds) . '}']);
                $this->db->prepare(
                    "UPDATE orders SET status = 'paid', paid_at = now(), payment_last4 = :l4 WHERE id = :id"
                )->execute([':l4' => $card['last4'], ':id' => $orderId]);
                $this->db->commit();
            }
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }

        if ($expired) {
            throw new HttpException(409, 'reservation_expired', 'The reservation expired. Please place the order again.');
        }
        return $this->get($userId, $orderId);
    }

    /**
     * Cancels a pending order and gives back the keys it still holds.
     * Must run inside a transaction. The status guard means a paid (or
     * already cancelled) order is never touched, whatever the caller saw.
     */
    private function cancel(int $orderId): void
    {
        $stmt = $this->db->prepare(
            "UPDATE orders SET status = 'cancelled' WHERE id = :id AND status = 'pending' RETURNING id"
        );
        $stmt->execute([':id' => $orderId]);
        if ($stmt->fetchColumn() === false) {
            return;
        }
        $this->db->prepare(
            "UPDATE keys SET status = 'available', reserved_until = NULL, order_item_id = NULL
             WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id = :id)
               AND status = 'reserved'"
        )->execute([':id' => $orderId]);
    }

    /**
     * Lazily cancels this user's pending orders whose reservation ran out.
     * Rows are locked (SKIP LOCKED: an order being paid right now is left
     * alone) and cancel() re-checks the status, so a paid order cannot flip
     * to cancelled.
     */
    private function expireStale(int $userId): void
    {
        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare(
                "SELECT id FROM orders
                 WHERE user_id = :u AND status = 'pending' AND reserved_until <= now()
                 FOR UPDATE SKIP LOCKED"
            );
            $stmt->execute([':u' => $userId]);
            foreach ($stmt->fetchAll(PDO::FETCH_COLUMN) as $id) {
                $this->cancel((int) $id);
            }
            $this->db->commit();
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    // ------------------------------------------------------------ read

    public function list(int $userId): array
    {
        $this->expireStale($userId);
        $stmt = $this->db->prepare(
            'SELECT o.id, o.status, o.total_cents, o.created_at, COALESCE(sum(oi.quantity), 0)::int AS items_count
             FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
             WHERE o.user_id = :u
             GROUP BY o.id
             ORDER BY o.created_at DESC, o.id DESC'
        );
        $stmt->execute([':u' => $userId]);
        return ['items' => array_map(static fn (array $r) => [
            'id' => (int) $r['id'],
            'status' => $r['status'],
            'totalCents' => (int) $r['total_cents'],
            'createdAt' => HomeService::isoUtc($r['created_at']),
            'itemsCount' => (int) $r['items_count'],
        ], $stmt->fetchAll())];
    }

    /** One order with items and (when paid) keys. 404 when it is not this user's. */
    public function get(int $userId, int $orderId): array
    {
        $this->expireStale($userId);
        $stmt = $this->db->prepare(
            'SELECT id, user_id, status, total_cents, created_at, paid_at, payment_last4, reserved_until
             FROM orders WHERE id = :id'
        );
        $stmt->execute([':id' => $orderId]);
        $order = $stmt->fetch();
        if (!$order || (int) $order['user_id'] !== $userId) {
            // 404 rather than 403 so other users' order ids are not confirmed to exist.
            throw HttpException::notFound('Order not found.');
        }

        $stmt = $this->db->prepare(
            'SELECT oi.id, oi.product_id, oi.unit_price_cents, oi.quantity,
                    se.id AS seller_id, se.name AS seller_name, se.rating AS seller_rating,
                    se.ratings_count AS seller_ratings_count, se.country AS seller_country
             FROM order_items oi JOIN sellers se ON se.id = oi.seller_id
             WHERE oi.order_id = :id ORDER BY oi.id'
        );
        $stmt->execute([':id' => $orderId]);
        $items = $stmt->fetchAll();

        $cards = $this->catalog->cardsByIds(array_map(fn ($i) => (int) $i['product_id'], $items));

        // Keys are revealed only after payment.
        $keysByItem = [];
        if ($order['status'] === 'paid') {
            $stmt = $this->db->prepare(
                "SELECT k.order_item_id, k.code FROM keys k JOIN order_items oi ON oi.id = k.order_item_id
                 WHERE oi.order_id = :id AND k.status = 'sold' ORDER BY k.id"
            );
            $stmt->execute([':id' => $orderId]);
            foreach ($stmt->fetchAll() as $k) {
                $keysByItem[(int) $k['order_item_id']][] = $k['code'];
            }
        }

        return ['order' => [
            'id' => (int) $order['id'],
            'status' => $order['status'],
            'totalCents' => (int) $order['total_cents'],
            'createdAt' => HomeService::isoUtc($order['created_at']),
            'paidAt' => $order['paid_at'] ? HomeService::isoUtc($order['paid_at']) : null,
            'paymentLast4' => $order['payment_last4'],
            // Extra field (not in the contract): lets the UI show a countdown.
            'reservedUntil' => $order['status'] === 'pending' ? HomeService::isoUtc($order['reserved_until']) : null,
            'items' => array_map(fn (array $i) => [
                'id' => (int) $i['id'],
                'product' => $cards[(int) $i['product_id']],
                'seller' => CatalogService::sellerFrom($i),
                'unitPriceCents' => (int) $i['unit_price_cents'],
                'quantity' => (int) $i['quantity'],
                'keys' => $keysByItem[(int) $i['id']] ?? [],
            ], $items),
        ]];
    }

    private function value(string $query, array $params): mixed
    {
        $stmt = $this->db->prepare($query);
        $stmt->execute($params);
        return $stmt->fetchColumn();
    }
}
