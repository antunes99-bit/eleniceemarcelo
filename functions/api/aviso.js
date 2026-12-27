// POST /api/aviso — inscrição ou "Me avise quando abrir" (pop-up da página inicial).
// Repassa nome e WhatsApp para um Formulário Google, que grava em uma planilha no Drive da escola.
// O ID e os campos abaixo são públicos (os mesmos que aparecem no formulário aberto).
const FORM_ID = '1FAIpQLSfN_Bfh5P3ikBRGx6WBLpPL78U8m8R8CxzPg60Tu23Oudrn2w';
const CAMPOS = { nome: 'entry.1646024741', whatsapp: 'entry.2141587961', evento: 'entry.575194979' };
// Pergunta "Aulas" do formulário (resposta curta). Enquanto não existir, as aulas vão junto do nome, para não se perderem.
const CAMPO_AULAS = '';

export async function onRequestPost({ request }) {
  if (!FORM_ID) return json({ error: 'Inscrição indisponível no momento' }, 503);
  let f;
  try { f = await request.formData(); } catch (e) { return json({ error: 'Dados inválidos' }, 400); }
  const v = (k, max = 120) => ('' + (f.get(k) || '')).trim().slice(0, max);

  // honeypot: campo invisível que humanos não preenchem
  if (v('site')) return json({ ok: true });

  // sem = + - @ no início, para a planilha nunca interpretar o texto como fórmula
  const nome = v('nome').replace(/^[=+\-@\s]+/, '');
  let fone = v('whatsapp').replace(/\D/g, '');
  if (fone.length > 11 && fone.startsWith('55')) fone = fone.slice(2);
  if (nome.length < 2) return json({ error: 'Informe seu nome' }, 400);
  if (fone.length < 10 || fone.length > 11) return json({ error: 'Informe um WhatsApp válido com DDD' }, 400);

  const body = new URLSearchParams();
  const aulas = v('aulas', 500).replace(/\s+/g, ' ').replace(/^[=+\-@\s]+/, '');
  body.set(CAMPOS.nome, aulas && !CAMPO_AULAS ? nome + ' | Aulas: ' + aulas : nome);
  if (aulas && CAMPO_AULAS) body.set(CAMPO_AULAS, aulas);
  body.set(CAMPOS.whatsapp, '(' + fone.slice(0, 2) + ') ' + fone.slice(2, -4) + '-' + fone.slice(-4));
  body.set(CAMPOS.evento, v('evento').replace(/^[=+\-@\s]+/, ''));
  try {
    let status = await enviar(body);
    // "Evento" é múltipla escolha: se o nome não estiver entre as opções, o Google recusa (400)
    // sem gravar nada. Nesse caso, grava a inscrição sem o evento em vez de perdê-la.
    if (status === 400) { body.delete(CAMPOS.evento); status = await enviar(body); }
    if (status !== 200) throw new Error('status ' + status);
  } catch (e) {
    return json({ error: 'Não foi possível registrar agora' }, 502);
  }
  return json({ ok: true });
}

async function enviar(body) {
  const r = await fetch('https://docs.google.com/forms/d/e/' + FORM_ID + '/formResponse', { method: 'POST', body, redirect: 'manual' });
  return r.status;
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
