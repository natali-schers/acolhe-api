import { createHash } from "node:crypto";
import { createMiddleware } from "hono/factory";
import { prisma } from "../lib/prisma";

export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export type AuthEnv = { Variables: { userId: string; tokenHash: string } };

export const requireAuth = createMiddleware<AuthEnv>(async (c, next) => {
  const header = c.req.header("Authorization") ?? "";

  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token) return c.text("Faça login para continuar.", 401);

  const tokenHash = hashToken(token);

  const session = await prisma.session.findUnique({ where: { tokenHash } });

  if (!session || session.expiresAt < new Date()) {
    return c.text("Sessão expirada.", 401);
  }

  c.set("userId", session.userId);

  c.set("tokenHash", tokenHash);
  
  await next();
});
