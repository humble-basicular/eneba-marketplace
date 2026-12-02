<?php

declare(strict_types=1);

namespace App\Services;

use App\Http\HttpException;

/**
 * Simulated card processor (no real money moves).
 *
 * validate() does the checks a checkout form does before calling a provider:
 * Luhn checksum, expiry in the future, CVC and name present.
 * charge() plays the provider: 4000 0000 0000 0002 is declined, every other
 * valid card (e.g. 4242 4242 4242 4242) is approved - same idea as Stripe's
 * test cards.
 */
final class PaymentGateway
{
    public const DECLINED_CARD = '4000000000000002';

    /**
     * @return array{number:string,last4:string}
     * @throws HttpException 422 with per-field messages
     */
    public function validate(array $input, \DateTimeImmutable $now): array
    {
        $number = preg_replace('/[\s-]+/', '', (string) ($input['cardNumber'] ?? ''));
        $expiry = trim((string) ($input['expiry'] ?? ''));
        $cvc = trim((string) ($input['cvc'] ?? ''));
        $holder = trim((string) ($input['cardholder'] ?? ''));

        $errors = [];
        if (!preg_match('/^\d{12,19}$/', $number) || !self::luhnValid($number)) {
            $errors['cardNumber'] = 'Card number is invalid.';
        }
        if (!preg_match('#^(\d{2})/(\d{2})$#', $expiry, $m) || (int) $m[1] < 1 || (int) $m[1] > 12) {
            $errors['expiry'] = 'Use MM/YY.';
        } else {
            // A card is valid through the last day of its expiry month.
            $firstOfNextMonth = (new \DateTimeImmutable(sprintf('20%s-%s-01', $m[2], $m[1]), new \DateTimeZone('UTC')))
                ->modify('+1 month');
            if ($firstOfNextMonth <= $now) {
                $errors['expiry'] = 'Card has expired.';
            }
        }
        if (!preg_match('/^\d{3,4}$/', $cvc)) {
            $errors['cvc'] = 'CVC must be 3 or 4 digits.';
        }
        if ($holder === '') {
            $errors['cardholder'] = 'Enter the name on the card.';
        }
        if ($errors) {
            throw HttpException::validation($errors);
        }
        return ['number' => $number, 'last4' => substr($number, -4)];
    }

    /** @return bool true = approved */
    public function charge(string $cardNumber, int $amountCents): bool
    {
        return $cardNumber !== self::DECLINED_CARD;
    }

    /** Luhn mod-10 checksum used by all card networks to catch typos. */
    public static function luhnValid(string $digits): bool
    {
        $sum = 0;
        $double = false;
        for ($i = strlen($digits) - 1; $i >= 0; $i--) {
            $d = (int) $digits[$i];
            if ($double) {
                $d *= 2;
                if ($d > 9) {
                    $d -= 9;
                }
            }
            $sum += $d;
            $double = !$double;
        }
        return $sum % 10 === 0;
    }
}
