import bcrypt from "bcryptjs";
import { Hono } from "hono";
import { z } from "zod";
import { prisma } from "../lib/prisma";

export const auth = new Hono();

// O formato que o cadastro precisa ter
const registerSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  phone: z.string().optional(),
  password: z.string().min(8).max(72),
  accountRole: z.enum(["pessoa", "cuidador", "medico"]),
});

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
