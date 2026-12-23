import { getInitials } from "../utils/text";
import { prisma } from "./prisma";

export async function getApiUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    omit: { passwordHash: true },
    include: { patient: true, caregiverLinks: true },
  });
  if (!user) return null;

  const { patient, caregiverLinks, ...base } = user;
  return {
    ...base,
    initials: getInitials(user.name),
    displayName: user.name.split(" ")[0],
    patientIds: patient ? [patient.id] : caregiverLinks.map((c) => c.patientId),
    caregiverLinks: caregiverLinks.map((c) => ({
      patientId: c.patientId,
      caregiverId: c.id,
    })),
  };
}
