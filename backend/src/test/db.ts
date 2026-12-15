import { prisma } from "../lib/prisma.js";

/** Wipes all data between tests. Order matters because of foreign keys. */
export async function resetDb() {
  await prisma.ticketHold.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
}
