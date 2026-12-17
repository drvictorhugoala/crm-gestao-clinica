import "server-only";

/**
 * Envio de e-mail pela Resend (https://resend.com/docs/api-reference/emails/send-email).
 * A chave vem do .env. Nada do conteúdo vai para o log.
 */
export async function enviarEmail(
  config: { chave: string; remetente: string },
  msg: { para: string; assunto: string; texto: string; html: string; chaveUnica: string },
  fetchFn: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const resposta = await fetchFn("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.chave}`,
        "Content-Type": "application/json",
        // Repetir o mesmo pedido não manda dois e-mails.
        "Idempotency-Key": msg.chaveUnica,
      },
      body: JSON.stringify({ from: config.remetente, to: [msg.para], subject: msg.assunto, text: msg.texto, html: msg.html }),
    });
    if (!resposta.ok) console.error(`Envio de e-mail recusado (status ${resposta.status}).`);
    return resposta.ok;
  } catch {
    console.error("Envio de e-mail falhou (sem conexão com o serviço).");
    return false;
  }
}
