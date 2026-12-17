// CONTRATO DO MÓDULO: telas da Chamada no celular (módulo ES): início, chamada de uma turma, envio ao computador.
// - el(tag, atributos, ...filhos) : cria elemento sem innerHTML (texto de fora nunca vira HTML)
// - Telas: inicio() lista turmas, chamadas da semana e envio; chamadaTela(id) marca faltas, observações e alunos novos
// - Fluxo: parear (QR no computador) → "Baixar turmas" → tocar na turma → tocar nos faltosos → "Pronto" → "Enviar ao computador"
// - velocidadeTela(id) : modo velocidade, um aluno por vez: toque na área grande = PRESENTE, botão Faltou, Voltar e Observação (pequenos); ao fim, resumo
// - sairDaChamada(c, turma) : volta ao início; se o modo velocidade parou no meio, pede confirmação (os não chamados ficam presentes)
// - toque(faltou) : vibra (40 ms presente; 70-60-70 faltou) e dá um clarão na tela ; testarVibracao() : botão que diz se o aparelho vibra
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
        el('div', { class: 'nota' }, `${C.diaDaSemana(c.data)} ${C.dataCurta(c.data)} · ${c.aulas === 2 ? '2 aulas' : '1 aula'} · ${n.faltas} falta(s)${n.novos ? ` · ${n.novos} novo(s)` : ''}`),
        t && C.posicao(c) > 0 && !C.terminou(c, t.alunos.length) ? el('div', {}, el('span', { class: 'chip' }, `incompleta: ${C.posicao(c)} de ${t.alunos.length} chamados`)) : null),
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
  filhos.push(el('button', { class: 'discreto', onclick: testarVibracao }, 'Testar vibração'));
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

/** Sai da chamada para o início. Se o modo velocidade parou no meio, avisa: quem não foi chamado fica como presente. */
function sairDaChamada(c, turma) {
  const total = turma.alunos.length;
  const falta = total - C.posicao(c);
  if (C.posicao(c) > 0 && falta > 0 && !confirm(`Você chamou só ${C.posicao(c)} de ${total}. ${falta === 1 ? 'O que falta fica' : `Os ${falta} que faltam ficam`} como PRESENTE${falta === 1 ? '' : 'S'}. Sair assim?`)) return;
  inicio();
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
      el('button', { class: `nome${falta ? ' falta' : ''}`, 'aria-pressed': String(falta), onclick: () => { toque(!falta); refazer(C.alternarFalta(c, a.matricula)); } },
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
    el('button', { class: 'discreto', onclick: () => sairDaChamada(c, turma) }, '← Voltar'),
    el('h1', {}, nomeTurma(turma)),
    el('div', { class: 'folha' },
      el('label', {}, 'Data', el('input', { type: 'date', value: c.data, onchange: (e) => e.target.value && refazer(C.definirData(c, e.target.value)) })),
      el('label', {}, 'Aulas neste dia', el('select', { onchange: (e) => refazer(C.definirAulas(c, Number(e.target.value))) },
        el('option', { value: '1', selected: c.aulas === 1 }, '1 aula'), el('option', { value: '2', selected: c.aulas === 2 }, '2 aulas seguidas')))),
    el('button', { class: 'grande primario', onclick: () => velocidadeTela(c.id) },
      C.posicao(c) > 0 && !C.terminou(c, turma.alunos.length) ? `Modo velocidade (continuar no ${C.posicao(c) + 1}º)` : 'Modo velocidade'),
    el('p', { class: 'nota' }, 'Ou toque no nome de quem FALTOU. Quem não está marcado está presente.'),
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
      el('button', { class: 'primario', onclick: () => { aviso = { texto: 'Chamada guardada.', tipo: 'ok' }; sairDaChamada(c, turma); } }, 'Pronto')));
}

/** Resposta ao toque: vibra (Android/Chrome; o iPhone não deixa) e dá um clarão curto na tela, que vale em qualquer aparelho. */
function toque(faltou = false) {
  if (navigator.vibrate) navigator.vibrate(faltou ? [70, 60, 70] : 40); // curto demais (<30 ms) muitos celulares nem sentem
  const clarao = el('div', { class: `pisca ${faltou ? 'pisca-falta' : 'pisca-ok'}`, 'aria-hidden': 'true' });
  document.body.append(clarao);
  setTimeout(() => clarao.remove(), 260);
}

/** Botão "Testar vibração" da tela inicial: diz se o aparelho suporta e se o navegador aceitou. */
function testarVibracao() {
  if (!('vibrate' in navigator)) {
    aviso = { texto: 'Este navegador não permite vibração (o iPhone/Safari não deixa). O app dá um clarão na tela no lugar.', tipo: 'erro' };
  } else if (navigator.vibrate([200, 100, 200])) {
    aviso = { texto: 'Mandei a vibração. Se não sentiu: veja o modo silencioso, a economia de bateria e a opção "vibração ao toque" nas configurações do celular.', tipo: 'ok' };
  } else {
    aviso = { texto: 'O navegador recusou a vibração. Tente de novo tocando direto no botão.', tipo: 'erro' };
  }
  toque(false);
  inicio();
}

function velocidadeTela(id) {
  const c = chamadas.find((x) => x.id === id);
  const turma = c && turmaDe(c.turmaId);
  if (!turma) { inicio(); return; }
  const total = turma.alunos.length;
  if (C.terminou(c, total)) { velocidadeFim(c, turma); return; }
  const aluno = turma.alunos[C.posicao(c)];
  const jaFalta = c.faltas.includes(aluno.matricula);
  const nota = c.notas[aluno.matricula];
  const responder = (faltou) => { toque(faltou); atualizar(C.responder(c, aluno.matricula, faltou, total)); velocidadeTela(id); };
  mostrar(
    el('div', { class: 'vel' },
      el('div', { class: 'vel-topo' }, el('span', {}, `${C.posicao(c) + 1} de ${total}`), el('button', { class: 'discreto', onclick: () => chamadaTela(id) }, 'Ver lista')),
      el('div', { class: 'vel-barra', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(C.posicao(c)) },
        el('span', { style: `width:${Math.round((C.posicao(c) / total) * 100)}%` })),
      // a área grande, com o nome, vale PRESENTE: o caso comum é um toque em qualquer lugar dela
      el('button', { class: 'vel-presente', onclick: () => responder(false), 'aria-label': `${aluno.nome}: presente` },
        el('span', { class: 'vel-nome' }, aluno.nome),
        jaFalta ? el('span', { class: 'vel-estado' }, 'Marcado antes: faltou') : null,
        el('span', { class: 'vel-dica' }, 'toque aqui: PRESENTE')),
      el('button', { class: 'vel-botao vel-faltou', onclick: () => responder(true) }, 'Faltou'),
      el('div', { class: 'vel-rodape' },
        el('button', { class: 'vel-voltar', disabled: C.posicao(c) === 0, onclick: () => { atualizar(C.voltar(c)); velocidadeTela(id); } }, '← Voltar'),
        el('button', { class: `vel-voltar${nota ? ' tem' : ''}`, onclick: () => {
          const texto = prompt(`Observação sobre ${aluno.nome}:`, nota || '');
          if (texto !== null) { atualizar(C.definirNota(c, aluno.matricula, texto)); velocidadeTela(id); }
        } }, nota ? '✎ Observação' : '+ Observação'))));
}

function velocidadeFim(c, turma) {
  const faltosos = turma.alunos.filter((a) => c.faltas.includes(a.matricula));
  mostrar(
    el('h1', {}, 'Chamada feita'),
    el('p', {}, `${faltosos.length} falta(s) · ${turma.alunos.length - faltosos.length} presente(s)`),
    el('div', { class: 'folha' }, faltosos.length ? el('ul', {}, ...faltosos.map((a) => el('li', {}, a.nome))) : el('p', {}, 'Ninguém faltou.')),
    el('p', { class: 'nota' }, 'Confira: se alguém está errado, volte à lista e toque no nome.'),
    el('button', { class: 'grande primario', onclick: () => { aviso = { texto: 'Chamada guardada.', tipo: 'ok' }; inicio(); } }, 'Pronto'),
    el('button', { class: 'grande', onclick: () => chamadaTela(c.id) }, 'Ver lista e corrigir'),
    el('button', { class: 'discreto', onclick: () => { atualizar(C.voltar(c)); velocidadeTela(c.id); } }, '← Voltar ao último aluno'));
}

if (G.pareamentoDoEndereco()) aviso = { texto: 'Celular pareado com o computador.', tipo: 'ok' };
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
inicio();
