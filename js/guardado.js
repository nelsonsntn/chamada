// CONTRATO DO MÓDULO: o que o celular guarda (localStorage) e o pareamento com o computador (módulo ES).
// - lerTurmas() -> {ano, turmas, baixadoEm}|null ; gravarTurmas(dados)
// - lerChamadas() -> chamada[] ; gravarChamadas(lista)
// - lerPonte() -> {endereco, chave}|null ; esquecerPonte() ; pareamentoDoEndereco() -> boolean
//     pareamento: "#parear=192.168.0.7:8800/chave" (o QR do computador) é guardado e some da barra de endereço
// - lerEnvio() -> {em, resumo}|null ; gravarEnvio(resumo) : o último envio bem-sucedido
// Tudo fica só neste aparelho. As chamadas ficam guardadas até o professor apagá-las.
const CHAVES = { turmas: 'chamada-turmas', chamadas: 'chamada-chamadas', ponte: 'chamada-ponte', envio: 'chamada-envio' };
const ENDERECO = /^(\d{1,3}(\.\d{1,3}){3}):(\d{2,5})$/;
const CHAVE = /^[\w-]{20,64}$/;

const ler = (nome, padrao) => {
  try { const v = JSON.parse(localStorage.getItem(CHAVES[nome]) || 'null'); return v === null ? padrao : v; } catch { return padrao; }
};
const gravar = (nome, valor) => localStorage.setItem(CHAVES[nome], JSON.stringify(valor));

export const lerTurmas = () => { const t = ler('turmas', null); return t && Array.isArray(t.turmas) ? t : null; };
export const gravarTurmas = (dados) => gravar('turmas', { ano: dados.ano, turmas: dados.turmas, baixadoEm: new Date().toISOString() });

export const lerChamadas = () => { const l = ler('chamadas', []); return Array.isArray(l) ? l : []; };
export const gravarChamadas = (lista) => gravar('chamadas', lista);

export function lerPonte() {
  const p = ler('ponte', null);
  return p && ENDERECO.test(p.endereco) && CHAVE.test(p.chave) ? p : null;
}
export const esquecerPonte = () => localStorage.removeItem(CHAVES.ponte);

export function pareamentoDoEndereco() {
  const m = /^#parear=([\d.]+:\d+)\/([\w-]+)$/.exec(location.hash);
  if (!m || !ENDERECO.test(m[1]) || !CHAVE.test(m[2])) return false;
  gravar('ponte', { endereco: m[1], chave: m[2], desde: new Date().toISOString() });
  history.replaceState(null, '', location.pathname); // a chave não fica no histórico nem na barra de endereço
  return true;
}

export const lerEnvio = () => ler('envio', null);
export const gravarEnvio = (resumo) => gravar('envio', { em: new Date().toISOString(), resumo });
