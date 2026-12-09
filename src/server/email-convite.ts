/**
 * Texto do e-mail de convite. Função pura: só monta o conteúdo.
 * Sem dado de paciente; só o nome de quem é convidado e o link.
 */
export interface EmailConvite {
  assunto: string;
  texto: string;
  html: string;
}

function escapar(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function montarEmailConvite(p: { nome: string; clinica: string; perfil: string; link: string }): EmailConvite {
  const assunto = `Seu acesso ao CRM da ${p.clinica}`;
  const texto = [
    `Olá, ${p.nome}.`,
    "",
    `Você foi convidado(a) para o CRM da ${p.clinica}, com o perfil ${p.perfil}.`,
    "Para entrar pela primeira vez e criar a sua senha, abra o link abaixo.",
    "Ele funciona uma vez e expira em cerca de 1 hora.",
    "",
    p.link,
    "",
    "Se você não esperava este convite, ignore este e-mail.",
  ].join("\n");
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f2f2f2;font-family:Inter,Arial,sans-serif;color:#3b4259">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:20px;padding:28px" cellpadding="0" cellspacing="0"><tr><td>
<div style="height:3px;width:48px;background:#bf8e63;margin-bottom:20px"></div>
<p style="font-size:16px;margin:0 0 12px">Olá, ${escapar(p.nome)}.</p>
<p style="font-size:14px;line-height:1.6;margin:0 0 12px">Você foi convidado(a) para o CRM da ${escapar(p.clinica)}, com o perfil <strong>${escapar(p.perfil)}</strong>.</p>
<p style="font-size:14px;line-height:1.6;margin:0 0 20px">Para entrar pela primeira vez e criar a sua senha, clique no botão abaixo. Ele funciona uma vez e expira em cerca de 1 hora.</p>
<p style="margin:0 0 24px"><a href="${escapar(p.link)}" style="display:inline-block;background:#3b4259;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:14px">Criar minha senha</a></p>
<p style="font-size:12px;line-height:1.6;color:#5c6273;margin:0">Se você não esperava este convite, ignore este e-mail.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { assunto, texto, html };
}
