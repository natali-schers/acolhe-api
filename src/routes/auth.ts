import bcrypt from "bcryptjs";
import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { createHash, randomBytes } from "node:crypto";
import { hashToken, requireAuth, type AuthEnv } from "../middleware/requireAuth";

export const auth = new Hono<AuthEnv>();

const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  phone: z.string().optional(),
  password: z.string().min(8).max(72),
  accountRole: z.enum(["pessoa", "cuidador", "medico"]),
});

const loginSchema = z.object({
  login: z.string().trim().toLowerCase(),
  password: z.string().min(1),
});

const SESSION_DAYS = 30;

auth.post("/register", async (c) => {
  const body = await c.req.json().catch(() => null);
  const result = registerSchema.safeParse(body);

  if (!result.success) return c.text("Confira os dados enviados.", 400);

  const { password, ...data } = result.data;

  const existing = await prisma.user.findUnique({ where: { email: data.email } });

  if (existing) return c.text("Já existe uma conta com este e-mail.", 409);

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: { ...data, passwordHash },
    omit: { passwordHash: true },
  });
  
  return c.json(user, 201);
});

auth.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);

  const result = loginSchema.safeParse(body);

  if (!result.success) return c.text("Informe e-mail e senha.", 400);

  const { login, password } = result.data;

  const found = await prisma.user.findUnique({ where: { email: login } });

  const passwordOk = found && (await bcrypt.compare(password, found.passwordHash));

  if (!found || !passwordOk) return c.text("E-mail ou senha incorretos.", 401);

  const token = randomBytes(32).toString("hex");

  const tokenHash = createHash("sha256").update(token).digest("hex");
  
  await prisma.session.create({
    data: {
      tokenHash,
      userId: found.id,
      expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000),
    },
  });

  const { passwordHash: _ignored, ...user } = found;
  
  return c.json({ token, user });
});

auth.get("/me", requireAuth, async (c) => {
  const user = await prisma.user.findUnique({
    where: { id: c.get("userId") },
    omit: { passwordHash: true },
  });
  if (!user) return c.text("Sessão expirada.", 401);
  return c.json(user);
});

auth.post("/logout", requireAuth, async (c) => {
  await prisma.session.delete({ where: { tokenHash: c.get("tokenHash") } });
  return c.body(null, 204);
});