/**
 * Identity HTTP adapters. Controllers translate HTTP ↔ service and own cookie I/O;
 * they hold no business logic and never touch the database (Article VII).
 */
import type { Request, RequestHandler } from 'express';
import type {
  EmailVerification,
  LoginInput,
  PasswordReset,
  PasswordResetRequest,
  RegisterInput,
  SessionIdParam,
} from '@cartflow/contracts';
import { AppError } from '../../lib/app-error.js';
import { REFRESH_COOKIE, clearRefreshCookie, setRefreshCookie } from './cookies.js';
import type { AuthContext, AuthService } from './auth.service.js';

function context(req: Request): AuthContext {
  return {
    userAgent: req.header('user-agent') ?? null,
    ip: req.ip ?? null,
    guestId: req.guestId ?? null,
  };
}

function refreshCookie(req: Request): string | undefined {
  const raw = req.cookies?.[REFRESH_COOKIE];
  return typeof raw === 'string' ? raw : undefined;
}

/** The authenticated user id, or a 401 — a guard for the protected handlers. */
function requireUserId(req: Request): string {
  if (!req.user) throw AppError.unauthorized();
  return req.user.id;
}

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
  refresh: RequestHandler;
  logout: RequestHandler;
  requestPasswordReset: RequestHandler;
  resetPassword: RequestHandler;
  verifyEmail: RequestHandler;
  me: RequestHandler;
  listSessions: RequestHandler;
  revokeSession: RequestHandler;
}

export function createAuthController(service: AuthService): AuthController {
  const register: RequestHandler = async (req, res) => {
    const issued = await service.register(req.validated?.body as RegisterInput, context(req));
    setRefreshCookie(res, issued.refresh);
    res.status(201).json(issued.result);
  };

  const login: RequestHandler = async (req, res) => {
    const issued = await service.login(req.validated?.body as LoginInput, context(req));
    setRefreshCookie(res, issued.refresh);
    res.status(200).json(issued.result);
  };

  const refresh: RequestHandler = async (req, res) => {
    const issued = await service.refresh(refreshCookie(req), context(req));
    setRefreshCookie(res, issued.refresh);
    res.status(200).json(issued.result);
  };

  const logout: RequestHandler = async (req, res) => {
    await service.logout(refreshCookie(req));
    clearRefreshCookie(res);
    res.status(204).end();
  };

  const requestPasswordReset: RequestHandler = async (req, res) => {
    const { email } = req.validated?.body as PasswordResetRequest;
    await service.requestPasswordReset(email);
    // Always 202, whether or not the email is registered (no enumeration).
    res.status(202).json({ status: 'accepted' });
  };

  const resetPassword: RequestHandler = async (req, res) => {
    const { token, password } = req.validated?.body as PasswordReset;
    await service.resetPassword(token, password);
    res.status(204).end();
  };

  const verifyEmail: RequestHandler = async (req, res) => {
    const { token } = req.validated?.body as EmailVerification;
    await service.verifyEmail(token);
    res.status(204).end();
  };

  const me: RequestHandler = async (req, res) => {
    res.status(200).json(await service.me(requireUserId(req)));
  };

  const listSessions: RequestHandler = async (req, res) => {
    const userId = requireUserId(req);
    const currentFamilyId = await service.currentFamily(refreshCookie(req));
    res.status(200).json(await service.listSessions(userId, currentFamilyId));
  };

  const revokeSession: RequestHandler = async (req, res) => {
    const userId = requireUserId(req);
    const { id } = req.validated?.params as SessionIdParam;
    await service.revokeSession(userId, id);
    res.status(204).end();
  };

  return {
    register,
    login,
    refresh,
    logout,
    requestPasswordReset,
    resetPassword,
    verifyEmail,
    me,
    listSessions,
    revokeSession,
  };
}
