import bcrypt from "bcryptjs";
import { Hono } from "hono";
import { z } from "zod";
import { getApiUser } from "../lib/serializers";
import { createSession } from "../lib/session";
import { prisma } from "../lib/prisma";
import { requireAuth, type AuthEnv } from "../middleware/requireAuth";
import { HttpError } from "../lib/errors";
import { registerAccount, registerSchema } from "../lib/register";

export const auth = new Hono<AuthEnv>();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase(),
  password: z.string().min(1),
});

auth.post("/register", async (c) => {
  const body = await c.req.json().catch(() => null);
  const result = registerSchema.safeParse(body);

  if (!result.success) return c.text("Confira os dados enviados.", 400);

  try {
    const userId = await registerAccount(result.data);
    const token = await createSession(userId);
    return c.json({ token, user: await getApiUser(userId) }, 201);
  } catch (e) {
    if (e instanceof HttpError) return c.text(e.message, e.status);
    throw e;
  }
});

auth.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);

  const result = loginSchema.safeParse(body);

  if (!result.success) return c.text("Informe e-mail e senha.", 400);

  const { email, password } = result.data;

  const found = await prisma.user.findUnique({ where: { email } });

  const passwordOk = found && (await bcrypt.compare(password, found.passwordHash));

  if (!found || !passwordOk) return c.text("E-mail ou senha incorretos.", 401);

  const { passwordHash: _ignored, ...user } = found;

  const token = await createSession(found.id);

  return c.json({ token, user: await getApiUser(found.id) });
});

auth.get("/me", requireAuth, async (c) => {
  const user = await getApiUser(c.get("userId"));
  if (!user) return c.text("Sessão expirada.", 401);
  return c.json(user);
});

auth.post("/logout", requireAuth, async (c) => {
  await prisma.session.delete({ where: { tokenHash: c.get("tokenHash") } });
  return c.body(null, 204);
});