/**
 * Identity end to end (Stage 7 exit criteria): rotation, reuse detection, lockout,
 * expiry, and per-resource authorisation enforced in the service layer.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import type { Response } from 'supertest';
import type { Express } from 'express';
import { createTestContext, type TestContext } from './helpers/harness.js';
import { createCapturingMailer, type CapturingMailer } from './helpers/capturing-mailer.js';
import { User, RefreshToken } from '../src/modules/auth/auth.model.js';

let ctx: TestContext;
let app: Express;
let mailer: CapturingMailer;

const creds = { email: 'ada@cartflow.test', password: 'password123', name: 'Ada Lovelace' };

beforeAll(async () => {
  mailer = createCapturingMailer();
  ctx = await createTestContext({ mailer });
  app = ctx.app;
});

afterAll(async () => {
  await ctx.teardown();
});

beforeEach(async () => {
  await User.deleteMany({});
  await RefreshToken.deleteMany({});
  mailer.verifications.length = 0;
  mailer.resets.length = 0;
});

function refreshCookie(res: Response): string | undefined {
  const raw = (res.headers['set-cookie'] as string[] | undefined) ?? [];
  const line = raw.find((c) => c.startsWith('cf_refresh='));
  return line?.split(';')[0]?.slice('cf_refresh='.length);
}

function register(over: Partial<typeof creds> = {}) {
  return request(app)
    .post('/api/auth/register')
    .send({ ...creds, ...over });
}

describe('register + login', () => {
  it('registers a user, returns an access token, and sets a refresh cookie', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe(creds.email);
    expect(res.body.user.emailVerified).toBe(false);
    expect(typeof res.body.accessToken).toBe('string');
    expect(refreshCookie(res)).toBeTruthy();
    expect(mailer.lastVerification()).toBeTruthy();
  });

  it('rejects a duplicate email', async () => {
    await register();
    const res = await register();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('logs in with correct credentials and serves /me with the bearer token', async () => {
    await register();
    const login = await request(app).post('/api/auth/login').send({
      email: creds.email,
      password: creds.password,
    });
    expect(login.status).toBe(200);
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(creds.email);
  });

  it('rejects a wrong password with 401', async () => {
    await register();
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: creds.email, password: 'wrong-password' });
    expect(res.status).toBe(401);
  });
});

describe('refresh rotation', () => {
  it('rotates the refresh token on every use', async () => {
    const reg = await register();
    const c1 = refreshCookie(reg);
    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', `cf_refresh=${c1}`);
    expect(r1.status).toBe(200);
    const c2 = refreshCookie(r1);
    expect(c2).toBeTruthy();
    expect(c2).not.toBe(c1);
    // The new cookie continues to work.
    const r2 = await request(app).post('/api/auth/refresh').set('Cookie', `cf_refresh=${c2}`);
    expect(r2.status).toBe(200);
  });

  it('detects reuse of a rotated token and revokes the whole family', async () => {
    const reg = await register();
    const c1 = refreshCookie(reg);
    const r1 = await request(app).post('/api/auth/refresh').set('Cookie', `cf_refresh=${c1}`);
    const c2 = refreshCookie(r1);

    // Replay the already-rotated c1 — reuse detected.
    const replay = await request(app).post('/api/auth/refresh').set('Cookie', `cf_refresh=${c1}`);
    expect(replay.status).toBe(401);

    // The family is now burned: even the "good" c2 no longer works.
    const afterBurn = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `cf_refresh=${c2}`);
    expect(afterBurn.status).toBe(401);
  });

  it('rejects an expired refresh token', async () => {
    const reg = await register();
    const c1 = refreshCookie(reg) as string;
    const id = c1.split('.')[0];
    await RefreshToken.updateOne(
      { _id: id },
      { $set: { expiresAt: new Date(Date.now() - 1_000) } },
    );
    const res = await request(app).post('/api/auth/refresh').set('Cookie', `cf_refresh=${c1}`);
    expect(res.status).toBe(401);
  });

  it('logout revokes the session', async () => {
    const reg = await register();
    const c1 = refreshCookie(reg);
    const out = await request(app).post('/api/auth/logout').set('Cookie', `cf_refresh=${c1}`);
    expect(out.status).toBe(204);
    const res = await request(app).post('/api/auth/refresh').set('Cookie', `cf_refresh=${c1}`);
    expect(res.status).toBe(401);
  });
});

describe('progressive lockout', () => {
  it('locks the account after repeated failures, then refuses even the right password', async () => {
    await register();
    for (let i = 0; i < 5; i += 1) {
      const bad = await request(app)
        .post('/api/auth/login')
        .send({ email: creds.email, password: 'nope-nope-nope' });
      expect(bad.status).toBe(401);
    }
    const locked = await request(app)
      .post('/api/auth/login')
      .send({ email: creds.email, password: creds.password });
    expect(locked.status).toBe(429);
    expect(locked.body.error.code).toBe('RATE_LIMITED');
  });
});

describe('per-resource authorisation (service layer)', () => {
  it("refuses to revoke another user's session with 403", async () => {
    const a = await register({ email: 'a@cartflow.test' });
    const b = await register({ email: 'b@cartflow.test' });

    const sessions = await request(app)
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${a.body.accessToken}`);
    expect(sessions.status).toBe(200);
    const familyA = sessions.body.sessions[0].id as string;

    // User B, with a perfectly valid token, targets user A's session.
    const res = await request(app)
      .delete(`/api/auth/sessions/${familyA}`)
      .set('Authorization', `Bearer ${b.body.accessToken}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');

    // A can revoke their own.
    const own = await request(app)
      .delete(`/api/auth/sessions/${familyA}`)
      .set('Authorization', `Bearer ${a.body.accessToken}`);
    expect(own.status).toBe(204);
  });
});

describe('email verification and password reset', () => {
  it('verifies an email with the mailed token', async () => {
    const reg = await register();
    const token = mailer.lastVerification() as string;
    const verify = await request(app).post('/api/auth/email/verify').send({ token });
    expect(verify.status).toBe(204);
    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.accessToken}`);
    expect(me.body.emailVerified).toBe(true);
  });

  it('resets the password, revokes old sessions, and rejects the old password', async () => {
    const reg = await register();
    const oldCookie = refreshCookie(reg);

    await request(app).post('/api/auth/password/forgot').send({ email: creds.email }).expect(202);
    const token = mailer.lastReset() as string;
    await request(app)
      .post('/api/auth/password/reset')
      .send({ token, password: 'brand-new-password' })
      .expect(204);

    // Old session no longer refreshes.
    const refreshed = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `cf_refresh=${oldCookie}`);
    expect(refreshed.status).toBe(401);

    // Old password fails; new password works.
    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: creds.email, password: creds.password });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: creds.email, password: 'brand-new-password' });
    expect(newLogin.status).toBe(200);
  });

  it('answers forgot-password with 202 even for an unknown email (no enumeration)', async () => {
    const res = await request(app)
      .post('/api/auth/password/forgot')
      .send({ email: 'nobody@cartflow.test' });
    expect(res.status).toBe(202);
    expect(mailer.resets).toHaveLength(0);
  });
});

describe('guest identity', () => {
  it('issues a signed guest cookie and reuses it when presented', async () => {
    const first = await request(app).get('/api/auth/me'); // 401, but guest cookie is set first
    const guestLine = ((first.headers['set-cookie'] as string[] | undefined) ?? []).find((c) =>
      c.startsWith('cf_guest='),
    );
    expect(guestLine).toBeTruthy();
    const guestValue = guestLine?.split(';')[0]?.slice('cf_guest='.length) as string;

    const second = await request(app).get('/api/auth/me').set('Cookie', `cf_guest=${guestValue}`);
    const reissued = ((second.headers['set-cookie'] as string[] | undefined) ?? []).find((c) =>
      c.startsWith('cf_guest='),
    );
    expect(reissued).toBeUndefined(); // existing guest id is kept, not replaced
  });
});
