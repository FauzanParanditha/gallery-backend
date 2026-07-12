import { ENV } from "@/config/env";
import { Unauthorized } from "@/libs/errors";
import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export interface RequestUser {
  id: string;
  role: "admin";
}
export function authGuard(req: Request, _res: Response, next: NextFunction) {
  const token =
    req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
  if (!token) throw Unauthorized();
  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET, {
      algorithms: ["HS256"],
    }) as RequestUser;
    (req as any).user = payload;
    next();
  } catch {
    throw Unauthorized();
  }
}

/**
 * Auth opsional: bila token valid, set req.user (mis. admin) sehingga handler
 * bisa mengembalikan data lengkap. Bila token tidak ada / tidak valid, lanjut
 * sebagai pengunjung publik tanpa melempar error.
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token =
    req.cookies?.token || req.headers.authorization?.replace("Bearer ", "");
  if (!token) return next();
  try {
    const payload = jwt.verify(token, ENV.JWT_SECRET, {
      algorithms: ["HS256"],
    }) as RequestUser;
    (req as any).user = payload;
  } catch {
    // abaikan token tidak valid; perlakukan sebagai publik
  }
  next();
}
