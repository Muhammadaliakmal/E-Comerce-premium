/**
 * The one error type (Article VII).
 */
import { describe, it, expect } from 'vitest';
import { AppError, ErrorCode } from '../src/lib/app-error.js';

describe('AppError', () => {
  it('maps each code to the right status', () => {
    expect(AppError.validation().status).toBe(400);
    expect(AppError.unauthorized().status).toBe(401);
    expect(AppError.forbidden().status).toBe(403);
    expect(AppError.notFound().status).toBe(404);
    expect(AppError.conflict().status).toBe(409);
    expect(AppError.serviceUnavailable().status).toBe(503);
  });

  it('carries a stable code and optional client-safe details', () => {
    const err = AppError.validation('bad', [{ path: 'body.email', message: 'required' }]);
    expect(err.code).toBe(ErrorCode.VALIDATION_FAILED);
    expect(err.details).toEqual([{ path: 'body.email', message: 'required' }]);
    expect(err.expected).toBe(true);
  });

  it('recognises its own instances and rejects others', () => {
    expect(AppError.is(AppError.notFound())).toBe(true);
    expect(AppError.is(new Error('plain'))).toBe(false);
    expect(AppError.is('nope')).toBe(false);
  });

  it('keeps the underlying cause off the public surface', () => {
    const err = new AppError(ErrorCode.INTERNAL, 'boom', { cause: new Error('secret') });
    expect(err.details).toBeUndefined();
    expect(err.message).toBe('boom');
  });
});
