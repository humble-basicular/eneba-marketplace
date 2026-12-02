<?php

declare(strict_types=1);

namespace App\Http;

use RuntimeException;

/**
 * Thrown anywhere in a request to stop and answer with a contract-shaped
 * error: {"error": {"code", "message", "fields"?}}. The App turns it into a
 * Response, so services do not need to know about HTTP responses.
 */
final class HttpException extends RuntimeException
{
    /** @param array<string,string>|null $fields per-field messages (validation, stock) */
    public function __construct(
        public readonly int $status,
        public readonly string $errorCode,
        string $message,
        public readonly ?array $fields = null,
    ) {
        parent::__construct($message);
    }

    public static function notFound(string $message = 'Not found.'): self
    {
        return new self(404, 'not_found', $message);
    }

    public static function unauthorized(string $message = 'Sign in required.'): self
    {
        return new self(401, 'unauthorized', $message);
    }

    /** @param array<string,string> $fields */
    public static function validation(array $fields): self
    {
        return new self(422, 'validation_failed', 'Some fields are invalid.', $fields);
    }

    public function toResponse(): Response
    {
        return Response::error($this->status, $this->errorCode, $this->getMessage(), $this->fields);
    }
}
