/** Envio pelo Resend. O erro nunca leva endereço, assunto ou link para o log. */
export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) throw new Error("RESEND_API_KEY e EMAIL_FROM não configurados");

  const base = process.env.RESEND_API_URL || "https://api.resend.com";
  const response = await fetch(`${base}/emails`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!response.ok) throw new Error(`Resend respondeu ${response.status}`);
}
