import type { Request } from "express";

export function getClientInfo(req: Request) {
  // Gunakan req.ip hasil Express (menghormati "trust proxy") alih-alih
  // mem-parsing mentah header X-Forwarded-For yang mudah dipalsukan.
  const ip = req.ip || req.socket.remoteAddress || undefined;
  const userAgent = req.headers["user-agent"]?.toString();
  return { ipAddress: ip, userAgent };
}
