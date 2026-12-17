// CONTRATO DO MÓDULO: telas da Chamada no celular (módulo ES): início, chamada de uma turma, envio ao computador.
// - el(tag, atributos, ...filhos) : cria elemento sem innerHTML (texto de fora nunca vira HTML)
// - Telas: inicio() lista turmas, chamadas da semana e envio; chamadaTela(id) marca faltas, observações e alunos novos
// - Fluxo: parear (QR no computador) → "Baixar turmas" → tocar na turma → tocar nos faltosos → "Pronto" → "Enviar ao computador"
// Marcar = FALTOU. Quem não está marcado está presente. Tudo é salvo no aparelho a cada toque.
import * as C from './chamada.js';
import * as G from './guardado.js';
import * as E from './envio.js';

const principal = document.getElementById('principal');
let turmas = G.lerTurmas();
let chamadas = G.lerChamadas();
let aviso = null; // {texto, tipo}

function el(tag, atributos = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(atributos)) {
    if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...filhos.filter((f) => f != null && f !== false));
  return e;
}

const turmaDe = (id) => (turmas ? turmas.turmas.find((t) => t.id === id) : null);
const nomeTurma = (t) => `${t.turma || t.codigo} · ${t.disciplina}`;

function guardar(lista) {
  chamadas = lista;
  G.gravarChamadas(chamadas);
}

function mostrar(...filhos) {
  principal.replaceChildren(...filhos);
  principal.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function caixaAviso() {
  if (!aviso) return null;
  const a = el('p', { class: `alerta ${aviso.tipo || ''}`, role: 'status' }, aviso.texto);
  aviso = null;
  return a;
}

async function acao(botao, texto, fazer) {
  botao.disabled = true;
  try { await fazer(); } catch (e) { aviso = { texto: e.message, tipo: 'erro' }; }
  botao.disabled = false;
  inicio();
}

function inicio() {
  const hoje = C.hojeISO();
  const semana = C.chamadasDaSemana(chamadas, hoje);
  const pareado = Boolean(G.lerPonte());
  const envio = G.lerEnvio();
  const filhos = [el('h1', {}, 'Chamada'), caixaAviso()];

  if (!pareado) {
    filhos.push(el('p', { class: 'alerta' }, 'Falta parear com o computador: abra a Chamada no computador, ligue a ponte e leia o QR code com este celular.'));
  }
  const baixar = el('button', { class: 'grande primario' }, turmas ? 'Atualizar turmas do computador' : 'Baixar turmas do computador');
  baixar.addEventListener('click', () => acao(baixar, '', async () => {
    const dados = await E.baixarTurmas();
    G.gravarTurmas(dados);
    turmas = G.lerTurmas();
    aviso = { texto: `${dados.turmas.length} turmas baixadas.`, tipo: 'ok' };
  }));
  filhos.push(baixar);

  if (turmas) {
    filhos.push(el('h2', {}, 'Nova chamada'), el('p', { class: 'nota' }, `Hoje: ${C.diaDaSemana(hoje)} ${C.dataCurta(hoje)}`));
    for (const t of turmas.turmas) {
      filhos.push(el('button', { class: 'grande', onclick: () => novaChamada(t) }, nomeTurma(t)));
    }
  } else {
    filhos.push(el('p', { class: 'nota' }, 'Sem turmas ainda. Baixe do computador (uma vez; depois funciona sem internet).'));
  }

  filhos.push(el('h2', {}, 'Chamadas desta semana'));
  if (!semana.length) filhos.push(el('p', { class: 'nota' }, 'Nenhuma ainda.'));
  for (const c of semana) {
    const t = turmaDe(c.turmaId);
    const n = t ? C.contagem(c, t) : { faltas: c.faltas.length, novos: c.novos.length };
    filhos.push(el('div', { class: 'folha linha' },
      el('div', {}, el('strong', {}, t ? nomeTurma(t) : c.turmaId),
        el('div', { class: 'nota' }, `${C.diaDaSemana(c.data)} ${C.dataCurta(c.data)} · ${c.aulas === 2 ? '2 aulas' : '1 aula'} · ${n.faltas} falta(s)${n.novos ? ` · ${n.novos} novo(s)` : ''}`)),
      el('button', { onclick: () => chamadaTela(c.id) }, 'Abrir')));
  }

  if (semana.length) {
    const enviar = el('button', { class: 'grande primario' }, 'Enviar ao computador');
    enviar.addEventListener('click', () => acao(enviar, '', async () => {
      const resumo = await E.mandarSemana(semana);
      G.gravarEnvio(resumo);
      aviso = { texto: 'Enviado. Agora é com o computador: ele monta a entrada do robô.', tipo: 'ok' };
    }));
    const arquivo = el('button', { class: 'grande' }, 'Mandar como arquivo');
    arquivo.addEventListener('click', () => acao(arquivo, '', async () => {
      const r = await E.mandarComoArquivo(semana, hoje);
      if (r !== 'cancelado') aviso = { texto: r === 'baixado' ? 'Arquivo baixado.' : 'Arquivo compartilhado.', tipo: 'ok' };
    }));
    filhos.push(enviar, arquivo);
  }
  if (envio) filhos.push(el('p', { class: 'nota' }, `Último envio: ${new Date(envio.em).toLocaleString('pt-BR')}`));
  if (pareado) {
    filhos.push(el('button', { class: 'discreto', onclick: () => { if (confirm('Desfazer o pareamento com o computador?')) { G.esquecerPonte(); inicio(); } } }, 'Desparear'));
  }
  mostrar(...filhos.filter(Boolean));
}

function novaChamada(turma) {
  const data = C.hojeISO();
  const c = C.novaChamada({ turmaId: turma.id, data, ordem: C.proximaOrdem(chamadas, turma.id, data) });
  guardar(C.salvarChamada(chamadas, c));
  chamadaTela(c.id);
}

function atualizar(c) {
  guardar(C.salvarChamada(chamadas, c));
  return c;
}

function chamadaTela(id) {
  const c = chamadas.find((x) => x.id === id);
  if (!c) { inicio(); return; }
  const turma = turmaDe(c.turmaId);
  if (!turma) { aviso = { texto: 'Esta chamada é de uma turma que não está mais na lista. Baixe as turmas de novo.', tipo: 'erro' }; inicio(); return; }
  const refazer = (nova) => chamadaTela(atualizar(nova).id);

  const lista = turma.alunos.map((a) => {
    const falta = c.faltas.includes(a.matricula);
    const nota = c.notas[a.matricula];
    return el('div', { class: 'aluno' },
      el('button', { class: `nome${falta ? ' falta' : ''}`, 'aria-pressed': String(falta), onclick: () => refazer(C.alternarFalta(c, a.matricula)) },
        el('span', {}, a.nome), el('span', { class: 'marca' }, falta ? 'FALTOU' : 'presente')),
      el('button', { class: `obs${nota ? ' tem' : ''}`, 'aria-label': `Observação de ${a.nome}`, onclick: () => {
        const texto = prompt(`Observação sobre ${a.nome}:`, nota || '');
        if (texto !== null) refazer(C.definirNota(c, a.matricula, texto));
      } }, nota ? '✎' : '+'));
  });

  const campoNovo = el('input', { type: 'text', placeholder: 'Nome do aluno novo', autocomplete: 'off', maxlength: '120', 'aria-label': 'Nome do aluno novo' });
  const novos = c.novos.map((n, i) => el('div', { class: 'folha linha' }, el('span', {}, `${n.nome} `, el('span', { class: 'chip' }, 'novo')),
    el('button', { class: 'perigo', onclick: () => refazer(C.removerNovo(c, i)) }, 'Tirar')));

  const n = C.contagem(c, turma);
  mostrar(
    el('button', { class: 'discreto', onclick: inicio }, '← Voltar'),
    el('h1', {}, nomeTurma(turma)),
    el('div', { class: 'folha' },
      el('label', {}, 'Data', el('input', { type: 'date', value: c.data, onchange: (e) => e.target.value && refazer(C.definirData(c, e.target.value)) })),
      el('label', {}, 'Aulas neste dia', el('select', { onchange: (e) => refazer(C.definirAulas(c, Number(e.target.value))) },
        el('option', { value: '1', selected: c.aulas === 1 }, '1 aula'), el('option', { value: '2', selected: c.aulas === 2 }, '2 aulas seguidas')))),
    el('p', { class: 'nota' }, 'Toque no nome de quem FALTOU. Quem não está marcado está presente.'),
    ...lista,
    el('h2', {}, 'Aluno que não está na lista'),
    el('div', { class: 'acoes' }, campoNovo, el('button', { onclick: () => {
      const antes = c.novos.length;
      const nova = C.adicionarNovo(c, campoNovo.value);
      if (nova.novos.length === antes) { aviso = null; campoNovo.focus(); return; }
      refazer(nova);
    } }, 'Incluir')),
    ...novos,
    el('button', { class: 'discreto perigo', onclick: () => { if (confirm('Apagar esta chamada?')) { guardar(C.apagarChamada(chamadas, c.id)); inicio(); } } }, 'Apagar esta chamada'),
    el('div', { class: 'resumo' }, el('span', {}, `${n.faltas} falta(s) · ${n.presentes} presente(s)${n.novos ? ` · ${n.novos} novo(s)` : ''}`),
      el('button', { class: 'primario', onclick: () => { aviso = { texto: 'Chamada guardada.', tipo: 'ok' }; inicio(); } }, 'Pronto')));
}

if (G.pareamentoDoEndereco()) aviso = { texto: 'Celular pareado com o computador.', tipo: 'ok' };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
inicio();
