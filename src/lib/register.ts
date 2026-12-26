import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { HttpError } from "./errors";
import { prisma } from "./prisma";

const base = {
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  phone: z.string().trim().min(8),
  password: z.string().min(8).max(72),
  patientCode: z.string().regex(/^\d{6}$/).optional(),
};

const birthYear = z.number().int().min(1900).max(new Date().getFullYear());
const city = z.string().trim().min(2);

export const registerSchema = z.discriminatedUnion("role", [
  z.object({
    ...base,
    role: z.literal("pessoa"),
    newPatient: z.object({ birthYear, city }).optional(),
    accessibility: z.object({
      textSize: z.enum(["normal", "grande", "muito_grande"]),
      voiceReminders: z.boolean(),
      voiceVolume: z.enum(["baixo", "medio", "alto"]),
    }),
  }),
  z.object({
    ...base,
    role: z.literal("cuidador"),
    newPatient: z.object({ name: z.string().trim().min(2), birthYear, city }).optional(),
    supportContacts: z
      .array(z.object({ name: z.string().trim().min(1), phone: z.string().trim().min(8) }))
      .max(10)
      .default([]),
  }),
]);

export type RegisterInput = z.infer<typeof registerSchema>;

async function generateInviteCode() {
  for (let i = 0; i < 10; i++) {
    const code = String(randomInt(100000, 1000000));
    const taken = await prisma.patient.findUnique({ where: { inviteCode: code } });
    if (!taken) return code;
  }
  throw new Error("Não foi possível gerar um código de convite.");
}

export async function registerAccount(input: RegisterInput) {
  const { patientCode, newPatient } = input;

  if (!patientCode && !newPatient) {
    throw new HttpError(400, "Informe o código ou os dados da pessoa cuidada.");
  }

  const emailTaken = await prisma.user.findUnique({ where: { email: input.email } });
  if (emailTaken) throw new HttpError(409, "Já existe uma conta com este e-mail.");

  const existing = patientCode
    ? await prisma.patient.findUnique({ where: { inviteCode: patientCode } })
    : null;
  if (patientCode && !existing) {
    throw new HttpError(404, "Código não encontrado. Confira os 6 números com quem cuida de você.");
  }
  if (existing && input.role === "pessoa" && existing.userId) {
    throw new HttpError(409, "Este código já foi usado por outra conta.");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const inviteCode = existing ? null : await generateInviteCode();

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash,
        accountRole: input.role,
        accessibility: input.role === "pessoa" ? input.accessibility : undefined,
      },
    });

    let patientId: string;
    if (existing) {
      patientId = existing.id;
      if (input.role === "pessoa") {
        await tx.patient.update({ where: { id: patientId }, data: { userId: user.id } });
      }
    } else {
      if (!newPatient || !inviteCode) throw new HttpError(400, "Informe os dados da pessoa cuidada.");
      const created = await tx.patient.create({
        data: {
          name: "name" in newPatient ? newPatient.name : input.name,
          birthYear: newPatient.birthYear,
          city: newPatient.city,
          phone: input.role === "pessoa" ? input.phone : undefined,
          inviteCode,
          userId: input.role === "pessoa" ? user.id : undefined,
        },
      });
      patientId = created.id;
    }

    if (input.role !== "pessoa") {
      const order = (await tx.caregiver.count({ where: { patientId } })) + 1;

      await tx.caregiver.create({
        data: {
          patientId,
          userId: user.id,
          name: input.name,
          relation: "Cuidador(a)",
          relationType: "outro",
          phone: input.phone,
          order,
          level: "cuidador",
          channels: ["app", "whatsapp", "sms"],
          canViewHealth: true,
          canViewRoutine: true,
        },
      });

      for (const [i, contact] of input.supportContacts.entries()) {
        await tx.caregiver.create({
          data: {
            patientId,
            name: contact.name,
            relation: "Contato de apoio",
            relationType: "outro",
            phone: contact.phone,
            order: order + 1 + i,
            level: "apoio",
            channels: ["whatsapp", "sms"],
            waitMinutes: 5,
            status: "convite_pendente",
          },
        });
      }
    }

    return user.id;
  });
}
