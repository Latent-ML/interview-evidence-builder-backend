import { NextFunction, Request, Response } from 'express';
import { findPrincipalByToken } from '../db/auth';
import { Principal } from '../types';

declare global {
  namespace Express {
    interface Request {
      principal?: Principal;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authorization = req.header('Authorization') ?? '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1].trim();
  const principal = token ? findPrincipalByToken(token) : null;

  if (!principal) {
    res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: 'Unauthorized' });
    return;
  }

  req.principal = principal;
  next();
}

export function getPrincipal(req: Request): Principal {
  if (!req.principal) throw new Error('Request principal is not set');
  return req.principal;
}
