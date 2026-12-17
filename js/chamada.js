// CONTRATO DO MÓDULO: regras da chamada no celular (módulo ES, puro: nada de tela, relógio ou armazenamento).
// - hojeISO(agora) -> 'aaaa-mm-dd' (data de hoje no fuso do celular) ; diaDaSemana(iso) -> 'Seg'… ; dataCurta(iso) -> '10/12'
// - novoId(agora, sorteio) -> string ; novaChamada({turmaId, data, aulas, ordem, agora, sorteio}) -> chamada
//     chamada: {id, turmaId, data, aulas:1|2, ordem, faltas:[matrícula], notas:{matrícula:texto}, novos:[{nome}], criadaEm}
// - alternarFalta(c, matricula) · definirNota(c, matricula, texto) · adicionarNovo(c, nome) · removerNovo(c, i)
//     · definirAulas(c, 1|2) · definirData(c, iso) -> nova chamada (a original não muda)
// - contagem(c, turma) -> {faltas, presentes, novos} ; proximaOrdem(chamadas, turmaId, data) -> número (aulas do mesmo dia na ordem)
// - salvarChamada(lista, c) -> lista ; apagarChamada(lista, id) -> lista ; chamadasDaSemana(lista, iso) -> lista (segunda a domingo)
// - Modo velocidade (um aluno por vez): posicao(c) -> índice do aluno atual (0 se nunca usado) ; responder(c, matricula, faltou, total)
//     -> marca (sem alternar: define) e avança ; voltar(c) -> aluno anterior ; terminou(c, total) -> boolean ; definirFalta(c, matricula, faltou)
//     `posicao` é só do celular (o computador ignora). Quem ainda não foi chamado conta como presente: por isso a tela avisa se parar no meio.
// Formato igual ao que o computador espera (estojo-chamada/nucleo/semana.js). Marcar = FALTOU; quem não está marcado está presente.
const MAX_NOTA = 300;
const MAX_NOME = 120;
const MAX_NOVOS = 20;
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const dois = (n) => String(n).padStart(2, '0');
const emMs = (iso) => { const [a, m, d] = iso.split('-').map(Number); return Date.UTC(a, m - 1, d); };

export const hojeISO = (agora = new Date()) => `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}-${dois(agora.getDate())}`;
export const diaDaSemana = (iso) => DIAS[new Date(emMs(iso)).getUTCDay()];
export const dataCurta = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export const novoId = (agora = new Date(), sorteio = Math.random) =>
  `c${agora.getTime().toString(36)}${Math.floor(sorteio() * 1e6).toString(36)}`;

export const novaChamada = ({ turmaId, data, aulas = 1, ordem = 0, agora = new Date(), sorteio = Math.random }) => ({
  id: novoId(agora, sorteio), turmaId, data, aulas, ordem, faltas: [], notas: {}, novos: [], criadaEm: agora.toISOString(),
});

export const alternarFalta = (c, matricula) => ({
  ...c, faltas: c.faltas.includes(matricula) ? c.faltas.filter((m) => m !== matricula) : [...c.faltas, matricula],
});

export function definirNota(c, matricula, texto) {
  const limpo = String(texto).trim().slice(0, MAX_NOTA);
  const { [matricula]: _antiga, ...resto } = c.notas;
  return { ...c, notas: limpo ? { ...resto, [matricula]: limpo } : resto };
}

export function adicionarNovo(c, nome) {
  const limpo = String(nome).trim().slice(0, MAX_NOME);
  if (!limpo || c.novos.length >= MAX_NOVOS || c.novos.some((n) => n.nome === limpo)) return c;
  return { ...c, novos: [...c.novos, { nome: limpo }] };
}

export const removerNovo = (c, indice) => ({ ...c, novos: c.novos.filter((_, i) => i !== indice) });
export const definirAulas = (c, aulas) => (aulas === 1 || aulas === 2 ? { ...c, aulas } : c);
export const definirData = (c, data) => (/^\d{4}-\d{2}-\d{2}$/.test(data) ? { ...c, data } : c);

export const contagem = (c, turma) => {
  const conhecidas = new Set(turma.alunos.map((a) => a.matricula));
  const faltas = c.faltas.filter((m) => conhecidas.has(m)).length;
  return { faltas, presentes: turma.alunos.length - faltas, novos: c.novos.length };
};

export const proximaOrdem = (chamadas, turmaId, data) => chamadas.filter((c) => c.turmaId === turmaId && c.data === data).length;

export const salvarChamada = (lista, c) => (lista.some((x) => x.id === c.id) ? lista.map((x) => (x.id === c.id ? c : x)) : [...lista, c]);
export const apagarChamada = (lista, id) => lista.filter((c) => c.id !== id);

export function chamadasDaSemana(lista, iso) {
  const atras = (new Date(emMs(iso)).getUTCDay() + 6) % 7; // segunda = 0
  const de = new Date(emMs(iso) - atras * 86400000).toISOString().slice(0, 10);
  const ate = new Date(emMs(de) + 6 * 86400000).toISOString().slice(0, 10);
  return lista.filter((c) => c.data >= de && c.data <= ate).sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem);
}

export const posicao = (c) => (Number.isInteger(c.posicao) && c.posicao > 0 ? c.posicao : 0);

export const definirFalta = (c, matricula, faltou) => {
  const tem = c.faltas.includes(matricula);
  if (faltou === tem) return c;
  return { ...c, faltas: faltou ? [...c.faltas, matricula] : c.faltas.filter((m) => m !== matricula) };
};

export const responder = (c, matricula, faltou, total) => ({ ...definirFalta(c, matricula, faltou), posicao: Math.min(posicao(c) + 1, total) });
export const voltar = (c) => ({ ...c, posicao: Math.max(posicao(c) - 1, 0) });
export const terminou = (c, total) => total > 0 && posicao(c) >= total;
