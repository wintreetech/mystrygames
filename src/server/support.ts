import { z } from "zod";
import { database } from "./db";
import { sendMail } from "./email";
import { AppError } from "./security";

export const supportInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open"), email: z.email().max(254).optional(), subject: z.string().trim().min(3).max(130), body: z.string().trim().min(10).max(5000) }),
  z.object({ action: z.literal("reply"), ticket: z.string().max(120), body: z.string().trim().min(2).max(5000) }),
]);

export async function supportAction(input: z.infer<typeof supportInput>, user: { id: string; email: string } | null) {
  const db = database();
  if (input.action === "open") {
    const email = user?.email ?? input.email;
    if (!email) throw new AppError("A reply email is required.");
    const ticket = await db.supportTicket.create({ data: { userId: user?.id, email, subject: input.subject, messages: { create: { body: input.body } } } });
    await sendMail(email, "Support request received", `We received your support request. Your reference is ${ticket.id}.`).catch(() => undefined);
    return { message: `Request received. Reference ${ticket.id}.` };
  }
  if (!user) throw new AppError("Sign in to reply to a support ticket.", 401);
  await db.$transaction(async tx => {
    const ticket = await tx.supportTicket.findFirst({ where: { id: input.ticket, userId: user.id } });
    if (!ticket) throw new AppError("Ticket not found.", 404);
    await tx.supportMessage.create({ data: { ticketId: input.ticket, body: input.body } });
    await tx.supportTicket.update({ where: { id: input.ticket }, data: { status: ticket.status === "RESOLVED" ? "OPEN" : ticket.status } });
  });
  return { message: "Reply sent." };
}
