<?php

declare(strict_types=1);

namespace App\Services;

use App\Http\HttpException;
use PDO;
use PDOException;

/**
 * Accounts and opaque bearer tokens.
 *
 * Why opaque tokens and not JWT: logout must really revoke a session, and a
 * DB lookup per request is cheap here. The client gets 32 random bytes (hex);
 * the DB keeps only sha256(token), so stolen DB rows cannot be replayed.
 */
final class AuthService
{
    private const TOKEN_DAYS = 30;
    /** More failed logins than this for one email within the window -> 429. */
    public const MAX_FAILED_LOGINS = 10;
    public const FAILED_LOGIN_WINDOW_MINUTES = 15;

    public function __construct(private PDO $db)
    {
    }

    public function register(array $input): array
    {
        $email = strtolower(trim((string) ($input['email'] ?? '')));
        $password = $input['password'] ?? '';
        $displayName = trim((string) ($input['displayName'] ?? ''));

        $errors = [];
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
            $errors['email'] = 'Enter a valid email address.';
        }
        if (!is_string($password) || strlen($password) < 8) {
            $errors['password'] = 'Password must be at least 8 characters.';
        } elseif (strlen($password) > 72) {
            // bcrypt ignores everything after 72 bytes; refuse instead of silently truncating.
            $errors['password'] = 'Password must be at most 72 characters.';
        }
        if ($displayName === '' || mb_strlen($displayName) > 50) {
            $errors['displayName'] = 'Display name must be 1-50 characters.';
        }
        if ($errors) {
            throw HttpException::validation($errors);
        }

        try {
            $stmt = $this->db->prepare(
                'INSERT INTO users (email, password_hash, display_name) VALUES (:e, :h, :n)
                 RETURNING id, email, display_name'
            );
            $stmt->execute([':e' => $email, ':h' => password_hash($password, PASSWORD_DEFAULT), ':n' => $displayName]);
        } catch (PDOException $e) {
            // 23505 = unique_violation. Relying on the constraint (not a SELECT
            // first) is race-free when two sign-ups use the same email at once.
            if ($e->getCode() === '23505') {
                throw new HttpException(409, 'email_taken', 'An account with this email already exists.', [
                    'email' => 'This email is already registered.',
                ]);
            }
            throw $e;
        }
        $user = $stmt->fetch();

        return ['token' => $this->issueToken((int) $user['id']), 'user' => self::userFrom($user)];
    }

    public function login(array $input): array
    {
        $email = strtolower(trim((string) ($input['email'] ?? '')));
        $password = (string) ($input['password'] ?? '');

        // Throttle per email: slows down password guessing against one account.
        // Counted before checking the password, so a locked-out guesser learns nothing.
        // A per-email advisory lock makes "count, then record the failure" atomic, so
        // a burst of parallel guesses cannot all slip in under the limit.
        $this->db->beginTransaction();
        try {
            $this->db->prepare('SELECT pg_advisory_xact_lock(hashtext(:e))')->execute([':e' => $email]);
            $stmt = $this->db->prepare(
                'SELECT count(*) FROM login_attempts
                 WHERE email = :e AND created_at > now() - make_interval(mins => :m)'
            );
            $stmt->execute([':e' => $email, ':m' => self::FAILED_LOGIN_WINDOW_MINUTES]);
            if ((int) $stmt->fetchColumn() >= self::MAX_FAILED_LOGINS) {
                throw new HttpException(429, 'too_many_attempts', 'Too many failed sign-in attempts. Try again in a few minutes.');
            }

            $stmt = $this->db->prepare('SELECT id, email, display_name, password_hash FROM users WHERE email = :e');
            $stmt->execute([':e' => $email]);
            $user = $stmt->fetch();

            // Same error for "no such user" and "wrong password": do not reveal which emails exist.
            if (!$user || !password_verify($password, $user['password_hash'])) {
                $this->db->prepare('INSERT INTO login_attempts (email) VALUES (:e)')->execute([':e' => $email]);
                // Housekeeping: old rows are useless once outside the window.
                $this->db->exec("DELETE FROM login_attempts WHERE created_at < now() - interval '1 day'");
                $this->db->commit(); // keep the recorded failure
                throw new HttpException(401, 'invalid_credentials', 'Email or password is incorrect.');
            }
            // A successful login resets the counter.
            $this->db->prepare('DELETE FROM login_attempts WHERE email = :e')->execute([':e' => $email]);
            $this->db->commit();
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
        return ['token' => $this->issueToken((int) $user['id']), 'user' => self::userFrom($user)];
    }

    /** The signed-in user for this token, or null when missing/expired/revoked. */
    public function userForToken(?string $token): ?array
    {
        if ($token === null || $token === '') {
            return null;
        }
        $stmt = $this->db->prepare(
            'SELECT u.id, u.email, u.display_name
             FROM auth_tokens t JOIN users u ON u.id = t.user_id
             WHERE t.token_hash = :h AND t.revoked_at IS NULL AND t.expires_at > now()'
        );
        $stmt->execute([':h' => hash('sha256', $token)]);
        $user = $stmt->fetch();
        return $user ? self::userFrom($user) : null;
    }

    public function logout(string $token): void
    {
        $stmt = $this->db->prepare(
            'UPDATE auth_tokens SET revoked_at = now() WHERE token_hash = :h AND revoked_at IS NULL'
        );
        $stmt->execute([':h' => hash('sha256', $token)]);
    }

    private function issueToken(int $userId): string
    {
        $token = bin2hex(random_bytes(32));
        $stmt = $this->db->prepare(
            "INSERT INTO auth_tokens (user_id, token_hash, expires_at)
             VALUES (:u, :h, now() + make_interval(days => :d))"
        );
        $stmt->execute([':u' => $userId, ':h' => hash('sha256', $token), ':d' => self::TOKEN_DAYS]);
        return $token;
    }

    public static function userFrom(array $r): array
    {
        return ['id' => (int) $r['id'], 'email' => $r['email'], 'displayName' => $r['display_name']];
    }
}
