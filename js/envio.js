// CONTRATO DO MÓDULO: conversa do celular com o computador, pelo Wi-Fi pareado ou por arquivo (módulo ES).
// - baixarTurmas() -> Promise<{ano, turmas, semCodigo}> : pede a lista de turmas e alunos (com a chave do pareamento)
// - mandarSemana(chamadas) -> Promise<resumo> : manda as chamadas; o computador monta a entrada do robô
// - mandarComoArquivo(chamadas, hoje) -> Promise<'compartilhado'|'baixado'|'cancelado'> : arquivo .json (WhatsApp, e-mail, cabo…)
// O app pode estar em https (publicado) e o computador em http na rede de casa: o Chrome só deixa com a licença de "rede local".
import { lerPonte } from './guardado.js';

async function pedirAoComputador(caminho, opcoes) {
  const p = lerPonte();
  if (!p) throw new Error('Este celular ainda não foi pareado com o computador.');
  const url = `http://${p.endereco}${caminho}`;
  const base = { ...opcoes, headers: { ...(opcoes.headers || {}), 'X-Chamada-Chave': p.chave }, mode: 'cors', cache: 'no-store' };
  let ultimo;
  for (const espaco of ['local', 'private', null]) {
    try {
      return await fetch(url, espaco ? { ...base, targetAddressSpace: espaco } : base);
    } catch (e) { ultimo = e; }
  }
  throw new Error('Não achei o computador pelo Wi-Fi. Confira: os dois na mesma rede, a Chamada aberta no computador '
    + 'e a ponte ligada. Ou use "Mandar como arquivo".', { cause: ultimo });
}

async function resposta(r) {
  let corpo = null;
  try { corpo = await r.json(); } catch { /* sem corpo */ }
  if (!r.ok || !corpo || !corpo.ok) throw new Error((corpo && corpo.erro) || `O computador respondeu com erro (${r.status}).`);
  return corpo.dados;
}

export const baixarTurmas = async () => resposta(await pedirAoComputador('/celular/turmas', { method: 'GET' }));

export const mandarSemana = async (chamadas) =>
  resposta(await pedirAoComputador('/celular/semana', { method: 'POST', body: JSON.stringify({ chamadas }), headers: { 'Content-Type': 'application/json' } }));

export async function mandarComoArquivo(chamadas, hoje) {
  const nome = `chamadas-${hoje}.json`;
  const arquivo = new File([JSON.stringify({ formato: 'chamada-celular/1', chamadas })], nome, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: nome });
      return 'compartilhado';
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelado';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo);
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return 'baixado';
}
