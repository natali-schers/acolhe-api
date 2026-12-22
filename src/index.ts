import { prisma } from "./lib/prisma";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { auth } from "./routes/auth";

const app = new Hono();

app.get("/api/health", (c) => {
  return c.json({ status: "ok" });
});

app.get("/api/usuarios/total", async (c) => {
  const total = await prisma.user.count();
  return c.json({ total });
});

app.route("/api/auth", auth);

serve({ fetch: app.fetch, port: 3333 }, () => {
  console.log("API rodando em http://localhost:3333");
});