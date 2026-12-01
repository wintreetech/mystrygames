import nodemailer from "nodemailer";

export async function sendMail(to: string, subject: string, message: string) {
  const from = process.env.EMAIL_FROM;
  const provider = process.env.EMAIL_PROVIDER;
  if (provider === "resend" && from && process.env.EMAIL_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.EMAIL_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject: `MysteryVault · ${subject}`, text: `MYSTERYVAULT\n\n${message}\n\nMysteryVault Support` }),
    });
    if (!response.ok) throw new Error("Email provider rejected delivery.");
    return true;
  }
  if (provider === "smtp" && from && process.env.SMTP_URL) {
    await nodemailer.createTransport(process.env.SMTP_URL).sendMail({
      from, to, subject: `MysteryVault · ${subject}`, text: `MYSTERYVAULT\n\n${message}\n\nMysteryVault Support`,
    });
    return true;
  }
  return false;
}
