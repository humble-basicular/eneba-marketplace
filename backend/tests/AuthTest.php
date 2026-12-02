<?php

declare(strict_types=1);

namespace Tests;

final class AuthTest extends ApiTestCase
{
    public function testRegisterLoginMeLogout(): void
    {
        $res = $this->post('/api/auth/register', ['email' => 'Ada@Example.com', 'password' => 'secret123', 'displayName' => 'Ada']);
        $this->assertStatus(201, $res);
        $data = $res->data();
        $this->assertSame(['token', 'user'], array_keys($data));
        $this->assertSame(['id', 'email', 'displayName'], array_keys($data['user']));
        $this->assertSame('ada@example.com', $data['user']['email']);
        $this->assertMatchesRegularExpression('/^[0-9a-f]{64}$/', $data['token']);

        // Only the hash is stored.
        $this->assertSame(1, (int) $this->scalar('SELECT count(*) FROM auth_tokens WHERE token_hash = :h', [':h' => hash('sha256', $data['token'])]));
        $this->assertSame(0, (int) $this->scalar('SELECT count(*) FROM auth_tokens WHERE token_hash = :h', [':h' => $data['token']]));

        $login = $this->post('/api/auth/login', ['email' => 'ada@example.com', 'password' => 'secret123']);
        $this->assertStatus(200, $login);
        $token = $login->data()['token'];
        $this->assertNotSame($data['token'], $token);

        $me = $this->get('/api/auth/me', [], $token);
        $this->assertStatus(200, $me);
        $this->assertSame('Ada', $me->data()['user']['displayName']);

        $logout = $this->post('/api/auth/logout', null, $token);
        $this->assertStatus(204, $logout);
        $this->assertError(401, 'unauthorized', $this->get('/api/auth/me', [], $token));

        // The other session is still valid.
        $this->assertStatus(200, $this->get('/api/auth/me', [], $data['token']));
    }

    public function testDuplicateEmail(): void
    {
        $body = ['email' => 'dup@example.com', 'password' => 'secret123', 'displayName' => 'Dup'];
        $this->assertStatus(201, $this->post('/api/auth/register', $body));
        $body['email'] = 'DUP@example.com';
        $this->assertError(409, 'email_taken', $this->post('/api/auth/register', $body));
    }

    public function testValidation(): void
    {
        $res = $this->post('/api/auth/register', ['email' => 'nope', 'password' => 'short', 'displayName' => '']);
        $this->assertError(422, 'validation_failed', $res);
        $this->assertSame(['email', 'password', 'displayName'], array_keys($res->data()['error']['fields']));
    }

    public function testWrongPassword(): void
    {
        $this->post('/api/auth/register', ['email' => 'bob@example.com', 'password' => 'secret123', 'displayName' => 'Bob']);
        $this->assertError(401, 'invalid_credentials', $this->post('/api/auth/login', ['email' => 'bob@example.com', 'password' => 'wrong-one']));
        $this->assertError(401, 'invalid_credentials', $this->post('/api/auth/login', ['email' => 'nobody@example.com', 'password' => 'secret123']));
    }

    public function testMissingOrBadOrExpiredToken(): void
    {
        $this->assertError(401, 'unauthorized', $this->get('/api/auth/me'));
        $this->assertError(401, 'unauthorized', $this->get('/api/auth/me', [], 'not-a-token'));

        $token = $this->signUp();
        self::$db->prepare("UPDATE auth_tokens SET expires_at = now() - interval '1 second' WHERE token_hash = :h")
            ->execute([':h' => hash('sha256', $token)]);
        $this->assertError(401, 'unauthorized', $this->get('/api/auth/me', [], $token));
    }

    public function testInvalidJson(): void
    {
        $res = (new \App\App(fn () => self::$db))->handle(new \App\Http\Request('POST', '/api/auth/login', [], [], '{oops'));
        $this->assertError(400, 'invalid_json', $res);
    }

    public function testLoginIsThrottledPerEmail(): void
    {
        $this->post('/api/auth/register', ['email' => 'eve@example.com', 'password' => 'secret123', 'displayName' => 'Eve']);
        for ($i = 0; $i < 10; $i++) {
            $this->assertError(401, 'invalid_credentials', $this->post('/api/auth/login', ['email' => 'eve@example.com', 'password' => 'guess' . $i]));
        }
        // Even the right password is refused while locked out.
        $this->assertError(429, 'too_many_attempts', $this->post('/api/auth/login', ['email' => 'EVE@example.com', 'password' => 'secret123']));

        // Other accounts are not affected.
        $this->post('/api/auth/register', ['email' => 'zed@example.com', 'password' => 'secret123', 'displayName' => 'Zed']);
        $this->assertStatus(200, $this->post('/api/auth/login', ['email' => 'zed@example.com', 'password' => 'secret123']));

        // After the window passes, logging in works again and resets the counter.
        self::$db->exec("UPDATE login_attempts SET created_at = now() - interval '16 minutes' WHERE email = 'eve@example.com'");
        $this->assertStatus(200, $this->post('/api/auth/login', ['email' => 'eve@example.com', 'password' => 'secret123']));
        $this->assertSame(0, (int) $this->scalar("SELECT count(*) FROM login_attempts WHERE email = 'eve@example.com'"));
    }
}
