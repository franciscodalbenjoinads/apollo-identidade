const raiz = document.documentElement;
raiz.classList.add('com-js');

const SVG = 'http://www.w3.org/2000/svg';
const metaCorTema = document.querySelector('meta[name="theme-color"]');
const coresDoTopo = { escuro: '#0D0D0D', claro: '#FAFAFA' };
const dialogos = document.querySelectorAll('dialog');
const CHAVE_TEMA = 'apollo.identidade.tema';
const CHAVE_RASCUNHO = 'apollo.identidade.rascunho.';

/* ===== Utilidades ===== */
function el(tag, atributos = {}, ...filhos) {
  const elemento = document.createElement(tag);
  for (const [nome, valor] of Object.entries(atributos)) {
    if (valor === false || valor == null) continue;
    if (nome === 'class') elemento.className = valor;
    else elemento.setAttribute(nome, valor === true ? '' : valor);
  }
  elemento.append(...filhos.flat().filter((filho) => filho != null && filho !== false));
  return elemento;
}

function criarIcone(id, classeExtra) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', classeExtra ? `icone ${classeExtra}` : 'icone');
  svg.setAttribute('aria-hidden', 'true');
  const uso = document.createElementNS(SVG, 'use');
  uso.setAttribute('href', `#${id}`);
  svg.append(uso);
  return svg;
}

// Só o botão sem rótulo troca o ícone durante o carregamento.
function marcarOcupado(botao) {
  const icone = botao.querySelector(':scope > .icone');
  const giro = criarIcone('i-carregando', 'giro');
  if (icone && botao.classList.contains('so-icone')) icone.setAttribute('hidden', '');
  botao.classList.add('carregando');
  botao.prepend(giro);
  botao.setAttribute('aria-busy', 'true');
  botao.setAttribute('aria-disabled', 'true');
}

function liberar(botao) {
  botao.querySelector(':scope > .giro')?.remove();
  botao.querySelector(':scope > .icone[hidden]')?.removeAttribute('hidden');
  botao.classList.remove('carregando');
  botao.removeAttribute('aria-busy');
  botao.removeAttribute('aria-disabled');
}

function estaOcupado(elemento) {
  return Boolean(elemento.querySelector?.('[aria-busy="true"]')) || elemento.getAttribute?.('aria-busy') === 'true';
}

function mostrarErroCampo(campo, elementoErro, mensagem) {
  campo.setAttribute('aria-invalid', 'true');
  elementoErro.querySelector('span').textContent = mensagem;
  elementoErro.hidden = false;
}

function limparErroCampo(campo, elementoErro) {
  campo.removeAttribute('aria-invalid');
  elementoErro.querySelector('span').textContent = '';
  elementoErro.hidden = true;
}

function mostrarResumo(elemento, mensagem) {
  elemento.querySelector('p').textContent = mensagem;
  elemento.hidden = false;
}

function focaveisDe(container) {
  return [...container.querySelectorAll('a[href], button, input, select, textarea, summary, [contenteditable="true"], [tabindex]:not([tabindex="-1"])')]
    .filter((item) => !item.disabled && !item.closest('[hidden]') && item.getClientRects().length && item.tabIndex !== -1);
}

function normalizarBusca(valor) {
  return valor.normalize('NFD').replace(/\p{Mark}/gu, '').toLocaleLowerCase('pt-BR');
}

// Mesma regra da aplicação (CriarPautasEntrada e urlPublicaHttp): http ou https, endereço público, sem usuário nem senha.
function urlValida(valor) {
  if (!valor || valor.length > 2000 || !URL.canParse(valor)) return false;
  const url = new URL(valor);
  return /^https?:$/.test(url.protocol) && !url.username && !url.password && url.hostname.includes('.');
}

const espera = (ms) => new Promise((resolver) => window.setTimeout(resolver, ms));
const dolar = (valor) => `US$ ${valor.toFixed(3).replace('.', ',')}`;
const hora = (data) => data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const AGORA = Date.now();
const haMinutos = (minutos) => new Date(AGORA - minutos * 60000);

function relativo(data) {
  const minutos = Math.floor((Date.now() - data.getTime()) / 60000);
  if (minutos < 1) return `às ${hora(data)}`;
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? 'ontem' : `há ${dias} dias`;
}

const armazenamento = {
  disponivel: (() => {
    try {
      localStorage.setItem('apollo.identidade.teste', '1');
      localStorage.removeItem('apollo.identidade.teste');
      return true;
    } catch {
      return false;
    }
  })(),
  ler(chave) {
    try { return JSON.parse(localStorage.getItem(chave) ?? 'null'); } catch { return null; }
  },
  gravar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); return true; } catch { return false; }
  },
  apagar(chave) {
    try { localStorage.removeItem(chave); } catch { /* indisponível: nada a apagar */ }
  },
};

/* Popups (select e menu de ações): só um aberto por vez. */
let fecharPopupAberto = null;
function registrarPopup(fechar) {
  if (fecharPopupAberto && fecharPopupAberto !== fechar) fecharPopupAberto(false);
  fecharPopupAberto = fechar;
}
function liberarPopup(fechar) {
  if (fecharPopupAberto === fechar) fecharPopupAberto = null;
}

/* ===== Tema: um único estado governa a página, os diálogos e o menu do usuário. ===== */
// Tema inicial: a escolha salva; sem ela, escuro. A preferência do sistema não é consultada.
function temaSelecionado() {
  return document.querySelector('input[name="tema"]:checked')?.value === 'claro' ? 'claro' : 'escuro';
}

function aplicarTema() {
  const tema = temaSelecionado();
  raiz.dataset.tema = tema;
  for (const dialogo of dialogos) dialogo.dataset.tema = tema;
  metaCorTema.content = coresDoTopo[tema];
  for (const item of document.querySelectorAll('[data-tema-menu]')) item.setAttribute('aria-checked', String(item.dataset.temaMenu === tema));
}

function definirTema(tema, { salvar = true } = {}) {
  const opcao = document.querySelector(`input[name="tema"][value="${tema}"]`);
  if (opcao) opcao.checked = true;
  aplicarTema();
  if (salvar) armazenamento.gravar(CHAVE_TEMA, tema);
}

for (const opcao of document.querySelectorAll('input[name="tema"]')) opcao.addEventListener('change', () => definirTema(opcao.value));
definirTema(raiz.dataset.tema === 'claro' ? 'claro' : 'escuro', { salvar: false });

/* ===== Medidas reais do topo fixo e do cabeçalho fixo da revisão ===== */
const topo = document.querySelector('.topo');
function medirTopo() {
  const fixo = getComputedStyle(topo).position === 'sticky';
  raiz.style.setProperty('--idv-deslocamento-topo', fixo ? `${topo.offsetHeight}px` : '0px');
}
new ResizeObserver(medirTopo).observe(topo);
window.addEventListener('resize', medirTopo);

/* ===== Toasts ===== */
// Rodapé, no máximo dois empilhados; avisos do mesmo grupo substituem o anterior. A região é um popover manual,
// por isso fica acima de um diálogo aberto. Pausa no hover e no foco; Esc fecha o mais recente.
const regiaoToasts = document.querySelector('.regiao-toasts');
const pilhaToasts = regiaoToasts.querySelector('.pilha-toasts');
const fechamentosToast = new WeakMap();
const MAXIMO_TOASTS = 2;
const temPopover = typeof regiaoToasts.showPopover === 'function';
const modelosToast = {
  info: { tipo: 'info', titulo: 'Fila atualizada', texto: 'As pautas foram recarregadas; nenhuma mudou desde a última atualização.', tempo: 5000 },
  sucesso: { tipo: 'sucesso', titulo: 'Rascunho salvo', texto: '“Como calibrar pneus” foi salva. Você pode continuar editando.', tempo: 5000 },
  atencao: { tipo: 'atencao', titulo: 'Sessão perto de expirar', texto: 'Salve o trabalho: a sessão expira em 5 minutos.', tempo: 8000 },
  erro: { tipo: 'erro', titulo: 'Não foi possível salvar', texto: 'A conexão falhou. Seus dados continuam na tela; tente de novo.', tempo: null, acao: 'Tentar de novo' },
};
const iconesPorTipo = { info: 'i-info', sucesso: 'i-sucesso', atencao: 'i-atencao', erro: 'i-erro' };

// Com um diálogo modal aberto, o resto da página fica inerte: a região passa para dentro do diálogo (e volta ao corpo
// quando ele fecha) e é reaberta como popover para ficar acima dele, legível e com o botão Fechar ativo.
function trazerToastsParaFrente() {
  const destino = document.querySelector('dialog[open]') ?? document.body;
  if (regiaoToasts.parentElement !== destino) destino.append(regiaoToasts);
  if (!temPopover) return;
  try {
    if (regiaoToasts.matches(':popover-open')) regiaoToasts.hidePopover();
    if (pilhaToasts.children.length) regiaoToasts.showPopover();
  } catch { /* sem suporte completo: a região continua fixa no rodapé */ }
}

// Diálogo aberto: nenhum toast aparece por cima dele, em nenhuma largura. Info e sucesso saem da tela ao abrir;
// atenção e erro (e qualquer aviso novo) esperam o diálogo fechar. O contexto da decisão fica no resumo do diálogo.
const toastsEmEspera = [];
const configuracoesToast = new WeakMap();
// A gaveta do menu no celular segue a mesma regra: nenhum toast por cima dela.
const dialogoAberto = () => document.querySelector('dialog[open], .menu-painel.aberto');

function suspenderToastsParaDialogo() {
  for (const toast of [...pilhaToasts.children]) {
    const configuracao = configuracoesToast.get(toast);
    if (configuracao && (configuracao.tipo === 'atencao' || configuracao.tipo === 'erro')) toastsEmEspera.push(configuracao);
    fechamentosToast.get(toast)?.({ devolverFoco: false });
  }
}

function liberarToastsEmEspera() {
  if (dialogoAberto()) return;
  const pendentes = toastsEmEspera.splice(0).slice(-MAXIMO_TOASTS);
  for (const configuracao of pendentes) mostrarToast(configuracao);
}

function mostrarToast(configuracao) {
  if (dialogoAberto()) {
    toastsEmEspera.push(configuracao);
    return;
  }
  const { tipo, titulo, texto, tempo = 5000, acao, grupo } = configuracao;
  const origem = document.activeElement;
  if (grupo) {
    const anterior = pilhaToasts.querySelector(`[data-grupo="${grupo}"]`);
    if (anterior) fechamentosToast.get(anterior)?.({ devolverFoco: false });
  }
  const toast = el('div', { class: `toast toast-${tipo}`, role: tipo === 'erro' ? 'alert' : 'status', 'data-grupo': grupo });
  toast.classList.toggle('toast-com-descricao', Boolean(texto));
  const corpo = el('div', { class: 'faixa-texto' }, el('p', { class: 'faixa-titulo' }, titulo));
  if (texto) corpo.append(el('p', {}, texto));
  const botaoFechar = el('button', { type: 'button', class: 'botao terciario so-icone', 'aria-label': `Fechar notificação: ${titulo}` }, criarIcone('i-fechar'));
  const dica = el('span', { class: 'com-dica' }, botaoFechar, el('span', { class: 'dica', 'aria-hidden': 'true' }, 'Fechar'));
  toast.append(criarIcone(iconesPorTipo[tipo]), corpo, dica);

  let restante = tempo;
  let inicio = 0;
  let temporizador = 0;
  let sobre = false;
  let focado = false;

  function fechar({ devolverFoco = true } = {}) {
    window.clearTimeout(temporizador);
    const tinhaFoco = toast.contains(document.activeElement);
    toast.remove();
    if (!pilhaToasts.children.length && temPopover && regiaoToasts.matches(':popover-open')) regiaoToasts.hidePopover();
    if (devolverFoco && tinhaFoco && origem?.isConnected && origem.getClientRects().length) origem.focus();
  }
  const agendar = () => {
    if (restante == null || sobre || focado) return;
    inicio = Date.now();
    temporizador = window.setTimeout(fechar, restante);
  };
  const suspender = () => {
    if (restante == null || !temporizador) return;
    window.clearTimeout(temporizador);
    temporizador = 0;
    restante -= Date.now() - inicio;
  };

  if (acao) {
    const botaoAcao = el('button', { type: 'button', class: 'botao secundario compacto' }, acao);
    botaoAcao.addEventListener('click', async () => {
      if (estaOcupado(botaoAcao)) return;
      marcarOcupado(botaoAcao);
      await espera(700);
      fechar();
      mostrarToast({ ...modelosToast.sucesso, grupo: 'salvar' });
    });
    corpo.append(botaoAcao);
  }

  botaoFechar.addEventListener('click', () => fechar());
  toast.addEventListener('mouseenter', () => { sobre = true; suspender(); });
  toast.addEventListener('mouseleave', () => { sobre = false; agendar(); });
  toast.addEventListener('focusin', () => { focado = true; suspender(); });
  toast.addEventListener('focusout', (evento) => {
    if (!toast.contains(evento.relatedTarget)) { focado = false; agendar(); }
  });

  fechamentosToast.set(toast, fechar);
  configuracoesToast.set(toast, configuracao);
  pilhaToasts.append(toast);
  while (pilhaToasts.children.length > MAXIMO_TOASTS) fechamentosToast.get(pilhaToasts.firstElementChild)?.({ devolverFoco: false });
  trazerToastsParaFrente();
  agendar();
}

for (const botao of document.querySelectorAll('[data-toast]')) {
  botao.addEventListener('click', () => {
    const tipo = botao.dataset.toast;
    const modelo = modelosToast[tipo];
    const exemplo = document.querySelector('[data-descricao-aviso]').checked ? modelo : { tipo, titulo: modelo.titulo, tempo: modelo.tempo };
    mostrarToast({ ...exemplo, grupo: `exemplo-${tipo}` });
  });
}

/* ===== Menus móveis: abrem e fecham pelo botão, prendem o foco enquanto abertos e fecham com Esc. ===== */
const fechamentosMenuMovel = [];

function prepararMenuMovel(botao) {
  const painel = document.getElementById(botao.getAttribute('aria-controls'));
  const rotulo = botao.querySelector('.rotulo-menu');
  const rotuloFechado = rotulo.textContent;
  const consulta = window.matchMedia(botao.dataset.menuAte);
  const estaAberto = () => painel.classList.contains('aberto');
  // No painel, o menu do celular é uma gaveta com fundo e botão de fechar próprios: o foco fica preso dentro dela.
  const gaveta = painel.classList.contains('menu-painel');
  const fundo = gaveta ? painel.parentElement.querySelector('[data-fundo-gaveta]') : null;
  const focaveis = () => (gaveta ? focaveisDe(painel) : [botao, ...focaveisDe(painel)]);

  function abrir() {
    if (gaveta) suspenderToastsParaDialogo();
    painel.classList.add('aberto');
    if (fundo) fundo.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    rotulo.textContent = 'Fechar';
    focaveis()[gaveta ? 0 : 1]?.focus();
  }

  function fechar({ devolverFoco = true } = {}) {
    if (!estaAberto()) return;
    painel.classList.remove('aberto');
    if (fundo) fundo.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    rotulo.textContent = rotuloFechado;
    if (devolverFoco) botao.focus();
    if (gaveta) window.setTimeout(liberarToastsEmEspera, 0);
  }
  painel.querySelector('[data-fechar-gaveta]')?.addEventListener('click', () => fechar());
  fundo?.addEventListener('click', () => fechar());

  function aoTeclar(evento) {
    if (!estaAberto() || evento.defaultPrevented || !consulta.matches) return;
    if (evento.key === 'Escape') {
      evento.preventDefault();
      fechar();
      return;
    }
    if (evento.key !== 'Tab') return;
    const lista = focaveis();
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  }

  botao.addEventListener('click', () => (estaAberto() ? fechar() : abrir()));
  botao.addEventListener('keydown', aoTeclar);
  painel.addEventListener('keydown', aoTeclar);
  painel.addEventListener('click', (evento) => {
    if (evento.target.closest('a, [role^="menuitem"]:not([aria-haspopup])')) fechar({ devolverFoco: false });
  });
  document.addEventListener('click', (evento) => {
    if (!painel.contains(evento.target) && !botao.contains(evento.target)) fechar({ devolverFoco: false });
  });
  consulta.addEventListener('change', () => fechar({ devolverFoco: false }));
  fechamentosMenuMovel.push(fechar);
}

for (const botao of document.querySelectorAll('[data-menu-movel]')) prepararMenuMovel(botao);

/* ===== Diálogos ===== */
// Foco preso; Esc, X, Cancelar e clique fora passam pelo mesmo caminho e, com alterações não salvas, pedem a mesma
// confirmação de descarte. O foco volta à origem (ou ao botão do menu que abriu o item).
const origensDialogo = new WeakMap();

function abrirDialogo(dialogo, origem = document.activeElement) {
  const menu = origem?.closest?.('[data-menu-acoes]');
  if (menu) origem = menu.querySelector('[aria-haspopup="menu"]');
  dialogo.dataset.tema = temaSelecionado();
  dialogo.alterado = false;
  const descarte = dialogo.querySelector('.confirmar-descarte');
  if (descarte) {
    descarte.hidden = true;
    dialogo.querySelector('.acoes-dialogo > .acoes-padrao').hidden = false;
  }
  origensDialogo.set(dialogo, origem);
  suspenderToastsParaDialogo();
  dialogo.showModal();
  trazerToastsParaFrente();
}

function pedirFechamento(dialogo) {
  if (estaOcupado(dialogo)) return;
  if (dialogo.hasAttribute('data-confirma-descarte') && dialogo.alterado) {
    const descarte = dialogo.querySelector('.confirmar-descarte');
    dialogo.querySelector('.acoes-dialogo > .acoes-padrao').hidden = true;
    descarte.hidden = false;
    descarte.querySelector('[data-continuar-editando]').focus();
    return;
  }
  dialogo.close('cancelar');
}

for (const dialogo of dialogos) {
  dialogo.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Tab') return;
    const lista = focaveisDe(dialogo);
    if (!lista.length) return;
    const primeiro = lista[0];
    const ultimo = lista[lista.length - 1];
    if (evento.shiftKey && document.activeElement === primeiro) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && document.activeElement === ultimo) {
      evento.preventDefault();
      primeiro.focus();
    }
  });
  dialogo.addEventListener('cancel', (evento) => {
    evento.preventDefault();
    pedirFechamento(dialogo);
  });
  dialogo.addEventListener('click', (evento) => {
    if (evento.target !== dialogo) return;
    const caixa = dialogo.getBoundingClientRect();
    const fora = evento.clientX < caixa.left || evento.clientX > caixa.right || evento.clientY < caixa.top || evento.clientY > caixa.bottom;
    if (fora) pedirFechamento(dialogo);
  });
  dialogo.addEventListener('close', () => {
    const origem = origensDialogo.get(dialogo);
    if (origem?.isConnected && origem.getClientRects().length) origem.focus();
    trazerToastsParaFrente();
    // Avisos que chegaram com o diálogo aberto aparecem depois que ele fecha.
    window.setTimeout(liberarToastsEmEspera, 0);
  });
  for (const botao of dialogo.querySelectorAll('[data-fechar-dialogo]')) {
    botao.addEventListener('click', () => pedirFechamento(dialogo));
  }
  if (dialogo.hasAttribute('data-confirma-descarte')) {
    const formulario = dialogo.querySelector('form');
    const marcar = () => { dialogo.alterado = true; };
    formulario.addEventListener('input', marcar);
    formulario.addEventListener('change', marcar);
    formulario.addEventListener('selecao', marcar);
    const descarte = dialogo.querySelector('.confirmar-descarte');
    descarte.querySelector('[data-continuar-editando]').addEventListener('click', () => {
      descarte.hidden = true;
      dialogo.querySelector('.acoes-dialogo > .acoes-padrao').hidden = false;
      focaveisDe(dialogo.querySelector('.corpo-dialogo'))[0]?.focus();
    });
    descarte.querySelector('[data-descartar]').addEventListener('click', () => {
      dialogo.alterado = false;
      dialogo.close('descartado');
    });
  }
}

/* Confirmação destrutiva genérica: Cancelar recebe o foco; sem X. */
const dialogoConfirmar = document.querySelector('#dialogo-confirmar');
const botaoConfirmarAcao = dialogoConfirmar.querySelector('[data-confirmar-acao]');
let acaoConfirmada = null;
const confirmacoes = {
  'excluir-pauta': {
    titulo: 'Excluir pauta?',
    descricao: 'A pauta “Guia de voluntariado em hospitais públicos”, o texto gerado e o histórico de validação serão apagados. Essa ação não pode ser desfeita.',
    rotulo: 'Excluir',
    executar: () => mostrarToast({ tipo: 'sucesso', titulo: 'Exclusão simulada', texto: 'Nesta demonstração nada é apagado: a pauta continua na fila.' }),
  },
};

// Confirmação destrutiva por padrão (botão perigo); a que não apaga nada, como "Voltar para esta
// versão" do personagem, passa variante "primario", como o ap-dialogo do painel.
function abrirConfirmacao({ titulo, descricao, rotulo, executar, variante = 'perigo' }, origem) {
  dialogoConfirmar.querySelector('#titulo-confirmar').textContent = titulo;
  dialogoConfirmar.querySelector('#descricao-confirmar').textContent = descricao;
  botaoConfirmarAcao.textContent = rotulo;
  botaoConfirmarAcao.classList.toggle('perigo', variante === 'perigo');
  botaoConfirmarAcao.classList.toggle('primario', variante === 'primario');
  acaoConfirmada = executar;
  abrirDialogo(dialogoConfirmar, origem);
}

botaoConfirmarAcao.addEventListener('click', async () => {
  if (estaOcupado(botaoConfirmarAcao)) return;
  const executar = acaoConfirmada;
  marcarOcupado(botaoConfirmarAcao);
  await espera(700);
  liberar(botaoConfirmarAcao);
  dialogoConfirmar.close('confirmado');
  executar?.();
});

/* Esc: primeiro dispensa a dica visível; sem dica, fecha o toast mais recente (fora de diálogos e menus). */
document.addEventListener('keydown', (evento) => {
  if (evento.key !== 'Escape' || evento.defaultPrevented) return;
  const dicaVisivel = document.querySelector('.com-dica:is(:hover, :focus-within):not(.dica-dispensada)');
  if (dicaVisivel && dicaVisivel.querySelector('.dica:not(:empty)')) {
    dicaVisivel.classList.add('dica-dispensada');
    return;
  }
  if (document.querySelector('dialog[open]')) return;
  const ultimo = pilhaToasts.lastElementChild;
  if (ultimo) fechamentosToast.get(ultimo)?.();
});

for (const tipoEvento of ['mouseleave', 'focusout']) {
  document.addEventListener(tipoEvento, (evento) => {
    const alvo = evento.target.closest?.('.com-dica');
    if (alvo && !alvo.matches(':hover, :focus-within')) alvo.classList.remove('dica-dispensada');
  }, true);
}

/* ===== Abas: setas, Home e End com ativação automática. ===== */
function prepararAbas(lista, aoSelecionar) {
  const abas = [...lista.querySelectorAll('[role="tab"]')];
  function selecionar(aba, focar = false) {
    for (const item of abas) {
      const ativa = item === aba;
      item.setAttribute('aria-selected', String(ativa));
      item.tabIndex = ativa ? 0 : -1;
      const painel = document.getElementById(item.getAttribute('aria-controls'));
      if (aoSelecionar) painel.classList.toggle('ativa', ativa);
      else painel.hidden = !ativa;
    }
    aoSelecionar?.(aba);
    if (focar) aba.focus();
  }
  lista.addEventListener('click', (evento) => {
    const aba = evento.target.closest('[role="tab"]');
    if (aba) selecionar(aba);
  });
  lista.addEventListener('keydown', (evento) => {
    const atual = abas.indexOf(document.activeElement);
    if (atual < 0) return;
    const destinos = { ArrowRight: atual + 1, ArrowLeft: atual - 1, Home: 0, End: abas.length - 1 };
    if (!(evento.key in destinos)) return;
    evento.preventDefault();
    selecionar(abas[(destinos[evento.key] + abas.length) % abas.length], true);
  });
  return { selecionar: (id, focar) => selecionar(abas.find((aba) => aba.getAttribute('aria-controls') === id), focar) };
}

/* ===== Menu de ações: Enter, Espaço e setas abrem; setas, Home e End navegam; Esc e Tab fecham. ===== */
function prepararMenuAcoes(container) {
  const botao = container.querySelector('[aria-haspopup="menu"]');
  const painel = container.querySelector('[role="menu"]');
  const itens = () => [...painel.querySelectorAll('[role^="menuitem"]')].filter((item) => !item.hidden && !item.closest('[hidden]:not([role="menu"])'));

  function abrir(indice = 0) {
    registrarPopup(fechar);
    painel.hidden = false;
    botao.setAttribute('aria-expanded', 'true');
    itens().at(indice)?.focus();
  }
  function fechar(devolver = true) {
    if (painel.hidden) return;
    painel.hidden = true;
    botao.setAttribute('aria-expanded', 'false');
    liberarPopup(fechar);
    if (devolver) botao.focus();
  }
  botao.addEventListener('click', () => (painel.hidden ? abrir() : fechar()));
  botao.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowDown') { evento.preventDefault(); abrir(0); }
    if (evento.key === 'ArrowUp') { evento.preventDefault(); abrir(-1); }
  });
  painel.addEventListener('keydown', (evento) => {
    const lista = itens();
    const atual = lista.indexOf(document.activeElement);
    const mover = { ArrowDown: atual + 1, ArrowUp: atual - 1, Home: 0, End: lista.length - 1 };
    if (evento.key in mover) {
      evento.preventDefault();
      lista[(mover[evento.key] + lista.length) % lista.length].focus();
    } else if (evento.key === 'Escape') {
      evento.preventDefault();
      evento.stopPropagation();
      fechar();
    } else if (evento.key === 'Tab') {
      fechar(false);
    }
  });
  // Em captura: o menu fecha e devolve o foco antes de o item agir (abrir diálogo, sair, trocar tema).
  painel.addEventListener('click', (evento) => {
    const item = evento.target.closest('[role^="menuitem"]');
    if (!item) return;
    if (item.getAttribute('aria-disabled') === 'true') {
      evento.stopImmediatePropagation();
      return;
    }
    fechar();
  }, true);
  document.addEventListener('pointerdown', (evento) => {
    if (!container.contains(evento.target)) fechar(false);
  });
}

for (const menu of document.querySelectorAll('[data-menu-acoes]')) prepararMenuAcoes(menu);

/* ===== Select próprio: gatilho e lista (listbox); com busca, digitar filtra. ===== */
let sequencia = 0;
function prepararSelecao(container) {
  const gatilho = container.querySelector('.selecao-gatilho');
  const painel = container.querySelector('.selecao-painel');
  const lista = painel.querySelector('[role="listbox"]');
  const busca = painel.querySelector('.selecao-busca input');
  const vazio = painel.querySelector('.selecao-vazio');
  const valor = container.querySelector('.selecao-valor');
  const alvoAtivo = busca ?? lista;
  lista.id ||= `lista-${++sequencia}`;
  gatilho.setAttribute('aria-controls', lista.id);
  if (busca) {
    busca.setAttribute('role', 'combobox');
    busca.setAttribute('aria-controls', lista.id);
    busca.setAttribute('aria-expanded', 'true');
    busca.setAttribute('aria-autocomplete', 'list');
  }
  let ativa = null;
  let digitado = '';
  let temporizadorDigitado = 0;
  const todas = () => [...lista.querySelectorAll('[role="option"]')];
  const visiveis = () => todas().filter((opcao) => !opcao.hidden);

  function sincronizar() {
    for (const opcao of todas()) {
      opcao.id ||= `opcao-${++sequencia}`;
      opcao.setAttribute('aria-selected', String(opcao.dataset.valor === container.dataset.valor));
    }
  }
  function marcarAtiva(opcao) {
    ativa?.classList.remove('ativa');
    ativa = opcao ?? null;
    if (ativa) {
      ativa.classList.add('ativa');
      alvoAtivo.setAttribute('aria-activedescendant', ativa.id);
      ativa.scrollIntoView({ block: 'nearest' });
    } else {
      alvoAtivo.removeAttribute('aria-activedescendant');
    }
  }
  function filtrar() {
    const termo = normalizarBusca(busca.value.trim());
    for (const opcao of todas()) opcao.hidden = !normalizarBusca(opcao.textContent).includes(termo);
    const quantidade = visiveis().length;
    if (vazio) vazio.textContent = quantidade ? '' : `Nenhuma opção para “${busca.value.trim()}”.`;
    marcarAtiva(visiveis()[0]);
  }
  function abrir(destino = 'selecionada') {
    registrarPopup(fechar);
    painel.hidden = false;
    gatilho.setAttribute('aria-expanded', 'true');
    if (busca) {
      busca.value = '';
      filtrar();
      busca.focus();
    } else {
      lista.focus();
    }
    const selecionada = visiveis().find((opcao) => opcao.getAttribute('aria-selected') === 'true');
    marcarAtiva(destino === 'ultima' ? visiveis().at(-1) : selecionada ?? visiveis()[0]);
  }
  function fechar(devolver = true) {
    if (painel.hidden) return;
    painel.hidden = true;
    gatilho.setAttribute('aria-expanded', 'false');
    marcarAtiva(null);
    liberarPopup(fechar);
    if (devolver) gatilho.focus();
  }
  function definir(novoValor) {
    container.dataset.valor = novoValor;
    const opcao = todas().find((item) => item.dataset.valor === novoValor);
    if (opcao) valor.textContent = opcao.dataset.rotulo ?? opcao.textContent.trim();
    else if (container.dataset.vazio) valor.textContent = container.dataset.vazio;
    sincronizar();
  }
  function escolher(opcao) {
    definir(opcao.dataset.valor);
    fechar();
    container.dispatchEvent(new CustomEvent('selecao', { bubbles: true, detail: { valor: container.dataset.valor } }));
  }
  function mover(passo) {
    const opcoes = visiveis();
    if (!opcoes.length) return;
    const indice = opcoes.indexOf(ativa);
    marcarAtiva(opcoes[Math.max(0, Math.min(opcoes.length - 1, indice + passo))]);
  }
  function aoTeclar(evento) {
    switch (evento.key) {
      case 'ArrowDown': evento.preventDefault(); mover(1); break;
      case 'ArrowUp': evento.preventDefault(); mover(-1); break;
      case 'Home': if (!busca) { evento.preventDefault(); marcarAtiva(visiveis()[0]); } break;
      case 'End': if (!busca) { evento.preventDefault(); marcarAtiva(visiveis().at(-1)); } break;
      case 'Enter': evento.preventDefault(); if (ativa) escolher(ativa); break;
      case ' ': if (!busca) { evento.preventDefault(); if (ativa) escolher(ativa); } break;
      case 'Escape': evento.preventDefault(); evento.stopPropagation(); fechar(); break;
      case 'Tab': fechar(false); break;
      default:
        if (!busca && evento.key.length === 1) {
          window.clearTimeout(temporizadorDigitado);
          digitado += normalizarBusca(evento.key);
          temporizadorDigitado = window.setTimeout(() => { digitado = ''; }, 600);
          const encontrada = visiveis().find((opcao) => normalizarBusca(opcao.textContent.trim()).startsWith(digitado));
          if (encontrada) marcarAtiva(encontrada);
        }
    }
  }
  gatilho.addEventListener('click', () => (painel.hidden ? abrir() : fechar()));
  gatilho.addEventListener('keydown', (evento) => {
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault();
      abrir(evento.key === 'ArrowUp' ? 'ultima' : 'selecionada');
    }
  });
  lista.addEventListener('keydown', aoTeclar);
  busca?.addEventListener('keydown', aoTeclar);
  busca?.addEventListener('input', filtrar);
  lista.addEventListener('click', (evento) => {
    const opcao = evento.target.closest('[role="option"]');
    if (opcao) escolher(opcao);
  });
  document.addEventListener('pointerdown', (evento) => {
    if (!container.contains(evento.target)) fechar(false);
  });
  if (container.dataset.valor == null && !busca) definir(todas()[0]?.dataset.valor ?? '');
  else sincronizar();
  container.selecao = { definir, sincronizar };
}

for (const selecao of document.querySelectorAll('[data-selecao]')) prepararSelecao(selecao);

/* ===== Demonstrações de componentes ===== */
async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

document.addEventListener('click', async (evento) => {
  const alvo = evento.target.closest('[data-copiar]');
  if (!alvo) return;
  if (await copiarTexto(alvo.dataset.copiar)) {
    mostrarToast({ tipo: 'sucesso', titulo: 'Código copiado', texto: `${alvo.dataset.copiar} está na área de transferência.`, grupo: 'copiar' });
  } else {
    mostrarToast({ tipo: 'erro', titulo: 'Não foi possível copiar', texto: 'O navegador bloqueou a cópia. Selecione o código no campo “Código da pauta” e copie com Ctrl+C.', tempo: null, grupo: 'copiar' });
  }
});

const botaoSalvar = document.querySelector('[data-demo-salvar]');
botaoSalvar.addEventListener('click', async () => {
  if (estaOcupado(botaoSalvar)) return;
  marcarOcupado(botaoSalvar);
  await espera(900);
  liberar(botaoSalvar);
  mostrarToast({ ...modelosToast.sucesso, grupo: 'salvar' });
});

const botaoAtualizar = document.querySelector('[data-demo-atualizar]');
botaoAtualizar.addEventListener('click', async () => {
  if (estaOcupado(botaoAtualizar)) return;
  marcarOcupado(botaoAtualizar);
  await espera(800);
  liberar(botaoAtualizar);
  mostrarToast({ ...modelosToast.info, grupo: 'atualizar' });
});

/* Faixas de aviso: fechar e reabrir. */
const botaoRestaurarFaixas = document.querySelector('[data-restaurar-faixas]');
const faixas = [...document.querySelectorAll('[data-faixa]')];

for (const botao of document.querySelectorAll('[data-fechar-faixa]')) {
  botao.addEventListener('click', () => {
    const faixa = botao.closest('[data-faixa]');
    faixa.hidden = true;
    botaoRestaurarFaixas.hidden = false;
    const proxima = faixas.slice(faixas.indexOf(faixa) + 1).find((item) => !item.hidden) ?? faixas.find((item) => !item.hidden);
    (proxima?.querySelector('[data-fechar-faixa]') ?? botaoRestaurarFaixas).focus();
  });
}

botaoRestaurarFaixas.addEventListener('click', () => {
  for (const faixa of faixas) faixa.hidden = false;
  botaoRestaurarFaixas.hidden = true;
  faixas[0].querySelector('[data-fechar-faixa]').focus();
});

/* Exemplos fixos dos avisos do rodapé: fechar e reabrir. */
const botaoRestaurarExemplosAviso = document.querySelector('[data-restaurar-exemplos-aviso]');
const exemplosAviso = [...document.querySelectorAll('.exemplos-avisos .toast')];

for (const botao of document.querySelectorAll('[data-fechar-exemplo-aviso]')) {
  botao.addEventListener('click', () => {
    const exemplo = botao.closest('.toast');
    exemplo.hidden = true;
    botaoRestaurarExemplosAviso.hidden = false;
    const proximo = exemplosAviso.slice(exemplosAviso.indexOf(exemplo) + 1).find((item) => !item.hidden) ?? exemplosAviso.find((item) => !item.hidden);
    (proximo?.querySelector('[data-fechar-exemplo-aviso]') ?? botaoRestaurarExemplosAviso).focus();
  });
}

botaoRestaurarExemplosAviso.addEventListener('click', () => {
  for (const exemplo of exemplosAviso) exemplo.hidden = false;
  botaoRestaurarExemplosAviso.hidden = true;
  exemplosAviso[0].querySelector('[data-fechar-exemplo-aviso]').focus();
});

/* ===== Painel simulado: estados, papéis e vistas ===== */
const ESTADOS = {
  geracao: { rotulo: 'Em geração', tom: 'neutro', icone: 'i-processando', descricao: 'Texto e imagem estão sendo gerados.' },
  validacao: { rotulo: 'Em validação', tom: 'neutro', icone: 'i-checagem', descricao: 'A checagem automática está rodando.' },
  revisao: { rotulo: 'Revisão pendente', tom: 'neutro', icone: 'i-relogio', descricao: 'Aguarda a leitura de um revisor.' },
  aprovada: { rotulo: 'Aprovada', tom: 'sucesso', icone: 'i-check', descricao: 'Pronta para publicar; publicar é outra ação.' },
  publicando: { rotulo: 'Publicando', tom: 'neutro', icone: 'i-atualizar', descricao: 'Enviada ao site; aguarda a confirmação.' },
  publicada: { rotulo: 'Publicada', tom: 'sucesso', icone: 'i-sucesso', descricao: 'No ar no site de destino.' },
  falhou: { rotulo: 'Falhou', tom: 'erro', icone: 'i-x-circulo', descricao: 'O processamento parou por falha do sistema; reprocessar não perde nada.' },
  rejeitada: { rotulo: 'Rejeitada', tom: 'neutro', icone: 'i-proibido', descricao: 'Recusada na revisão, com motivo no histórico.' },
};

function etiquetaEstado(chave) {
  const estado = ESTADOS[chave];
  return el('span', { class: `estado ${estado.tom}` }, criarIcone(estado.icone), estado.rotulo);
}

// Tema (REGRAS §44): só o administrador tem as permissões de tema; editor e revisor não acessam Administração.
const PERMISSOES = {
  admin: new Set(['criar', 'admin', 'editar', 'regenerar', 'rejeitar', 'aprovar', 'publicar', 'reprocessar',
    'tema.visualizar', 'tema.editar', 'tema.publicar', 'tema.restaurar']),
  editor: new Set(['criar', 'editar', 'regenerar', 'rejeitar', 'aprovar', 'publicar', 'reprocessar']),
  revisor: new Set(['editar', 'regenerar', 'rejeitar', 'aprovar']),
};
const ROTULOS_PAPEL = { admin: 'Administrador', editor: 'Editor', revisor: 'Revisor' };
// A estrutura segue o menu (02_DESIGN.md §8.1 e REGRAS §45): módulo / item / tela interna, com o mesmo caminho
// na rota, na pasta da página, no breadcrumb e na chave de permissão. Módulo é texto; item é link; a última parte é a atual.
const TRILHAS = {
  inicio: [{ texto: 'Início' }],
  fila: [{ texto: 'Conteúdo' }, { texto: 'Fila editorial' }],
  revisao: [{ texto: 'Conteúdo' }, { texto: 'Fila editorial', vista: 'fila' }, { texto: 'Pauta', pauta: true }, { texto: 'Revisão' }],
  publicar: [{ texto: 'Conteúdo' }, { texto: 'Fila editorial', vista: 'fila' }, { texto: 'Pauta', pauta: true }, { texto: 'Publicar' }],
  'fim-revisao': [{ texto: 'Conteúdo' }, { texto: 'Fila editorial', vista: 'fila' }, { texto: 'Fim do recorte' }],
  'midia-pecas': [{ texto: 'Mídia' }, { texto: 'Peças' }],
  'midia-artigo': [{ texto: 'Mídia' }, { texto: 'Peças', vista: 'midia-pecas' }, { texto: 'Pacote do artigo' }],
  sites: [{ texto: 'Administração' }, { texto: 'Sites' }],
  usuarios: [{ texto: 'Administração' }, { texto: 'Usuários' }],
  aparencia: [{ texto: 'Administração' }, { texto: 'Aparência' }],
};
// Rota e pasta previstas na Fase 2 para cada vista (mesmo caminho do menu); exibidas nos metadados da trilha.
const ROTAS_PREVISTAS = {
  inicio: '/inicio',
  fila: '/conteudo/fila-editorial',
  revisao: '/conteudo/pautas/:id/revisao',
  publicar: '/conteudo/pautas/:id/publicar',
  'fim-revisao': '/conteudo/fila-editorial',
  'midia-pecas': '/midia/pecas',
  'midia-artigo': '/midia/pecas/:pautaId',
  sites: '/administracao/sites',
  usuarios: '/administracao/usuarios',
  aparencia: '/administracao/aparencia',
};
const MENU_DA_VISTA = { revisao: 'fila', publicar: 'fila', 'fim-revisao': 'fila', 'midia-artigo': 'midia-pecas' };
const REQUISITO_VISTA = { aparencia: 'tema.visualizar', sites: 'admin', usuarios: 'admin' };

const painelEditorial = document.querySelector('#painel');
const trilha = document.querySelector('[data-trilha]');
let papel = 'admin';
let vistaAtual = 'inicio';
const estadosTela = { fila: 'dados', usuarios: 'dados' };
// Pautas criadas pelo diálogo Nova pauta (issue #132): destacadas na fila até a pessoa sair dela.
const pautasNovas = new Set();
const MOTIVO_NOVA_PAUTA = 'só editor e administrador criam pautas.';
const pode = (acao) => PERMISSOES[papel].has(acao);

function aplicarPapel() {
  for (const item of document.querySelectorAll('[data-requer]')) item.hidden = !pode(item.dataset.requer);
  for (const item of document.querySelectorAll('[data-requer-nao]')) item.hidden = pode(item.dataset.requerNao);
  for (const rotulo of document.querySelectorAll('[data-rotulo-papel]')) rotulo.textContent = ROTULOS_PAPEL[papel];
  const requisito = REQUISITO_VISTA[vistaAtual];
  if (requisito && !pode(requisito)) irParaVista('inicio', { focar: false });
  renderizarFila();
  renderizarSites();
  if (vistaAtual === 'revisao') renderizarRevisao();
  if (vistaAtual === 'publicar') renderizarPublicar();
  if (vistaAtual === 'fim-revisao') renderizarFimRevisao();
  if (vistaAtual === 'inicio') renderizarInicio();
  if (vistaAtual === 'midia-artigo') renderizarMidiaArtigo();
  const perfilSites = document.querySelector('[data-perfil-sites]');
  if (perfilSites) perfilSites.textContent = papel === 'admin' ? 'Todos os sites' : SITES.slice(0, 2).map((site) => site.nome).join('; ');
}

for (const opcao of document.querySelectorAll('input[name="papel"]')) {
  opcao.addEventListener('change', () => {
    papel = opcao.value;
    aplicarPapel();
    // Trocas seguidas de papel substituem o aviso anterior em vez de empilhar.
    mostrarToast({ tipo: 'info', titulo: `Papel: ${ROTULOS_PAPEL[papel]}`, texto: 'O menu e as ações disponíveis mudaram conforme as permissões do papel.', grupo: 'papel' });
  });
}

// Ao trocar de tela, avisos antigos de sucesso e informação saem; fica só o mais recente, para não cobrir a tela nova.
function enxugarToasts() {
  const antigos = [...pilhaToasts.children].slice(0, -1).filter((toast) => /toast-(info|sucesso)/.test(toast.className));
  for (const toast of antigos) fechamentosToast.get(toast)?.({ devolverFoco: false });
}

// Barra de carregamento da página: aparece no topo da área principal ao trocar de tela, por pouco tempo.
const barraPagina = document.querySelector('[data-barra-pagina]');
let temporizadorBarraPagina = 0;
function mostrarCarregamentoPagina() {
  window.clearTimeout(temporizadorBarraPagina);
  barraPagina.hidden = false;
  temporizadorBarraPagina = window.setTimeout(() => { barraPagina.hidden = true; }, 380);
}

// O botão do módulo pode estar dentro do envoltório da dica (menu recolhido): não é filho direto.
function expandirModulo(modulo, expandir) {
  const botao = modulo?.querySelector('.item-modulo');
  if (!botao) return;
  botao.setAttribute('aria-expanded', String(expandir));
  modulo.querySelector(':scope > .submenu').hidden = !expandir;
}

function renderizarTrilha(nome) {
  trilha.replaceChildren(...TRILHAS[nome].map((parte, indice, partes) => {
    const ultima = indice === partes.length - 1;
    if (ultima) return el('li', {}, el('span', { 'aria-current': 'page' }, parte.texto));
    if (parte.vista) return el('li', {}, el('a', { href: `#vista-${parte.vista}`, 'data-ir-vista': parte.vista }, parte.texto));
    if (parte.pauta) {
      const id = nome === 'publicar' ? pautaPublicar : rev.pautaId;
      const pauta = pautaPorId(id);
      return el('li', {}, el('a', { href: `#pauta-${id}`, 'data-abrir-detalhe': id, title: pauta?.titulo, 'aria-label': `Pauta: ${pauta?.titulo ?? ''}, ver etapas` }, parte.texto));
    }
    return el('li', {}, el('span', {}, parte.texto));
  }));
  const barra = trilha.closest('.barra-superior');
  let rota = barra.querySelector('.rota-prevista');
  if (!rota) {
    rota = el('p', { class: 'rota-prevista metadados' });
    barra.querySelector('.trilha').after(rota);
  }
  rota.replaceChildren('Rota prevista: ', el('code', {}, ROTAS_PREVISTAS[nome]));
}

function irParaVista(nome, { focar = true } = {}) {
  // Nova pauta deixou de ser tela (issue #132): o endereço antigo abre a Fila editorial com o diálogo aberto.
  if (nome === 'nova-pauta') {
    irParaVista('fila', { focar });
    abrirNovaPauta();
    return;
  }
  // O destaque das pautas novas dura até a pessoa sair da lista.
  if (nome !== 'fila') pautasNovas.clear();
  enxugarToasts();
  const requisito = REQUISITO_VISTA[nome];
  if (requisito && !pode(requisito)) nome = 'inicio';
  if (vistaAtual === 'fila' && nome !== 'fila') guardarPosicaoFila();
  const anterior = vistaAtual;
  vistaAtual = nome;
  if (anterior !== nome) mostrarCarregamentoPagina();
  for (const vista of painelEditorial.querySelectorAll('.vista')) vista.hidden = vista.dataset.vista !== nome;
  const destinoMenu = MENU_DA_VISTA[nome] ?? nome;
  for (const modulo of painelEditorial.querySelectorAll('.menu-modulos .modulo')) modulo.querySelector('.item-modulo')?.removeAttribute('data-ativo');
  for (const link of painelEditorial.querySelectorAll('.menu-modulos a[data-ir-vista]')) {
    if (link.dataset.irVista === destinoMenu) {
      link.setAttribute('aria-current', 'page');
      const modulo = link.closest('.modulo');
      expandirModulo(modulo, true);
      modulo.querySelector('.item-modulo')?.setAttribute('data-ativo', '');
    } else link.removeAttribute('aria-current');
  }
  for (const link of document.querySelectorAll('.menu-horizontal a[data-ir-vista]')) {
    if (link.dataset.irVista === destinoMenu) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  renderizarTrilha(nome);
  for (const controle of document.querySelectorAll('[data-controle-vista]')) {
    const alvo = controle.dataset.controleVista;
    controle.hidden = alvo === 'lista' ? !(nome in estadosTela) : alvo !== nome;
  }
  if (nome === 'revisao') renderizarRevisao();
  if (nome === 'usuarios') renderizarUsuarios();
  if (nome === 'publicar') renderizarPublicar();
  if (nome === 'fim-revisao') renderizarFimRevisao();
  if (nome === 'fila') renderizarFila();
  if (nome === 'inicio') renderizarInicio();
  if (nome === 'midia-pecas') renderizarPacotes();
  if (nome === 'midia-artigo') renderizarMidiaArtigo();
  if (nome === 'aparencia') renderizarAparencia();
  aplicarEstadoTela();
  medirCabecalhoRevisao();
  if (focar) painelEditorial.querySelector(`#vista-${nome} h3`).focus({ preventScroll: !painelEditorial.contains(document.activeElement) });
  if (nome === 'fila' && anterior !== 'fila') restaurarPosicaoFila();
}

/* Menu lateral: módulos expansíveis, recolher no desktop e dica com o nome quando recolhido. */
const botaoRecolher = painelEditorial.querySelector('[data-recolher-menu]');
const dicaRecolher = painelEditorial.querySelector('[data-dica-recolher]');
const CHAVE_MENU = 'apollo.identidade.menu-recolhido';
function aplicarRecolhido(recolhido, { salvar = true } = {}) {
  painelEditorial.classList.toggle('menu-recolhido', recolhido);
  botaoRecolher.setAttribute('aria-expanded', String(!recolhido));
  botaoRecolher.setAttribute('aria-label', recolhido ? 'Expandir menu' : 'Recolher menu');
  botaoRecolher.querySelector('use').setAttribute('href', recolhido ? '#i-expandir-menu' : '#i-recolher');
  botaoRecolher.querySelector('.rotulo-item').textContent = recolhido ? 'Expandir menu' : 'Recolher menu';
  dicaRecolher.textContent = recolhido ? 'Expandir menu' : '';
  // Recolhido, os itens viram só ícones: cada um ganha a dica com o nome (o nome acessível continua no texto oculto).
  for (const item of painelEditorial.querySelectorAll('.menu-modulos [data-dica-menu]')) {
    const envoltorio = item.parentElement.querySelector(':scope > .com-dica-menu');
    if (recolhido && !envoltorio) {
      const dica = el('span', { class: 'com-dica com-dica-menu' }, el('span', { class: 'dica', 'aria-hidden': 'true' }, item.dataset.dicaMenu));
      item.before(dica);
      dica.prepend(item);
    } else if (!recolhido && envoltorio) {
      envoltorio.replaceWith(item);
    }
  }
  if (salvar) armazenamento.gravar(CHAVE_MENU, recolhido);
}
botaoRecolher.addEventListener('click', () => {
  aplicarRecolhido(!painelEditorial.classList.contains('menu-recolhido'));
  botaoRecolher.focus();
});
aplicarRecolhido(armazenamento.ler(CHAVE_MENU) === true, { salvar: false });

painelEditorial.querySelector('.menu-modulos').addEventListener('click', (evento) => {
  const botao = evento.target.closest('.item-modulo');
  if (!botao) return;
  const modulo = botao.closest('.modulo');
  // Recolhido, o módulo leva ao primeiro item disponível; aberto, só expande ou recolhe o grupo.
  if (painelEditorial.classList.contains('menu-recolhido') && window.matchMedia('(min-width: 48rem)').matches) {
    const primeiro = [...modulo.querySelectorAll('.submenu a[data-ir-vista]')].find((link) => !link.closest('[hidden]:not(.submenu)'));
    if (primeiro) irParaVista(primeiro.dataset.irVista);
    return;
  }
  expandirModulo(modulo, botao.getAttribute('aria-expanded') !== 'true');
});

function levarAoPainel() {
  const caixa = painelEditorial.getBoundingClientRect();
  if (caixa.top < 0 || caixa.top > window.innerHeight * 0.6) painelEditorial.scrollIntoView({ block: 'start' });
}

function aplicarEstadoTela() {
  if (!(vistaAtual in estadosTela)) return;
  const estado = estadosTela[vistaAtual];
  for (const bloco of document.querySelectorAll(`#vista-${vistaAtual} [data-estado-tela]`)) bloco.hidden = bloco.dataset.estadoTela !== estado;
  for (const opcao of document.querySelectorAll('input[name="estado-tela"]')) opcao.checked = opcao.value === estado;
}

for (const opcao of document.querySelectorAll('input[name="estado-tela"]')) {
  opcao.addEventListener('change', () => {
    estadosTela[vistaAtual] = opcao.value;
    aplicarEstadoTela();
  });
}

// "Tentar de novo": conclui a recarga da tela em que foi acionado, mesmo que a pessoa navegue durante a espera;
// um segundo clique na mesma tela não inicia outra recarga.
const recargasEmAndamento = new Set();
document.addEventListener('click', async (evento) => {
  const recarregar = evento.target.closest('[data-recarregar]');
  if (!recarregar) return;
  const vista = recarregar.closest('[data-vista]')?.dataset.vista ?? vistaAtual;
  if (recargasEmAndamento.has(vista)) return;
  recargasEmAndamento.add(vista);
  estadosTela[vista] = 'carregando';
  if (vistaAtual === vista) {
    aplicarEstadoTela();
    painelEditorial.querySelector(`#vista-${vista} h3`).focus();
  }
  await espera(900);
  estadosTela[vista] = 'dados';
  recargasEmAndamento.delete(vista);
  if (vista === 'fila') ultimaAtualizacao = new Date();
  if (vistaAtual === vista) {
    aplicarEstadoTela();
    if (vista === 'fila') renderizarFila();
  }
});

for (const botao of document.querySelectorAll('[data-ver-estado]')) {
  botao.addEventListener('click', () => {
    irParaVista('fila', { focar: false });
    estadosTela.fila = botao.dataset.verEstado;
    aplicarEstadoTela();
    painelEditorial.scrollIntoView({ block: 'start' });
    document.querySelector('#titulo-fila').focus({ preventScroll: true });
  });
}

/* Delegação de cliques: vistas, diálogos, detalhe e ações das pautas. */
document.addEventListener('click', (evento) => {
  const alvo = evento.target.closest('[data-ir-vista], [data-abrir-dialogo], [data-abrir-detalhe], [data-confirmar], [data-acao-pauta], [data-abrir-usuario], [data-publicar-pauta], [data-abrir-revisao], [data-abrir-midia], [data-abrir-nova-pauta]');
  if (!alvo) return;
  evento.preventDefault();
  if (alvo.matches('[data-abrir-nova-pauta]')) {
    abrirNovaPauta(alvo);
    return;
  }
  if (alvo.matches('[data-abrir-revisao]')) {
    abrirRevisao(alvo.dataset.abrirRevisao);
    return;
  }
  if (alvo.matches('[data-abrir-midia]')) {
    abrirMidia(alvo.dataset.abrirMidia);
    return;
  }
  if (alvo.matches('[data-ir-vista]')) {
    const destino = alvo.dataset.irVista;
    const requisito = REQUISITO_VISTA[destino];
    if (requisito && !pode(requisito)) {
      mostrarToast({ tipo: 'atencao', titulo: `Indisponível para ${ROTULOS_PAPEL[papel]}`, texto: 'Troque o papel nos controles da prévia para ver esta tela.', tempo: 8000, grupo: 'papel' });
      return;
    }
    const fora = !painelEditorial.contains(alvo);
    irParaVista(destino, { focar: !fora });
    if (fora) {
      painelEditorial.scrollIntoView({ block: 'start' });
      painelEditorial.querySelector(`#vista-${vistaAtual} h3`).focus({ preventScroll: true });
    }
  } else if (alvo.matches('[data-abrir-dialogo]')) abrirDialogo(document.getElementById(alvo.dataset.abrirDialogo), alvo);
  else if (alvo.matches('[data-confirmar]')) abrirConfirmacao(confirmacoes[alvo.dataset.confirmar], alvo);
  else if (alvo.matches('[data-acao-pauta]')) executarAcaoPauta(alvo.dataset.acaoPauta, alvo);
  else if (alvo.matches('[data-abrir-usuario]')) abrirUsuario(alvo.dataset.abrirUsuario, alvo);
  else if (alvo.matches('[data-publicar-pauta]')) abrirPublicar(alvo.dataset.publicarPauta);
  else abrirDetalhe(alvo.dataset.abrirDetalhe, alvo);
});

/* ===== Dados de demonstração ===== */
// Três projetos de demonstração, como no piloto: um site de carros e duas ONGs com nomes parecidos (teste de
// reticências, filtros e leitura). O terceiro ainda não tem o WordPress pareado.
const BEM_COMUM = 'Bem Comum · Instituto de Apoio a Projetos Sociais e Comunitários';
const RECOMECO = 'Bem Comum Recomeço · Casa de Acolhimento e Projetos Sociais';
const SITES = [
  // Ritmo acima de 1 publicação por dia (com as duplas): o Oficina em Dia supera a meta e demonstra o anel acima de 100%.
  { nome: 'Oficina em Dia', curto: 'Oficina em Dia', host: 'oficinaemdia.exemplo', seo: 'Yoast SEO', conectado: true, categoria: 'Manutenção', ritmo: 0.97 },
  { nome: BEM_COMUM, curto: 'Bem Comum', host: 'bemcomum.exemplo', seo: 'Metadados do Apollo (sem plugin de SEO)', conectado: true, categoria: 'Voluntariado', ritmo: 0.6 },
  { nome: RECOMECO, curto: 'Bem Comum Recomeço', host: 'bemcomumrecomeco.exemplo', seo: 'Yoast SEO', conectado: false, categoria: 'Acolhimento', ritmo: 0.3 },
];
const siteDe = (nome) => SITES.find((site) => site.nome === nome);

// Opções de site geradas dos dados, para filtros e formulários não divergirem.
for (const lista of document.querySelectorAll('[data-opcoes-sites]')) {
  const opcoes = SITES.map((site) => el('li', { role: 'option', 'data-valor': site.nome }, site.nome));
  lista.replaceChildren(...(lista.hasAttribute('data-com-todos') ? [el('li', { role: 'option', 'data-valor': '' }, 'Todos')] : []), ...opcoes);
}
const opcoesSiteInicio = document.querySelector('#filtro-site-inicio [data-opcoes-sites]');
opcoesSiteInicio.prepend(el('li', { role: 'option', 'data-valor': '' }, 'Todos'));
for (const lista of document.querySelectorAll('[data-opcoes-sites]')) lista.closest('[data-selecao]')?.selecao?.sincronizar();

const FONTE_EXEMPLO = 'https://manualdomotorista.exemplo/revisoes-programadas';
const FONTE_FORA_DO_AR = 'https://fora-do-ar.exemplo/revisoes';
const TRECHO_FONTE = 'Plano de manutenção (carros de passeio): troca de óleo e filtro a cada 10.000 km ou 12 meses; filtros de ar e de cabine a cada 20.000 km; fluido de freio a cada 24 meses ou 30.000 km; velas e correia auxiliar inspecionadas aos 40.000 km. Consulte o manual do proprietário do seu modelo.';
const META_LONGA = 'Saiba o que é verificado nas revisões de 10 mil, 20 mil e 40 mil km, o que você pode conferir sozinho entre uma e outra e por que vale seguir o plano do manual do carro.';
const META_CURTA = 'O que é verificado nas revisões de 10, 20 e 40 mil km e o que você pode conferir sozinho entre uma e outra, seguindo o manual do carro.';
const ARTIGO_INICIAL = document.querySelector('[data-artigo-inicial]').innerHTML;
const ARTIGO_REGENERADO = `
  <p>O manual do proprietário traz um plano de revisões por quilometragem e por tempo, o que vier primeiro. Seguir esse plano é a forma mais simples de manter a garantia e evitar gastos inesperados.</p>
  <h6>10 mil km: óleo e conferências básicas</h6>
  <p>Na primeira revisão, o óleo e o filtro de óleo <mark id="trecho-oleo">costumam ser trocados a cada 10 mil km ou 12 meses</mark>. A oficina também confere fluidos, pneus, luzes e palhetas.</p>
  <h6>20 mil km: filtros e freios</h6>
  <p>Entram os filtros de ar do motor e de cabine e uma inspeção mais atenta dos freios. O fluido absorve umidade, e muitos fabricantes recomendam <mark id="trecho-fluido">trocar o fluido de freio a cada 2 anos</mark>.</p>
  <h6>40 mil km: desgaste maior</h6>
  <p>Velas, correia auxiliar e, em alguns motores, a correia dentada são inspecionadas ou trocadas. Amortecedores e alinhamento também entram na conta.</p>
  <h6>Entre uma revisão e outra</h6>
  <ul><li>Confira o óleo e o líquido de arrefecimento uma vez por mês, com o motor frio.</li><li>Calibre os pneus frios pela pressão indicada na porta do motorista.</li><li>Anote a data e a quilometragem de cada revisão.</li></ul>`;
const ARTIGO_DOACAO = `
  <p>Doar sangue leva menos de uma hora e ajuda pacientes em cirurgias, tratamentos e emergências. Antes de ir ao hemocentro, vale conferir os requisitos básicos.</p>
  <h6>Quem pode doar</h6>
  <ul><li>Pessoas de 16 a 69 anos; menores de 18 precisam de autorização do responsável.</li><li>Peso a partir de 50 kg.</li><li>Estar bem de saúde no dia da doação.</li></ul>
  <h6>Como se preparar</h6>
  <p>Durma bem na noite anterior, faça uma refeição leve e beba bastante água. Evite alimentos gordurosos nas horas anteriores e leve um documento oficial com foto.</p>
  <h6>Depois da doação</h6>
  <p>Faça um lanche no próprio hemocentro, evite esforço físico no resto do dia e mantenha o curativo por algumas horas.</p>`;
const ARTIGO_DOACAO_REGENERADO = `
  <p>Uma doação de sangue dura menos de uma hora, do cadastro ao lanche. Quem está bem de saúde e cumpre alguns requisitos simples pode ajudar pacientes de cirurgias e emergências.</p>
  <h6>Requisitos básicos</h6>
  <ul><li>Ter de 16 a 69 anos; menores de 18 com autorização do responsável.</li><li>Pesar 50 kg ou mais.</li><li>Estar bem de saúde no dia.</li></ul>
  <h6>No dia da doação</h6>
  <p>Descanse na noite anterior, coma algo leve e beba água. Leve um documento oficial com foto e reserve tempo para o lanche depois da coleta.</p>`;

const IMAGENS = {
  hodometro: 'Painel de carro com o hodômetro marcando 20 mil quilômetros',
  'hodometro-luz': 'Painel de carro com o hodômetro em 40 mil quilômetros e a luz de manutenção acesa',
  doacao: 'Bolsa de sangue pendurada ao lado de uma poltrona de doação',
};

const pautas = [
  { id: 'revisao-preventiva', titulo: 'Revisão preventiva: o que muda aos 10 mil, 20 mil e 40 mil km', site: 'Oficina em Dia', estado: 'revisao', atualizadaEm: haMinutos(40),
    origem: { tipo: 'assunto', tema: 'Revisão preventiva por quilometragem em carros populares', orientacoes: 'Explicar, em linguagem simples, o que é verificado nas revisões de 10 mil, 20 mil e 40 mil km, o que o dono pode conferir sozinho entre uma revisão e outra e por que respeitar o plano do manual. Não citar preços nem oficinas. Público: quem comprou o primeiro carro.' } },
  { id: 'doacao-sangue', titulo: 'Doação de sangue: quem pode doar e como se preparar', site: BEM_COMUM, estado: 'revisao', atualizadaEm: haMinutos(3),
    origem: { tipo: 'urls', urls: ['https://hemocentro.exemplo/quem-pode-doar'] } },
  { id: 'checklist-viagem', titulo: 'Checklist de viagem de carro: 18 itens para conferir antes de pegar a estrada', site: 'Oficina em Dia', estado: 'geracao', atualizadaEm: haMinutos(2),
    origem: { tipo: 'texto', titulo: 'Checklist de viagem de carro', caracteres: 1840, referencia: 'Material da campanha de férias, 2026' } },
  { id: 'calibrar-pneus', titulo: 'Como calibrar pneus', site: 'Oficina em Dia', estado: 'aprovada', atualizadaEm: haMinutos(12),
    origem: { tipo: 'urls', urls: ['https://oficinaemdia.exemplo/arquivo/calibragem'] },
    aprovada: { numero: 2, dados: {
      titulo: 'Como calibrar pneus', resumo: 'Pressão certa, pneus frios e conferência a cada 15 dias: o básico para rodar com segurança.',
      artigo: '<p>A pressão indicada pelo fabricante fica na porta do motorista ou no manual.</p><p>Calibre com os pneus frios, a cada 15 dias e antes de viagens, incluindo o estepe.</p>',
      tituloSeo: 'Como calibrar pneus: pressão certa e quando conferir', palavra: 'calibrar pneus',
      meta: 'Veja onde encontrar a pressão indicada, por que calibrar com os pneus frios e com que frequência conferir, inclusive o estepe.',
      slug: 'como-calibrar-pneus', alt: 'Calibrador encaixado na válvula de uma roda', imagem: null, categorias: ['Manutenção'], tags: ['pneus'] } } },
  { id: 'guia-voluntariado', titulo: 'Guia de voluntariado em hospitais públicos', site: BEM_COMUM, estado: 'falhou', atualizadaEm: haMinutos(120), erro: 'o serviço de geração não respondeu a tempo',
    origem: { tipo: 'assunto', tema: 'Como ser voluntário em hospitais públicos', orientacoes: '' } },
  { id: 'pneus-chuva', titulo: 'Pneus para chuva: sulco mínimo e quando trocar', site: 'Oficina em Dia', estado: 'publicada', atualizadaEm: haMinutos(60 * 26), endereco: 'https://oficinaemdia.exemplo/pneus-para-chuva',
    origem: { tipo: 'urls', urls: ['https://oficinaemdia.exemplo/arquivo/pneus-chuva'] } },
  { id: 'ofertas-pneus', titulo: 'Ofertas de pneus da semana', site: 'Oficina em Dia', estado: 'rejeitada', atualizadaEm: haMinutos(60 * 28), motivo: 'Fonte sem preços verificáveis',
    origem: { tipo: 'urls', urls: ['https://ofertas.exemplo/pneus-semana'] } },
];

// Mais pautas para a fila ter algumas dezenas de itens, com ordenação e paginação reais.
// [id, título, site, estado, minutos desde a última atualização, origem, autor, resumo (só nas que têm revisão)]
const PAUTAS_EXTRAS = [
  ['luz-injecao', 'Luz da injeção acesa: o que pode ser e o que fazer', 'Oficina em Dia', 'revisao', 25, 'urls', 'Alex Moura', 'A luz da injeção acende por causas simples, como a tampa do tanque mal fechada, e por falhas que pedem oficina. O texto ensina a diferenciar as duas.'],
  ['oleo-sintetico', 'Óleo sintético ou semissintético: como escolher para o seu carro', 'Oficina em Dia', 'revisao', 95, 'assunto', 'Beatriz Antunes', 'A especificação do manual vale mais que o tipo do óleo. O texto explica como ler a embalagem e quando o sintético é exigido.'],
  ['freio-barulho', 'Freio fazendo barulho: causas comuns e quando ir à oficina', 'Oficina em Dia', 'revisao', 180, 'urls', 'Alex Moura', 'Chiado, rangido e batida no pedal têm causas diferentes. O texto mostra quais pedem atenção imediata.', 'Entenda por que o freio faz barulho, quais ruídos são normais em pastilhas novas, quando o chiado indica desgaste e quando o rangido pede revisão urgente na oficina.'],
  ['economia-combustivel', 'Como economizar combustível na cidade', 'Oficina em Dia', 'publicada', 60 * 30, 'urls', 'Alex Moura'],
  ['bateria-cabos', 'Bateria descarregada: como dar partida com cabos', 'Oficina em Dia', 'publicada', 60 * 52, 'texto', 'Beatriz Antunes'],
  ['alinhamento', 'Alinhamento e balanceamento: qual a diferença', 'Oficina em Dia', 'aprovada', 70, 'urls', 'Alex Moura'],
  ['correia-dentada', 'Quando trocar a correia dentada', 'Oficina em Dia', 'validacao', 4, 'urls', 'Beatriz Antunes'],
  ['ar-condicionado', 'Ar-condicionado sem gelar: causas comuns', 'Oficina em Dia', 'geracao', 1, 'assunto', 'Alex Moura'],
  ['vender-carro', 'Documentos para vender o carro usado', 'Oficina em Dia', 'publicada', 60 * 75, 'urls', 'Alex Moura'],
  ['velas-ignicao', 'Velas de ignição: sinais de desgaste', 'Oficina em Dia', 'revisao', 300, 'texto', 'Beatriz Antunes', 'Falhas na partida, consumo maior e motor engasgando podem vir das velas. O texto lista os sinais e o intervalo comum de troca.'],
  // Artigo importado do blog (issue #65): chega com a imagem do site e sem prompt da imagem.
  ['luzes-painel', 'Como ler as luzes do painel', 'Oficina em Dia', 'revisao', 130, 'importacao', 'Alex Moura', 'As luzes do painel seguem um código de cores: vermelho pede parada, amarelo pede atenção e verde ou azul só informa. O texto explica as mais comuns.'],
  ['cambio-automatico', 'Câmbio automático: cuidados no dia a dia', 'Oficina em Dia', 'falhou', 240, 'assunto', 'Alex Moura', null, null, 'o serviço de imagem não respondeu'],
  ['carro-eletrico', 'Carro elétrico: custos de manutenção', 'Oficina em Dia', 'rejeitada', 60 * 40, 'urls', 'Beatriz Antunes', null, null, null, 'Tema fora do perfil editorial do site'],
  ['limpeza-motor', 'Limpeza do motor: quando vale a pena', 'Oficina em Dia', 'publicada', 60 * 98, 'urls', 'Alex Moura'],
  ['doar-alimentos', 'Como doar alimentos com segurança', BEM_COMUM, 'revisao', 15, 'urls', 'Daniela Rocha', 'Alimentos não perecíveis, dentro da validade e bem embalados. O texto explica o que cada ponto de coleta costuma aceitar.'],
  ['voluntariado-idosos', 'Voluntariado com idosos: por onde começar', BEM_COMUM, 'revisao', 140, 'assunto', 'Alex Moura', 'Instituições de longa permanência recebem voluntários com cadastro prévio. O texto mostra os passos e os cuidados mais pedidos.'],
  ['campanha-agasalho', 'Campanha do agasalho: pontos de coleta e cuidados', BEM_COMUM, 'publicada', 60 * 20, 'urls', 'Daniela Rocha'],
  ['nota-fiscal', 'Nota fiscal solidária: como doar créditos', BEM_COMUM, 'aprovada', 210, 'texto', 'Daniela Rocha'],
  ['bazar', 'Como organizar um bazar beneficente', BEM_COMUM, 'validacao', 6, 'assunto', 'Alex Moura'],
  ['prestacao-contas', 'Prestação de contas: o que uma ONG deve publicar', BEM_COMUM, 'publicada', 60 * 60, 'urls', 'Daniela Rocha'],
  ['medula-ossea', 'Doação de medula óssea: como se cadastrar', BEM_COMUM, 'revisao', 420, 'urls', 'Daniela Rocha', 'O cadastro de doadores é feito com uma pequena amostra de sangue. O texto explica quem pode se cadastrar e como atualizar os dados.'],
  ['imposto-renda', 'Imposto de renda: como destinar parte a projetos sociais', BEM_COMUM, 'revisao', 600, 'assunto', 'Alex Moura', 'Parte do imposto devido pode ir para fundos de direitos da criança e do idoso. O texto mostra o caminho na declaração.'],
  ['leitura-criancas', 'Leitura para crianças: oficinas na comunidade', BEM_COMUM, 'geracao', 3, 'texto', 'Daniela Rocha'],
  ['acolhimento-rua', 'Acolhimento de pessoas em situação de rua: como ajudar', RECOMECO, 'revisao', 55, 'assunto', 'Alex Moura', 'A ajuda mais útil passa pelos serviços de acolhimento da cidade. O texto explica como encaminhar e o que doar.'],
  ['doacao-roupas', 'Doação de roupas: o que a casa de acolhimento aceita', RECOMECO, 'revisao', 260, 'urls', 'Daniela Rocha', 'Roupas limpas, em bom estado e separadas por tamanho. O texto lista o que a casa aceita e o que encaminha a outros parceiros.'],
  ['recolocacao', 'Cursos de recolocação profissional para acolhidos', RECOMECO, 'aprovada', 330, 'urls', 'Daniela Rocha'],
  ['acolhimento-temporario', 'Como funciona o acolhimento temporário', RECOMECO, 'validacao', 8, 'urls', 'Alex Moura'],
  ['rotina-casa', 'Rotina da casa: horários de visita e voluntariado', RECOMECO, 'revisao', 900, 'texto', 'Daniela Rocha', 'Visitas e turnos de voluntariado seguem horários fixos. O texto reúne os horários e como agendar.'],
  ['kit-higiene', 'Kit de higiene: como montar e onde entregar', RECOMECO, 'falhou', 75, 'urls', 'Daniela Rocha', null, null, 'o serviço de geração de texto excedeu o limite de tempo'],
];

const ORIGENS_EXTRAS = {
  urls: (id, site) => ({ tipo: 'urls', urls: [`https://${siteDe(site).host.replace('.exemplo', '')}-arquivo.exemplo/${id}`] }),
  texto: (id, site, titulo) => ({ tipo: 'texto', titulo, caracteres: 1200 + (id.length * 37) % 900, referencia: 'Material enviado pela equipe do site' }),
  assunto: (id, site, titulo) => ({ tipo: 'assunto', tema: titulo, orientacoes: 'Linguagem simples, sem preços nem nomes de empresas.' }),
  importacao: (id, site, titulo) => ({ tipo: 'importacao', artigo: titulo, url: `https://${siteDe(site).host}/${slugDe(titulo)}` }),
};

function slugDe(texto) {
  return normalizarBusca(texto).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

// Retrato de conteúdo gerado para as pautas extras: o resumo é o do item; imagem e alt não foram guardados nesta prévia.
function dadosGerados(pauta, resumo, meta) {
  const site = siteDe(pauta.site);
  const tituloSeo = pauta.titulo.length > 60 ? pauta.titulo.slice(0, 60).replace(/[\s:,]+\S*$/, '') : pauta.titulo;
  return {
    titulo: pauta.titulo,
    resumo: resumo ?? `Versão aprovada de “${pauta.titulo}”.`,
    artigo: `<p>${resumo ?? pauta.titulo}</p><h6>O que considerar</h6><p>O artigo detalha os passos e indica onde conferir as informações. Texto de demonstração.</p>`,
    fonte: null,
    tituloSeo,
    palavra: normalizarBusca(pauta.titulo.split(/[:,]/)[0]).split(' ').slice(0, 3).join(' '),
    meta: meta ?? `${(resumo ?? pauta.titulo).slice(0, 150).replace(/\s\S*$/, '')}.`,
    slug: slugDe(pauta.titulo),
    alt: undefined,
    imagem: undefined,
    promptVisual: `Realistic editorial photograph illustrating the article "${pauta.titulo}", natural light, no text, no logos, no identifiable faces`,
    categorias: [site.categoria],
    tags: [],
  };
}

for (const [id, titulo, site, estado, minutos, tipoOrigem, autor, resumo, meta, erro, motivo] of PAUTAS_EXTRAS) {
  const pauta = { id, titulo, site, estado, atualizadaEm: haMinutos(minutos), autor, origem: ORIGENS_EXTRAS[tipoOrigem](id, site, titulo) };
  if (erro) pauta.erro = erro;
  if (motivo) pauta.motivo = motivo;
  if (estado === 'publicada') pauta.endereco = `https://${siteDe(site).host}/${slugDe(titulo)}`;
  if (estado === 'aprovada') pauta.aprovada = { numero: 1, dados: dadosGerados(pauta) };
  pauta.resumoExtra = resumo;
  pauta.metaExtra = meta;
  pautas.push(pauta);
}
for (const pauta of pautas) pauta.autor ??= pauta.id === 'doacao-sangue' ? 'Daniela Rocha' : 'Alex Moura';
const pautaPorId = (id) => pautas.find((pauta) => pauta.id === id);

/* ===== Revisões: cada versão guarda o retrato completo do conteúdo ===== */
function criarRevisao({ pautaId, criadaPor, criadaEm, versoes, geracoes, historico, imagens, titulos }) {
  return {
    pautaId,
    criadaPor,
    criadaEm,
    estado: 'revisao',
    versoes,
    versaoVista: null,
    versaoAprovada: null,
    rascunho: null,
    alterado: false,
    rascunhoRecuperado: null,
    modo: 'preview',
    erro: '',
    motivoRejeicao: '',
    geracoes,
    publicacoes: [],
    historico,
    imagens,
    titulos,
    operacao: 0,
  };
}

const DADOS_REVISAO_V1 = {
  titulo: 'Revisão do carro por quilometragem: guia das revisões de 10, 20 e 40 mil km',
  resumo: 'Cada revisão programada confere itens diferentes. Saber o que entra em cada uma ajuda a não pular etapas e a conversar com a oficina sem surpresa.',
  artigo: ARTIGO_INICIAL,
  fonte: null,
  tituloSeo: 'Revisão preventiva: o que muda aos 10, 20 e 40 mil km',
  palavra: 'revisão preventiva',
  meta: META_LONGA,
  slug: 'revisao-preventiva-10-20-40-mil-km',
  // A imagem e o texto alternativo da v1 não foram guardados: a tela informa a indisponibilidade.
  alt: undefined,
  imagem: undefined,
  // Artigo gerado pela IA: o prompt da imagem vem junto com o texto (06 §16).
  promptVisual: 'Realistic editorial photograph of a compact car instrument cluster with the odometer in focus, workshop softly blurred in the background, natural light, no letters, no logos, no identifiable faces',
  categorias: ['Manutenção', 'Primeiro carro'],
  tags: ['revisão-preventiva', 'óleo'],
};

const revisoes = {
  'revisao-preventiva': criarRevisao({
    pautaId: 'revisao-preventiva',
    criadaPor: 'Alex Moura',
    criadaEm: haMinutos(60),
    versoes: [
      { numero: 1, origem: 'geração', quem: 'Apollo', em: haMinutos(58), conferida: false, dados: DADOS_REVISAO_V1 },
      { numero: 2, origem: 'título regenerado', quem: 'Alex Moura', em: haMinutos(45), conferida: false,
        dados: { ...DADOS_REVISAO_V1, titulo: 'Revisão preventiva: o que muda aos 10 mil, 20 mil e 40 mil km', alt: IMAGENS.hodometro, imagem: 'hodometro' } },
    ],
    geracoes: [
      { parte: 'Texto completo', modelo: 'modelo de texto', custo: 0.031 },
      { parte: 'Imagem', modelo: 'modelo de imagem', custo: 0.007 },
      { parte: 'Título', modelo: 'modelo de texto', custo: 0.002 },
    ],
    historico: [
      { texto: 'Validação da v2: 1 item bloqueia a aprovação', quem: 'Apollo', em: haMinutos(40) },
      { texto: 'Título regenerado (v2)', quem: 'Alex Moura', em: haMinutos(45) },
      { texto: 'Texto gerado (v1); imagem da v1 não guardada', quem: 'Apollo', em: haMinutos(58) },
      { texto: 'Pauta criada por assunto', quem: 'Alex Moura', em: haMinutos(60) },
    ],
    imagens: ['hodometro', 'hodometro-luz'],
    titulos: ['Revisão preventiva aos 10, 20 e 40 mil km: o que muda em cada uma', 'O que muda nas revisões de 10, 20 e 40 mil km do seu carro'],
  }),
  'doacao-sangue': criarRevisao({
    pautaId: 'doacao-sangue',
    criadaPor: 'Daniela Rocha',
    criadaEm: haMinutos(9),
    versoes: [
      { numero: 1, origem: 'geração', quem: 'Apollo', em: haMinutos(4), conferida: false, dados: {
        titulo: 'Doação de sangue: quem pode doar e como se preparar',
        resumo: 'Requisitos básicos, cuidados antes de ir ao hemocentro e o que fazer depois da coleta.',
        artigo: ARTIGO_DOACAO,
        fonte: null,
        tituloSeo: 'Doação de sangue: quem pode doar e como se preparar',
        palavra: 'doação de sangue',
        meta: 'Veja quem pode doar sangue, quais são a idade e o peso mínimos, como se preparar no dia anterior e no dia da doação e quais cuidados tomar depois da coleta no hemocentro.',
        slug: 'doacao-de-sangue-quem-pode-doar',
        alt: IMAGENS.doacao,
        imagem: 'doacao',
        promptVisual: 'Realistic editorial photograph of a blood bag hanging beside a donation chair in a bright clinic, natural light, no text, no logos, no identifiable faces',
        categorias: ['Saúde', 'Voluntariado'],
        tags: ['doação-de-sangue'],
      } },
    ],
    geracoes: [
      { parte: 'Texto completo', modelo: 'modelo de texto', custo: 0.028 },
      { parte: 'Imagem', modelo: 'modelo de imagem', custo: 0.007 },
    ],
    historico: [
      { texto: 'Validação da v1: 1 aviso', quem: 'Apollo', em: haMinutos(3) },
      { texto: 'Texto e imagem gerados (v1)', quem: 'Apollo', em: haMinutos(4) },
      { texto: 'Pauta criada por URL', quem: 'Daniela Rocha', em: haMinutos(9) },
    ],
    imagens: ['doacao'],
    titulos: ['Quem pode doar sangue e como se preparar para a doação'],
  }),
};
const TEXTO_CAPTURADO = {
  'doacao-sangue': 'Página “Quem pode doar” do hemocentro: pessoas de 16 a 69 anos (menores de 18 com autorização), peso mínimo de 50 kg e boa saúde no dia. Recomenda refeição leve, hidratação e documento oficial com foto. Depois da coleta, lanche e repouso de esforço físico no resto do dia.',
  // Artigo importado do blog: o texto da fonte é o do próprio artigo publicado no site.
  'luzes-painel': 'As luzes do painel seguem um código de cores. Vermelho pede parada assim que for seguro, como a do óleo e a da temperatura. Amarelo pede atenção e uma visita à oficina, como a da injeção. Verde e azul só informam que um recurso está ligado, como o farol alto.',
};

// Revisões das pautas extras em revisão: uma versão gerada, para "Aprovar e próximo" percorrer o recorte inteiro.
for (const pauta of pautas.filter((item) => item.estado === 'revisao' && !revisoes[item.id])) {
  const criadaEm = new Date(pauta.atualizadaEm.getTime() - 20 * 60000);
  if (pauta.origem.tipo === 'importacao') {
    // Importado do blog: sem geração de texto, com a imagem do site e sem prompt da imagem. Em "Regenerar: imagem",
    // o campo vem vazio e o Apollo cria o prompt a partir do texto ao gerar (06 §16).
    revisoes[pauta.id] = criarRevisao({
      pautaId: pauta.id,
      criadaPor: pauta.autor,
      criadaEm,
      versoes: [{ numero: 1, origem: 'importação', quem: 'Apollo', em: pauta.atualizadaEm, conferida: false,
        dados: { ...dadosGerados(pauta, pauta.resumoExtra, pauta.metaExtra), promptVisual: '', imagem: 'hodometro-luz', alt: IMAGENS['hodometro-luz'] } }],
      geracoes: [],
      historico: [
        { texto: 'Validação da v1 concluída', quem: 'Apollo', em: pauta.atualizadaEm },
        { texto: 'Artigo importado do blog (v1), com a imagem destacada do site', quem: 'Apollo', em: new Date(pauta.atualizadaEm.getTime() - 60000) },
        { texto: 'Importação solicitada', quem: pauta.autor, em: criadaEm },
      ],
      imagens: ['hodometro-luz', 'hodometro'],
      titulos: [pauta.titulo],
    });
    continue;
  }
  const dados = dadosGerados(pauta, pauta.resumoExtra, pauta.metaExtra);
  // Pauta por assunto: a correção automática do worker (issue #58) ajustou a meta descrição curta da geração e criou
  // a v2, com a origem "correção automática" e a linha "Correção automática" no custo de IA, como no painel.
  const corrigida = pauta.origem.tipo === 'assunto';
  const geradaEm = new Date(pauta.atualizadaEm.getTime() - 60000);
  revisoes[pauta.id] = criarRevisao({
    pautaId: pauta.id,
    criadaPor: pauta.autor,
    criadaEm,
    versoes: corrigida
      ? [
          { numero: 1, origem: 'geração', quem: 'Apollo', em: geradaEm, conferida: false, dados: { ...dados, meta: `${pauta.titulo}.` } },
          { numero: 2, origem: 'correção automática', quem: 'Apollo', em: pauta.atualizadaEm, conferida: false, dados },
        ]
      : [{ numero: 1, origem: 'geração', quem: 'Apollo', em: pauta.atualizadaEm, conferida: false, dados }],
    geracoes: [
      { parte: 'Texto completo', modelo: 'modelo de texto', custo: 0.024 + (pauta.titulo.length % 9) / 1000 },
      ...(corrigida ? [{ parte: 'Correção automática', modelo: 'modelo de texto', custo: 0.004 }] : []),
      { parte: 'Imagem', modelo: 'modelo de imagem', custo: 0.007 },
    ],
    historico: [
      { texto: `Validação da v${corrigida ? 2 : 1} concluída`, quem: 'Apollo', em: pauta.atualizadaEm },
      ...(corrigida ? [{ texto: 'Correção automática (v2): meta descrição ajustada ao tamanho', quem: 'Apollo', em: pauta.atualizadaEm }] : []),
      { texto: 'Texto gerado (v1); imagem não guardada nesta prévia', quem: 'Apollo', em: geradaEm },
      { texto: `Pauta criada ${pauta.origem.tipo === 'assunto' ? 'por assunto' : pauta.origem.tipo === 'texto' ? 'com texto colado' : 'por URL'}`, quem: pauta.autor, em: criadaEm },
    ],
    imagens: [],
    titulos: [pauta.titulo],
  });
}

let rev = revisoes['revisao-preventiva'];
const versaoDe = (rv, numero) => rv.versoes.find((versao) => versao.numero === numero);
const versaoAtual = (rv = rev) => rv.versoes.at(-1);
const numeroAtual = (rv = rev) => versaoAtual(rv).numero;
const exigeFonte = (rv = rev) => pautaPorId(rv.pautaId).origem.tipo === 'assunto';
const ESTADO_REVISAO_PARA_PAUTA = { revisao: 'revisao', gerando: 'geracao', falhou: 'falhou', aprovado: 'aprovada', publicado: 'publicada', rejeitado: 'rejeitada' };

function hostDe(url) {
  return URL.canParse(url) ? new URL(url).hostname : url;
}

// Leitura da fonte: só a fonte de exemplo tem conferência simulada. Um endereço fora do ar simula a falha de leitura.
// Qualquer outro endereço válido fica "informado, não lido" e não libera a aprovação.
function classificarFonte(url) {
  const normalizar = (valor) => {
    const endereco = new URL(valor);
    return `${endereco.hostname.toLowerCase()}${endereco.pathname.replace(/\/$/, '')}`;
  };
  if (normalizar(url) === normalizar(FONTE_EXEMPLO)) return { url, situacao: 'simulada', trecho: TRECHO_FONTE };
  if (new URL(url).hostname.toLowerCase() === hostDe(FONTE_FORA_DO_AR)) return { url, situacao: 'indisponivel' };
  return { url, situacao: 'informada' };
}

function dadosExibidos(rv = rev) {
  if (rv.versaoVista != null) return versaoDe(rv, rv.versaoVista).dados;
  if (rv.modo === 'editar' && rv.rascunho) return rv.rascunho;
  return versaoAtual(rv).dados;
}

// Níveis: BLOQUEIO e AVISO pedem ação humana (laranja), ERRO é falha do sistema (vermelho), OK concluída, AGUARDANDO processamento.
function achados(dados, rv = rev) {
  if (rv.estado === 'gerando') return [{ nivel: 'AGUARDANDO', texto: 'A validação começa ao fim da geração.' }];
  const lista = [];
  if (exigeFonte(rv)) {
    const fonte = dados.fonte;
    if (!fonte) {
      lista.push({ nivel: 'BLOQUEIO', texto: 'Afirmações sem fonte: o texto cita prazos e quilometragens, e a pauta não tem fonte para conferência.', acao: { rotulo: 'Informar a fonte', campo: 'fonte' } });
    } else if (fonte.situacao === 'pendente') {
      lista.push({ nivel: 'AGUARDANDO', texto: 'Fonte alterada: a página será lida quando você salvar e validar.' });
    } else if (fonte.situacao === 'indisponivel') {
      lista.push({ nivel: 'ERRO', texto: `A fonte não respondeu na leitura (${hostDe(fonte.url)}, simulação de página fora do ar). Sem o texto da página, as afirmações não podem ser conferidas.`, acao: { rotulo: 'Informar outra fonte', campo: 'fonte' } });
    } else if (fonte.situacao === 'informada') {
      lista.push({ nivel: 'BLOQUEIO', texto: `Fonte informada (${hostDe(fonte.url)}), mas não lida nesta prévia: só a fonte de exemplo tem leitura simulada. Nada foi conferido.`, acao: { rotulo: 'Usar a fonte de exemplo', campo: 'fonte', exemplo: 'simulada' } });
    } else if (rv.pautaId === 'revisao-preventiva') {
      lista.push({ nivel: 'AVISO', conferencia: true, texto: 'Confira: “trocar o fluido de freio a cada 2 anos” aparece na fonte como “24 meses ou 30.000 km”.', acao: { rotulo: 'Ver no texto', trecho: 'trecho-fluido' } });
    } else {
      lista.push({ nivel: 'AVISO', conferencia: true, texto: 'Confira as afirmações do texto com o trecho lido da fonte de exemplo; nesta pauta, nenhum trecho foi marcado.' });
    }
  }
  if (dados.meta.length > 160) lista.push({ nivel: 'AVISO', texto: `Meta descrição com ${dados.meta.length} caracteres; o limite é 160.`, acao: { rotulo: 'Ajustar a meta descrição', campo: 'meta' } });
  lista.push(dados.tituloSeo.length <= 60
    ? { nivel: 'OK', texto: `Título SEO com ${dados.tituloSeo.length} caracteres.` }
    : { nivel: 'AVISO', texto: `Título SEO com ${dados.tituloSeo.length} caracteres; o limite é 60.`, acao: { rotulo: 'Ajustar o título SEO', campo: 'titulo-seo' } });
  lista.push({ nivel: 'OK', texto: 'Palavra-chave no título e no primeiro parágrafo.' });
  lista.push(dados.alt === undefined
    ? { nivel: 'AVISO', texto: 'Imagem e texto alternativo desta versão indisponíveis nesta prévia.' }
    : { nivel: 'OK', texto: 'Imagem com texto alternativo.' });
  lista.push({ nivel: 'OK', texto: 'Nenhum termo vetado pelo perfil editorial.' });
  return lista;
}

const bloqueiam = (itens) => itens.some((item) => item.nivel === 'BLOQUEIO' || item.nivel === 'ERRO' || item.nivel === 'AGUARDANDO');
const exigeConferencia = (itens) => itens.some((item) => item.conferencia);
const editavel = (rv = rev) => rv.estado === 'revisao' && rv.versaoVista == null && pode('editar');

function motivoAprovar(rv = rev) {
  if (rv.estado !== 'revisao') return 'disponível quando o conteúdo estiver em revisão.';
  if (!pode('aprovar')) return 'seu papel não aprova conteúdo.';
  if (rv.alterado) return 'salve ou descarte a edição antes de aprovar.';
  if (rv.versaoVista != null) return `você está vendo a v${rv.versaoVista}; volte para a versão atual (v${numeroAtual(rv)}) para aprovar.`;
  const itens = achados(versaoAtual(rv).dados, rv);
  if (itens.some((item) => item.nivel === 'ERRO')) return 'a fonte não pôde ser lida; informe outra fonte.';
  if (itens.some((item) => item.nivel === 'BLOQUEIO')) return exigeFonte(rv) && !versaoAtual(rv).dados.fonte ? 'falta a fonte para conferência.' : 'a fonte informada não foi lida; nada foi conferido.';
  if (exigeConferencia(itens) && !versaoAtual(rv).conferida) return 'confirme a conferência das afirmações sinalizadas no painel Checagem.';
  return '';
}

function dadosAprovados(pauta) {
  const rv = revisoes[pauta.id];
  if (rv?.versaoAprovada != null) return { numero: rv.versaoAprovada, dados: versaoDe(rv, rv.versaoAprovada).dados };
  return pauta.aprovada ?? null;
}

function sincronizarPautaRevisao(rv) {
  const pauta = pautaPorId(rv.pautaId);
  if (pauta.estado !== 'publicando' || rv.estado !== 'aprovado') pauta.estado = ESTADO_REVISAO_PARA_PAUTA[rv.estado];
  pauta.titulo = (rv.versaoAprovada != null ? versaoDe(rv, rv.versaoAprovada) : versaoAtual(rv)).dados.titulo;
  pauta.motivo = rv.motivoRejeicao;
  pauta.erro = rv.erro;
}

/* ===== Fila editorial ===== */
let ultimaAtualizacao = new Date();

// Próxima ação com severidade: acao-humana (laranja), falha (vermelho), espera, proxima e concluida.
function proximaAcao(pauta) {
  const rv = revisoes[pauta.id];
  switch (pauta.estado) {
    case 'revisao': {
      if (!rv) return { tipo: 'proxima', icone: 'i-direita', prefixo: 'Próxima ação:', texto: 'revisar e aprovar.' };
      const dados = versaoAtual(rv).dados;
      const itens = achados(dados, rv);
      if (itens.some((item) => item.nivel === 'ERRO')) {
        return { tipo: 'falha', icone: 'i-x-circulo', prefixo: 'Falhou:', texto: 'a fonte não respondeu na leitura; informe outra.', acao: pode('editar') && { rotulo: 'Informar outra fonte', id: 'fonte' } };
      }
      if (itens.some((item) => item.nivel === 'BLOQUEIO')) {
        return { tipo: 'acao-humana', icone: 'i-proibido', prefixo: 'Bloqueado:', texto: dados.fonte ? 'a fonte informada não foi lida; nada foi conferido.' : 'falta a URL da fonte para conferência.', acao: pode('editar') && { rotulo: 'Informar a fonte', id: 'fonte' } };
      }
      if (exigeConferencia(itens) && !versaoAtual(rv).conferida) {
        return { tipo: 'proxima', icone: 'i-direita', prefixo: 'Próxima ação:', texto: 'conferir as afirmações sinalizadas e aprovar.', acao: { rotulo: 'Abrir revisão', id: 'revisao' } };
      }
      const aviso = itens.find((item) => item.nivel === 'AVISO' && item.acao?.campo === 'meta');
      if (aviso) return { tipo: 'acao-humana', icone: 'i-atencao', prefixo: 'Ação necessária:', texto: `ajustar a meta descrição (${dados.meta.length} de 160 caracteres).`, acao: { rotulo: 'Abrir revisão', id: 'revisao' } };
      return { tipo: 'proxima', icone: 'i-direita', prefixo: 'Próxima ação:', texto: 'revisar e aprovar.', acao: { rotulo: 'Abrir revisão', id: 'revisao' } };
    }
    case 'geracao':
      return { tipo: 'espera', icone: 'i-relogio', prefixo: 'Aguardando:', texto: 'a validação começa sozinha ao fim da geração.' };
    case 'validacao':
      return { tipo: 'espera', icone: 'i-relogio', prefixo: 'Aguardando:', texto: 'a checagem automática termina e a pauta segue para a revisão.' };
    case 'publicando':
      return { tipo: 'espera', icone: 'i-relogio', prefixo: 'Aguardando:', texto: 'o site confirmar a publicação.', acao: { rotulo: 'Ver o envio', id: 'publicar' } };
    case 'aprovada': {
      const aprovada = dadosAprovados(pauta);
      if (pauta.falhaPublicacao) {
        return pode('publicar')
          ? { tipo: 'falha', icone: 'i-x-circulo', prefixo: 'Falhou:', texto: 'a publicação não foi concluída; repetir não duplica.', acao: { rotulo: 'Tentar publicar de novo', id: 'publicar' } }
          : { tipo: 'falha', icone: 'i-x-circulo', prefixo: 'Falhou:', texto: 'a publicação não foi concluída; peça a um editor para repetir.' };
      }
      return pode('publicar')
        ? { tipo: 'proxima', icone: 'i-direita', prefixo: 'Próxima ação:', texto: `publicar a v${aprovada.numero} no ${pauta.site}.`, acao: { rotulo: 'Publicar', id: 'publicar' } }
        : { tipo: 'espera', icone: 'i-relogio', prefixo: 'Aguardando:', texto: 'publicação por um editor ou administrador.' };
    }
    case 'falhou':
      return pode('reprocessar')
        ? { tipo: 'falha', icone: 'i-x-circulo', prefixo: 'Falhou:', texto: `a geração parou; ${pauta.erro}.`, acao: { rotulo: 'Reprocessar', id: 'reprocessar' } }
        : { tipo: 'falha', icone: 'i-x-circulo', prefixo: 'Falhou:', texto: 'a geração parou; peça a um editor para reprocessar.' };
    case 'publicada':
      return { tipo: 'concluida', icone: 'i-check', prefixo: 'Concluída:', texto: `publicada em ${pauta.endereco}.` };
    default:
      return { tipo: 'concluida', icone: 'i-proibido', prefixo: 'Encerrada:', texto: `rejeitada na revisão (“${pauta.motivo}”).` };
  }
}

function linhaProxima(pauta, { comAcao = true } = {}) {
  const proxima = proximaAcao(pauta);
  const linha = el('span', { class: `proxima-acao ${proxima.tipo}` }, criarIcone(proxima.icone), el('b', {}, proxima.prefixo), ` ${proxima.texto}`);
  if (comAcao && proxima.acao) {
    linha.append(' ', el('button', { type: 'button', class: 'link-acao', 'data-acao-pauta': pauta.id, 'aria-label': `${proxima.acao.rotulo}: ${pauta.titulo}` }, proxima.acao.rotulo));
  }
  return linha;
}

const corpoTabelaPautas = document.querySelector('#pautas tbody');
const listaPautas = document.querySelector('#pautas-compactas');
const campoBusca = document.querySelector('#buscar');
const resultadoBusca = document.querySelector('#resultado-busca');
const filtroEstado = document.querySelector('#filtro-estado');
const filtroSite = document.querySelector('#filtro-site');
const botaoFiltros = document.querySelector('[data-alternar-filtros]');
const painelFiltros = document.querySelector('#painel-filtros');
const contagemFiltros = document.querySelector('[data-contagem-filtros]');
const botaoLimparPainel = painelFiltros.querySelector('[data-limpar-filtros]');

const ordenarFila = document.querySelector('#ordenar-fila');
const POR_PAGINA_FILA = 10;
let paginaFila = 1;
// Posição da fila: a pauta aberta por último (revisão ou publicação) e a rolagem, para voltar ao mesmo lugar.
const posicaoFila = { pautaId: null, rolagem: 0 };

const revisavel = (pauta) => pauta.estado === 'revisao' && revisoes[pauta.id]?.estado === 'revisao';
const PRIORIDADE_PROXIMA = { 'acao-humana': 0, falha: 1, proxima: 2, espera: 4, concluida: 5 };
function prioridadeDe(pauta) {
  const proxima = proximaAcao(pauta);
  if (proxima.tipo === 'proxima' && pauta.estado === 'aprovada') return 3;
  return PRIORIDADE_PROXIMA[proxima.tipo] ?? 5;
}

function filtrosFila() {
  return { termo: normalizarBusca(campoBusca.value.trim()), estado: filtroEstado.dataset.valor ?? '', site: filtroSite.dataset.valor ?? '', ordem: ordenarFila.dataset.valor || 'prioridade' };
}

// O recorte é a lista inteira (todas as páginas) com a busca, os filtros e a ordem em uso. "Aprovar e próximo" segue este recorte.
function recorteFila() {
  for (const rv of Object.values(revisoes)) sincronizarPautaRevisao(rv);
  const { termo, estado, site, ordem } = filtrosFila();
  const lista = pautas.filter((pauta) => normalizarBusca(pauta.titulo).includes(termo) && (!estado || pauta.estado === estado) && (!site || pauta.site === site));
  const comparar = {
    prioridade: (a, b) => prioridadeDe(a) - prioridadeDe(b) || a.atualizadaEm - b.atualizadaEm,
    recentes: (a, b) => b.atualizadaEm - a.atualizadaEm,
    antigas: (a, b) => a.atualizadaEm - b.atualizadaEm,
    titulo: (a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'),
  }[ordem];
  return lista.sort(comparar);
}

function descricaoRecorte() {
  const { termo, estado, site } = filtrosFila();
  const partes = [];
  if (termo) partes.push(`busca “${campoBusca.value.trim()}”`);
  if (estado) partes.push(`estado ${ESTADOS[estado].rotulo}`);
  if (site) partes.push(`site ${siteDe(site).curto}`);
  return partes.join(', ');
}

function linkTituloPauta(pauta) {
  if (revisavel(pauta)) return el('a', { class: 'link-pauta', href: '#vista-revisao', 'data-abrir-revisao': pauta.id }, pauta.titulo);
  return el('a', { class: 'link-pauta', href: `#pauta-${pauta.id}`, 'data-abrir-detalhe': pauta.id }, pauta.titulo);
}

function botaoEtapas(pauta) {
  if (!revisavel(pauta)) return null;
  return el('button', { type: 'button', class: 'link-acao ver-etapas', 'data-abrir-detalhe': pauta.id, 'aria-label': `Ver etapas: ${pauta.titulo}` }, criarIcone('i-etapas'), 'Ver etapas');
}

function renderizarFila() {
  // Lista recriada: o foco volta ao mesmo elemento da mesma pauta, se ainda existir.
  const ativo = document.activeElement;
  const pautaFocada = (corpoTabelaPautas.contains(ativo) || listaPautas.contains(ativo)) ? ativo.closest('[data-pauta]')?.dataset.pauta : null;
  const classeFoco = ativo?.matches?.('.ver-etapas') ? '.ver-etapas' : ativo?.matches?.('.link-acao') ? '.proxima-acao .link-acao' : '.link-pauta';
  corpoTabelaPautas.replaceChildren();
  listaPautas.replaceChildren();
  const { termo, estado, site } = filtrosFila();
  const recorte = recorteFila();
  const paginas = Math.max(1, Math.ceil(recorte.length / POR_PAGINA_FILA));
  paginaFila = Math.min(Math.max(1, paginaFila), paginas);
  const inicio = (paginaFila - 1) * POR_PAGINA_FILA;
  const daPagina = recorte.slice(inicio, inicio + POR_PAGINA_FILA);
  for (const pauta of daPagina) {
    // Pauta recém-criada (issue #132): fundo de seleção e a marcação "Nova" ao lado do título.
    const nova = pautasNovas.has(pauta.id);
    const marcaNova = () => (nova ? el('span', { class: 'etiqueta-neutra' }, 'Nova') : null);
    corpoTabelaPautas.append(el('tr', { id: `pauta-${pauta.id}`, 'data-pauta': pauta.id, class: nova ? 'item-novo' : false },
      el('th', { scope: 'row' }, linkTituloPauta(pauta), marcaNova(), linhaProxima(pauta), botaoEtapas(pauta)),
      el('td', {}, etiquetaEstado(pauta.estado)),
      el('td', { class: 'celula-site', title: pauta.site }, pauta.site),
      el('td', {}, relativo(pauta.atualizadaEm))));
    listaPautas.append(el('li', { 'data-pauta': pauta.id, class: nova ? 'item-novo' : false },
      nova ? el('span', {}, linkTituloPauta(pauta), marcaNova()) : linkTituloPauta(pauta),
      el('div', { class: 'linha-estado' }, etiquetaEstado(pauta.estado), linhaProxima(pauta)),
      el('p', { class: 'metadados' }, `${pauta.site} · atualizada ${relativo(pauta.atualizadaEm)}`),
      botaoEtapas(pauta)));
  }
  const filtrando = termo || estado || site;
  resultadoBusca.replaceChildren();
  if (!recorte.length) {
    resultadoBusca.append('Nenhuma pauta para a busca e os filtros escolhidos. ', el('button', { type: 'button', class: 'link-acao', 'data-limpar-tudo': '' }, 'Limpar busca e filtros'));
  } else {
    const umaSo = recorte.length === 1;
    resultadoBusca.append(`${recorte.length} ${umaSo ? 'pauta' : 'pautas'}${filtrando ? (umaSo ? ' encontrada' : ' encontradas') : ''} · ordem: ${ordenarFila.querySelector('.selecao-valor').textContent.toLowerCase()} · lista atualizada às ${hora(ultimaAtualizacao)}`);
  }
  // Resumo do cabeçalho: o que pede ação de alguém, contado na fila inteira.
  const todas = pautas.map((pauta) => proximaAcao(pauta).tipo);
  const humanas = todas.filter((tipo) => tipo === 'acao-humana').length;
  const falhas = todas.filter((tipo) => tipo === 'falha').length;
  const emRevisao = pautas.filter(revisavel).length;
  document.querySelector('[data-resumo-fila]').textContent = `${emRevisao} em revisão · ${humanas} ${humanas === 1 ? 'bloqueada por pendência' : 'bloqueadas por pendência'} · ${falhas} ${falhas === 1 ? 'falha' : 'falhas'} do sistema`;
  // "Nova pauta" sem conteudo.criar (revisor): indisponível com o motivo, no padrão da issue #60, como "Novo produto".
  const botaoNovaPauta = document.querySelector('#vista-fila [data-abrir-nova-pauta]');
  if (pode('criar')) {
    botaoNovaPauta.removeAttribute('aria-disabled');
    botaoNovaPauta.removeAttribute('aria-describedby');
  } else {
    botaoNovaPauta.setAttribute('aria-disabled', 'true');
    botaoNovaPauta.setAttribute('aria-describedby', 'motivo-nova-pauta');
  }
  document.querySelector('[data-motivo-nova-pauta]').replaceChildren(...(pode('criar') ? [] : [criarIcone('i-info'), el('b', {}, 'Indisponível: '), MOTIVO_NOVA_PAUTA]));
  const ativos = [estado, site].filter(Boolean).length;
  contagemFiltros.textContent = ativos ? String(ativos) : '';
  botaoFiltros.setAttribute('aria-label', ativos ? `Filtros, ${ativos} ${ativos === 1 ? 'ativo' : 'ativos'}` : 'Filtros');
  botaoLimparPainel.hidden = !ativos;
  renderizarPaginacaoFila(recorte.length, paginas, inicio, daPagina.length);
  if (pautaFocada) {
    const destinos = [...document.querySelectorAll(`[data-pauta="${pautaFocada}"]`)].filter((item) => item.getClientRects().length);
    const alvo = destinos[0]?.querySelector(classeFoco) ?? destinos[0]?.querySelector('.link-pauta');
    alvo?.focus({ preventScroll: true });
  }
  renderizarSites();
}

function renderizarPaginacaoFila(total, paginas, inicio, naPagina) {
  document.querySelector('[data-paginacao-fila-resumo]').textContent = total ? `${inicio + 1}–${inicio + naPagina} de ${total} pautas` : '';
  const botoes = [];
  if (paginas > 1) {
    botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-pagina-fila': paginaFila - 1, 'aria-label': 'Página anterior', ...(paginaFila === 1 ? { 'aria-disabled': 'true' } : {}) }, criarIcone('i-esquerda'), 'Anterior'));
    for (let numero = 1; numero <= paginas; numero++) botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-pagina-fila': numero, 'aria-label': `Página ${numero}`, ...(numero === paginaFila ? { 'aria-current': 'page' } : {}) }, String(numero)));
    botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-pagina-fila': paginaFila + 1, 'aria-label': 'Próxima página', ...(paginaFila === paginas ? { 'aria-disabled': 'true' } : {}) }, 'Próxima', criarIcone('i-direita')));
  }
  document.querySelector('[data-paginacao-fila]').replaceChildren(...botoes);
}

document.querySelector('[data-paginacao-fila]').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-pagina-fila]');
  if (!botao || botao.getAttribute('aria-disabled') === 'true') return;
  paginaFila = Number(botao.dataset.paginaFila);
  renderizarFila();
  gravarFiltrosNaUrl();
  (document.querySelector(`[data-pagina-fila="${paginaFila}"][aria-current="page"]`) ?? document.querySelector('#titulo-fila')).focus();
});

function guardarPosicaoFila() {
  posicaoFila.rolagem = window.scrollY;
}

// Volta da revisão (ou da publicação): a página que contém a última pauta aberta, com o foco no título dela.
function restaurarPosicaoFila() {
  if (!posicaoFila.pautaId) return;
  const recorte = recorteFila();
  const indice = recorte.findIndex((pauta) => pauta.id === posicaoFila.pautaId);
  if (indice < 0) return;
  const pagina = Math.floor(indice / POR_PAGINA_FILA) + 1;
  if (pagina !== paginaFila) {
    paginaFila = pagina;
    renderizarFila();
    gravarFiltrosNaUrl();
  }
  const destino = [...document.querySelectorAll(`[data-pauta="${posicaoFila.pautaId}"]`)].find((item) => item.getClientRects().length);
  const link = destino?.querySelector('.link-pauta');
  if (link) {
    link.focus({ preventScroll: true });
    destino.scrollIntoView({ block: 'center' });
  }
}

// Filtros, ordem e página na URL, como a aplicação. Em arquivo local, o navegador pode recusar: a prévia segue sem sincronizar.
function gravarFiltrosNaUrl() {
  try {
    const url = new URL(window.location.href);
    const valores = { busca: campoBusca.value.trim(), estado: filtroEstado.dataset.valor, site: filtroSite.dataset.valor, ordem: ordenarFila.dataset.valor === 'prioridade' ? '' : ordenarFila.dataset.valor, pagina: paginaFila > 1 ? String(paginaFila) : '' };
    for (const [chave, valor] of Object.entries(valores)) {
      if (valor) url.searchParams.set(chave, valor);
      else url.searchParams.delete(chave);
    }
    window.history.replaceState(window.history.state, '', url);
  } catch { /* sem sincronização neste contexto */ }
}

function lerFiltrosDaUrl() {
  const parametros = new URLSearchParams(window.location.search);
  campoBusca.value = parametros.get('busca') ?? '';
  const estado = parametros.get('estado');
  const site = parametros.get('site');
  const ordem = parametros.get('ordem');
  if (estado && ESTADOS[estado]) filtroEstado.selecao.definir(estado);
  if (site && siteDe(site)) filtroSite.selecao.definir(site);
  if (ordem && ['recentes', 'antigas', 'titulo'].includes(ordem)) ordenarFila.selecao.definir(ordem);
  paginaFila = Math.max(1, Number(parametros.get('pagina')) || 1);
}

let temporizadorBusca = 0;
campoBusca.addEventListener('input', () => {
  paginaFila = 1;
  renderizarFila();
  window.clearTimeout(temporizadorBusca);
  temporizadorBusca = window.setTimeout(gravarFiltrosNaUrl, 300);
});
for (const filtro of [filtroEstado, filtroSite, ordenarFila]) {
  filtro.addEventListener('selecao', () => {
    paginaFila = 1;
    renderizarFila();
    gravarFiltrosNaUrl();
  });
}

botaoFiltros.addEventListener('click', () => {
  const abrir = !painelFiltros.classList.contains('aberto');
  painelFiltros.classList.toggle('aberto', abrir);
  botaoFiltros.setAttribute('aria-expanded', String(abrir));
  if (abrir) painelFiltros.querySelector('.selecao-gatilho').focus();
});

function limparFiltros({ busca = false } = {}) {
  if (busca) campoBusca.value = '';
  filtroEstado.selecao.definir('');
  filtroSite.selecao.definir('');
  paginaFila = 1;
  renderizarFila();
  gravarFiltrosNaUrl();
}

botaoLimparPainel.addEventListener('click', () => {
  limparFiltros();
  painelFiltros.querySelector('.selecao-gatilho').focus();
});
resultadoBusca.addEventListener('click', (evento) => {
  if (!evento.target.closest('[data-limpar-tudo]')) return;
  limparFiltros({ busca: true });
  campoBusca.focus();
});

const botaoAtualizarFila = document.querySelector('[data-atualizar-fila]');
botaoAtualizarFila.addEventListener('click', async () => {
  if (estaOcupado(botaoAtualizarFila)) return;
  marcarOcupado(botaoAtualizarFila);
  await espera(700);
  liberar(botaoAtualizarFila);
  ultimaAtualizacao = new Date();
  renderizarFila();
});

/* Detalhe da pauta: estado, origem preservada, próxima ação, etapas e ações do estado. */
const dialogoDetalhe = document.querySelector('#dialogo-detalhe');
const ETAPAS = ['Pauta', 'Geração', 'Validação', 'Revisão', 'Publicação'];

function etapasDe(pauta) {
  const c = (texto = 'concluída') => ({ status: 'concluida', texto });
  const p = (texto = 'pendente') => ({ status: 'pendente', texto });
  const proxima = proximaAcao(pauta);
  const bloqueada = pauta.estado === 'revisao' && (proxima.tipo === 'acao-humana' || proxima.tipo === 'falha') && proxima.prefixo !== 'Ação necessária:';
  const mapa = {
    geracao: [c(), { status: 'atual', texto: 'em andamento' }, p(), p(), p()],
    validacao: [c(), c(), { status: 'atual', texto: 'em andamento' }, p(), p()],
    revisao: [c(), c(), c(bloqueada ? 'concluída, com bloqueio' : 'concluída'), bloqueada ? { status: 'bloqueada', texto: 'bloqueada' } : { status: 'atual', texto: 'em andamento' }, p()],
    aprovada: [c(), c(), c(), c('aprovada'), pauta.falhaPublicacao ? { status: 'bloqueada', texto: 'falhou; repetir não duplica' } : { status: 'atual', texto: 'próxima etapa' }],
    publicando: [c(), c(), c(), c('aprovada'), { status: 'atual', texto: 'enviando' }],
    publicada: [c(), c(), c(), c('aprovada'), c('publicada')],
    falhou: [c(), { status: 'bloqueada', texto: 'falhou' }, p(), p(), p()],
    rejeitada: [c(), c(), c(), { status: 'bloqueada', texto: 'rejeitada' }, p('não se aplica')],
  };
  return mapa[pauta.estado].map((etapa, indice) => ({ ...etapa, nome: ETAPAS[indice] }));
}

function descreverOrigem(origem) {
  if (origem.tipo === 'assunto') return [['Origem', 'Pauta por assunto'], ['Tema', origem.tema], origem.orientacoes ? ['Orientações', origem.orientacoes] : null];
  if (origem.tipo === 'urls') return [['Origem', origem.urls.length > 1 ? `${origem.urls.length} URLs` : 'Pauta por URL'], ['Endereço', origem.urls.join(', ')]];
  if (origem.tipo === 'texto') return [['Origem', 'Texto colado'], ['Título da fonte', origem.titulo], ['Texto', `${origem.caracteres} caracteres`], origem.referencia ? ['Referência', origem.referencia] : null];
  return [['Origem', 'Importado do blog'], ['Artigo', origem.artigo]];
}

let origemDetalhe = null;
function abrirDetalhe(id, origem) {
  const pauta = pautaPorId(id);
  if (!pauta) return;
  origemDetalhe = origem;
  dialogoDetalhe.querySelector('#titulo-detalhe').textContent = pauta.titulo;
  const linhas = [
    ['Estado', etiquetaEstado(pauta.estado)],
    ['Site', pauta.site],
    ['Atualizada', relativo(pauta.atualizadaEm)],
    ...descreverOrigem(pauta.origem),
  ].filter(Boolean);
  dialogoDetalhe.querySelector('[data-detalhe="dados"]').replaceChildren(...linhas.map(([rotulo, valor]) => el('div', {}, el('dt', {}, rotulo), el('dd', {}, valor))));
  const proxima = linhaProxima(pauta, { comAcao: false });
  const destinoProxima = dialogoDetalhe.querySelector('[data-detalhe="proxima"]');
  destinoProxima.className = `proxima-detalhe ${proxima.className}`;
  destinoProxima.replaceChildren(...proxima.childNodes);
  const etapas = etapasDe(pauta);
  const concluidas = etapas.filter((etapa) => etapa.status === 'concluida').length;
  dialogoDetalhe.querySelector('[data-detalhe="contagem"]').textContent = `${concluidas} de ${ETAPAS.length} etapas`;
  dialogoDetalhe.querySelector('[data-detalhe="progresso"]').value = concluidas;
  dialogoDetalhe.querySelector('[data-detalhe="etapas"]').replaceChildren(...etapas.map((etapa) => el('li', { class: etapa.status }, etapa.nome, el('span', {}, etapa.texto))));
  const acoes = dialogoDetalhe.querySelector('[data-detalhe="acoes"]');
  acoes.replaceChildren(el('button', { type: 'button', class: 'botao secundario', 'data-fechar-detalhe': '' }, 'Fechar'));
  const acao = proximaAcao(pauta).acao;
  if (acao) acoes.append(el('button', { type: 'button', class: 'botao primario', 'data-acao-detalhe': pauta.id }, acao.rotulo));
  abrirDialogo(dialogoDetalhe, origem);
  (acoes.querySelector('.primario') ?? acoes.firstElementChild).focus();
}

dialogoDetalhe.addEventListener('click', (evento) => {
  if (evento.target.closest('[data-fechar-detalhe]')) pedirFechamento(dialogoDetalhe);
  const acao = evento.target.closest('[data-acao-detalhe]');
  if (acao) {
    dialogoDetalhe.close('acao');
    executarAcaoPauta(acao.dataset.acaoDetalhe, origemDetalhe);
  }
});

const reprocessando = new Set();
async function executarAcaoPauta(id, origem) {
  const pauta = pautaPorId(id);
  const acao = proximaAcao(pauta).acao;
  if (!acao) return;
  if (acao.id === 'fonte') abrirRevisao(id, { campo: 'fonte' });
  else if (acao.id === 'revisao') abrirRevisao(id);
  else if (acao.id === 'publicar') abrirPublicar(id, origem);
  else if (acao.id === 'reprocessar') {
    if (reprocessando.has(id)) return;
    reprocessando.add(id);
    pauta.estado = 'geracao';
    pauta.erro = '';
    pauta.atualizadaEm = new Date();
    renderizarFila();
    mostrarToast({ tipo: 'info', titulo: 'Reprocessamento iniciado', texto: `“${pauta.titulo}” voltou para a geração. Nada foi perdido.`, grupo: `pauta-${id}` });
    await espera(3000);
    reprocessando.delete(id);
    if (pauta.estado !== 'geracao') return;
    pauta.estado = 'validacao';
    pauta.atualizadaEm = new Date();
    renderizarFila();
  }
}

/* ===== Revisão editorial ===== */
const vistaRevisao = document.querySelector('#vista-revisao');
const q = (seletor) => vistaRevisao.querySelector(seletor);
const botaoAprovar = q('[data-rev-aprovar]');
const botaoResolver = q('[data-rev-resolver]');
const formularioEdicao = q('.formulario-edicao');
const colunasRevisao = q('.colunas-revisao');
const cabecalhoRevisao = q('.cabecalho-revisao');
const abasRevisao = prepararAbas(q('[data-abas]'), () => {});
for (const lista of document.querySelectorAll('[data-abas]')) if (!vistaRevisao.contains(lista)) prepararAbas(lista);
q('#coluna-conteudo').classList.add('ativa');

function medirCabecalhoRevisao() {
  if (vistaRevisao.hidden) {
    raiz.style.setProperty('--idv-altura-cabecalho-revisao', '0px');
    return;
  }
  const fixo = getComputedStyle(cabecalhoRevisao).position === 'sticky';
  const alvo = fixo ? cabecalhoRevisao : q('.barra-acoes');
  raiz.style.setProperty('--idv-altura-cabecalho-revisao', `${alvo.offsetHeight}px`);
}
new ResizeObserver(medirCabecalhoRevisao).observe(cabecalhoRevisao);

function aviso(tipo, icone, ...conteudo) {
  return el('div', { class: `faixa faixa-compacta faixa-${tipo}`, role: tipo === 'erro' ? 'alert' : 'status' }, icone, el('p', {}, ...conteudo));
}

function rotuloVersao(rv, versao) {
  const marcas = [];
  if (versao.numero === numeroAtual(rv)) marcas.push('atual');
  if (versao.numero === rv.versaoAprovada) marcas.push('aprovada');
  return `v${versao.numero}${marcas.length ? `, ${marcas.join(' e ')}` : ''}`;
}

function renderizarFonte(dados) {
  const pauta = pautaPorId(rev.pautaId);
  const origem = pauta.origem;
  const dl = q('[data-rev-dados-fonte]');
  const itens = [];
  if (origem.tipo === 'assunto') {
    q('[data-rev-origem]').textContent = `Pauta por assunto · criada ${relativo(rev.criadaEm)} por ${rev.criadaPor}`;
    itens.push(['Assunto', origem.tema], ['Orientação da pauta', el('span', { class: 'texto-fonte' }, origem.orientacoes || 'Sem orientação.')]);
    const fonte = dados.fonte;
    const conteudoFonte = [];
    if (!fonte) {
      const linha = el('span', { class: 'proxima-acao acao-humana' }, criarIcone('i-proibido'), el('b', {}, 'Não informada.'), ' Sem ela, prazos e quilometragens não podem ser conferidos.');
      if (editavel()) linha.append(' ', el('button', { type: 'button', class: 'link-acao', 'data-rev-editar-campo': 'fonte' }, 'Informar em Editar'));
      conteudoFonte.push(linha);
    } else {
      const situacoes = {
        simulada: ['simulada', 'i-check', 'Leitura simulada da fonte de exemplo'],
        informada: ['informada', 'i-info', 'Informada, não lida nesta prévia'],
        indisponivel: ['falha', 'i-x-circulo', 'Fora do ar na leitura (simulação)'],
        pendente: ['informada', 'i-relogio', 'Será lida ao salvar e validar'],
      };
      const [classe, icone, texto] = situacoes[fonte.situacao];
      conteudoFonte.push(el('span', {}, hostDe(fonte.url)), el('br'), el('span', { class: `estado-fonte ${classe}` }, criarIcone(icone), texto));
      if (fonte.situacao === 'simulada') {
        conteudoFonte.push(el('p', { class: 'metadados', style: 'margin-top: var(--ap-espaco-3)' }, 'Trecho usado na conferência'), el('p', { class: 'texto-fonte' }, fonte.trecho));
      } else if (fonte.situacao === 'informada') {
        conteudoFonte.push(el('p', { class: 'texto-fonte' }, 'Só a fonte de exemplo tem leitura simulada. Um endereço qualquer não recebe trecho de referência nem libera a aprovação.'));
      } else if (fonte.situacao === 'indisponivel') {
        conteudoFonte.push(el('p', { class: 'texto-fonte' }, 'A página não respondeu quando o Apollo tentou lê-la. Confira o endereço ou informe outra página.'));
      }
    }
    itens.push([`Fonte para conferência da v${rev.versaoVista ?? numeroAtual()}`, el('div', {}, conteudoFonte)]);
  } else if (origem.tipo === 'importacao') {
    // Como no painel: origem, endereço do artigo no site, captura, título original e texto da fonte.
    q('[data-rev-origem]').textContent = ['Importado do blog', origem.url && `${hostDe(origem.url)} (fictício)`, `capturada ${relativo(rev.criadaEm)}`].filter(Boolean).join(` ${String.fromCharCode(0xb7)} `);
    itens.push(['Título original', origem.artigo], ['Texto capturado', el('span', { class: 'texto-fonte' }, TEXTO_CAPTURADO[pauta.id] ?? 'Texto indisponível nesta prévia.')]);
  } else if (origem.tipo === 'texto') {
    q('[data-rev-origem]').textContent = `Pauta com texto colado · criada ${relativo(rev.criadaEm)} por ${rev.criadaPor}`;
    itens.push(['Título da fonte', origem.titulo], ['Texto', `${origem.caracteres} caracteres; o conteúdo colado não é guardado nesta prévia.`], ['Referência', origem.referencia || 'Sem referência.']);
  } else {
    q('[data-rev-origem]').textContent = `Pauta por URL · criada ${relativo(rev.criadaEm)} por ${rev.criadaPor}`;
    itens.push(['Endereço', `${hostDe(origem.urls[0])} (fictício)`], ['Texto capturado', el('span', { class: 'texto-fonte' }, TEXTO_CAPTURADO[pauta.id] ?? 'Texto indisponível nesta prévia.')]);
  }
  dl.replaceChildren(...itens.flatMap(([rotulo, valor]) => [el('dt', {}, rotulo), el('dd', {}, valor)]));
}

function renderizarConteudo(dados) {
  const gerando = rev.estado === 'gerando';
  q('[data-rev-esqueleto]').hidden = !gerando;
  q('[data-modo="preview"]').hidden = gerando || rev.modo === 'editar';
  formularioEdicao.hidden = gerando || rev.modo !== 'editar';
  for (const opcao of q('[data-rev-modo]').querySelectorAll('input')) {
    opcao.disabled = !editavel();
    opcao.checked = opcao.value === rev.modo;
  }
  const indisponivel = q('[data-imagem-indisponivel]');
  for (const imagem of q('.imagem-destacada').querySelectorAll('svg[data-imagem]')) imagem.hidden = imagem.dataset.imagem !== dados.imagem;
  const legenda = q('[data-rev-legenda-imagem]');
  if (dados.imagem === undefined) {
    indisponivel.hidden = false;
    indisponivel.textContent = `Imagem e texto alternativo da v${rev.versaoVista ?? numeroAtual()} indisponíveis nesta prévia: o arquivo desta versão não foi guardado.`;
    legenda.hidden = true;
  } else if (dados.imagem === null) {
    indisponivel.hidden = false;
    indisponivel.textContent = 'Sem imagem nesta versão.';
    legenda.hidden = true;
  } else {
    indisponivel.hidden = true;
    legenda.hidden = false;
    q(`svg[data-imagem="${dados.imagem}"] [data-alt-imagem]`).textContent = dados.alt;
    q('[data-rev-alt]').textContent = dados.alt;
  }
  q('[data-rev-titulo-artigo]').textContent = dados.titulo;
  q('[data-rev-resumo]').textContent = dados.resumo;
  q('[data-rev-corpo]').innerHTML = dados.artigo;
  q('[data-rev-etiquetas]').replaceChildren(...dados.categorias.map((categoria) => el('li', {}, categoria)), ...dados.tags.map((tag) => el('li', {}, `#${tag}`)));
  q('[data-campo-fonte]').hidden = !exigeFonte();
}

function renderizarRevisao() {
  for (const rv of Object.values(revisoes)) sincronizarPautaRevisao(rv);
  const pauta = pautaPorId(rev.pautaId);
  const site = siteDe(pauta.site);
  const dados = dadosExibidos();
  const estadoPauta = ESTADO_REVISAO_PARA_PAUTA[rev.estado];

  q('[data-rev-titulo]').textContent = dados.titulo;
  // Estado, versão em uso e destino reconhecíveis na primeira leitura: rótulo pequeno e valor em 13/600.
  const versaoEmUso = rev.versaoVista != null
    ? `v${rev.versaoVista}, somente leitura (atual: v${numeroAtual()})`
    : `v${numeroAtual()}${rev.versaoAprovada != null ? (rev.versaoAprovada === numeroAtual() ? ', aprovada' : ` (aprovada: v${rev.versaoAprovada})`) : ''}`;
  q('[data-rev-metadados]').replaceChildren(
    el('div', {}, el('dt', {}, 'Estado'), el('dd', {}, etiquetaEstado(estadoPauta))),
    el('div', {}, el('dt', {}, 'Versão em uso'), el('dd', {}, versaoEmUso)),
    el('div', { class: 'destino-ficha' }, el('dt', {}, 'Destino'), el('dd', { title: pauta.site }, el('span', { class: 'nome-site' }, site.curto), el('span', { class: 'host-site' }, ` · ${site.host}`))));

  const seletorVersao = q('#seletor-versao');
  // Vírgulas no seletor de versões, iguais ao painel (adiantamento da issue #44, PR #71).
  seletorVersao.querySelector('[role="listbox"]').replaceChildren(...[...rev.versoes].reverse().map((versao) =>
    el('li', { role: 'option', 'data-valor': String(versao.numero), 'data-rotulo': rotuloVersao(rev, versao) }, `${rotuloVersao(rev, versao)}, ${versao.origem}, ${relativo(versao.em)}`)));
  seletorVersao.selecao.definir(String(rev.versaoVista ?? numeroAtual()));

  // Barra de ações coerente com o estado. Enquanto a aprovação está bloqueada, a ação que desbloqueia é a principal.
  const grupo = rev.alterado ? 'editar' : rev.estado === 'aprovado' ? 'aprovado' : rev.estado === 'publicado' ? 'publicado' : 'revisao';
  for (const bloco of q('[data-rev-acoes]').querySelectorAll('[data-acoes]')) bloco.hidden = bloco.dataset.acoes !== grupo;
  q('[data-rev-rejeitar]').hidden = !(rev.estado === 'revisao' && rev.versaoVista == null && pode('rejeitar'));
  q('#botao-regenerar').closest('[data-menu-acoes]').hidden = !(editavel() && pode('regenerar'));
  const itemImagem = q('[data-regenerar="IMAGEM"]');
  const semVariante = rev.imagens.length < 2;
  itemImagem.setAttribute('aria-disabled', String(semVariante));
  itemImagem.textContent = semVariante ? 'Só a imagem (exemplo indisponível nesta pauta)' : 'Só a imagem';
  q('[data-acoes="aprovado"] [data-rev-publicar]').hidden = !pode('publicar');
  q('[data-acoes="aprovado"] [data-requer-nao]').hidden = pode('publicar');
  for (const botao of vistaRevisao.querySelectorAll('[data-rev-criar-midia]')) botao.hidden = !pode('criar');

  const motivo = motivoAprovar();
  const itensAtuais = achados(versaoAtual().dados);
  let resolver = null;
  if (grupo === 'revisao' && editavel() && motivo) {
    const bloqueio = itensAtuais.find((item) => (item.nivel === 'BLOQUEIO' || item.nivel === 'ERRO') && item.acao?.campo);
    if (bloqueio) resolver = { rotulo: bloqueio.acao.rotulo, executar: () => (bloqueio.acao.exemplo ? usarFonteExemplo(bloqueio.acao.exemplo) : editarCampo(bloqueio.acao.campo)) };
    else if (exigeConferencia(itensAtuais) && !versaoAtual().conferida) resolver = { rotulo: 'Ir para a conferência', executar: irParaConferencia };
  }
  // A ação que resolve a pendência usa a variante atenção (laranja); "Aprovar e próximo" fica secundária e indisponível.
  botaoResolver.hidden = !resolver;
  // Atenção sempre com ícone e texto: a cor não é o único sinal (daltonismo).
  botaoResolver.replaceChildren(...(resolver ? [criarIcone('i-atencao'), resolver.rotulo] : []));
  botaoResolver.onclick = resolver?.executar ?? null;
  botaoAprovar.classList.toggle('primario', !resolver);
  botaoAprovar.classList.toggle('secundario', Boolean(resolver));
  botaoAprovar.classList.toggle('aprovar-secundario', Boolean(resolver));
  if (motivo) botaoAprovar.setAttribute('aria-disabled', 'true');
  else if (!estaOcupado(botaoAprovar)) botaoAprovar.removeAttribute('aria-disabled');
  const textoMotivo = q('[data-motivo-texto]');
  textoMotivo.replaceChildren();
  textoMotivo.classList.toggle('bloqueio', Boolean(resolver));
  if (motivo && grupo === 'revisao') textoMotivo.append(criarIcone(resolver ? 'i-atencao' : 'i-info'), el('b', {}, resolver ? 'Bloqueado: ' : 'Aprovar indisponível: '), motivo);
  sincronizarMaisAcoes(grupo, Boolean(resolver), motivo);

  // Avisos de estado, compactos e empilhados.
  const avisos = [];
  if (rev.rascunhoRecuperado) {
    avisos.push(aviso('atencao', criarIcone('i-atencao'), el('strong', {}, 'Rascunho recuperado:'),
      ` há alterações não salvas de ${hora(new Date(rev.rascunhoRecuperado.salvoEm))}${rev.rascunhoRecuperado.base !== numeroAtual() ? `, feitas sobre a v${rev.rascunhoRecuperado.base}` : ''}. `,
      el('button', { type: 'button', class: 'link-acao', 'data-rev-restaurar': '' }, 'Restaurar o rascunho'), ' · ',
      el('button', { type: 'button', class: 'link-acao', 'data-rev-descartar-recuperado': '' }, 'Descartar')));
  }
  if (rev.estado === 'gerando') avisos.push(aviso('info', criarIcone('i-carregando', 'giro'), el('strong', {}, 'Em andamento:'), ' gerando e validando. A página atualiza sozinha.'));
  if (rev.estado === 'falhou') {
    const conteudo = [el('strong', {}, 'Erro:'), ` a geração falhou porque ${rev.erro}. Nada foi perdido.`];
    if (pode('reprocessar')) conteudo.push(' ', el('button', { type: 'button', class: 'link-acao', 'data-rev-reprocessar': '' }, 'Reprocessar'));
    else conteudo.push(' Peça a um editor para reprocessar.');
    avisos.push(aviso('erro', criarIcone('i-erro'), ...conteudo));
  }
  if (rev.estado === 'rejeitado') avisos.push(aviso('info', criarIcone('i-info'), el('strong', {}, 'Rejeitado:'), ` ${rev.motivoRejeicao}`));
  if (rev.estado === 'aprovado') avisos.push(aviso('sucesso', criarIcone('i-sucesso'), el('strong', {}, 'Aprovada:'), ` a v${rev.versaoAprovada} está pronta. Publicar é uma ação separada; confira o destino antes de enviar.`));
  if (rev.estado === 'publicado') avisos.push(aviso('sucesso', criarIcone('i-sucesso'), el('strong', {}, 'Publicada:'), ` v${rev.publicacoes[0]?.versao} em ${rev.publicacoes[0]?.endereco}.`));
  if (rev.versaoVista != null) {
    avisos.push(aviso('info', criarIcone('i-info'), el('strong', {}, `Vendo a v${rev.versaoVista}:`),
      ` somente leitura, com título, artigo, imagem, fonte, SEO e checagem desta versão. A atual é a v${numeroAtual()}${rev.versaoAprovada != null ? `; a aprovada é a v${rev.versaoAprovada}` : ''}. `,
      el('button', { type: 'button', class: 'link-acao', 'data-rev-voltar-atual': '' }, `Voltar para a v${numeroAtual()}`)));
  }
  q('[data-rev-avisos]').replaceChildren(...avisos);

  renderizarFonte(dados);
  montarAreaVideoRevisao();
  renderizarConteudo(dados);
  renderizarChecagem();
  q('[data-rev-destino-nome]').textContent = site.nome;
  q('[data-rev-destino-meta]').textContent = `${site.host} · SEO: ${site.seo}`;
  sincronizarControleRevisao();
  medirCabecalhoRevisao();
}

function renderizarChecagem() {
  const dados = dadosExibidos();
  const site = siteDe(pautaPorId(rev.pautaId).site);
  q('[data-google-endereco]').textContent = `${site.host} › ${dados.slug || 'sem-slug'}`;
  q('[data-google-titulo]').textContent = dados.tituloSeo || 'Sem título SEO';
  q('[data-google-descricao]').textContent = dados.meta || 'Sem meta descrição';
  const descricaoOk = dados.meta.length >= 70 && dados.meta.length <= 160;
  q('[data-google-contadores]').replaceChildren(
    el('span', { class: dados.tituloSeo.length > 60 ? 'excedido' : '' }, `Título ${dados.tituloSeo.length}/60`),
    el('span', { class: descricaoOk ? '' : 'excedido' }, `Descrição ${dados.meta.length}/160`));
  q('[data-rev-palavra]').textContent = `Palavra-chave: ${dados.palavra}`;

  const resultado = q('[data-rev-resultado]');
  const lista = q('[data-rev-achados]');
  const conferencia = q('[data-rev-conferencia]');
  const itens = achados(dados);
  const nivel = itens.some((item) => item.nivel === 'ERRO') ? ['Erro na fonte', 'erro', 'i-x-circulo']
    : itens.some((item) => item.nivel === 'BLOQUEIO') ? ['Bloqueia a aprovação', 'acao-humana', 'i-proibido']
      : itens.some((item) => item.nivel === 'AGUARDANDO') ? ['Aguardando processamento', 'neutro', 'i-relogio']
        : itens.some((item) => item.nivel === 'AVISO') ? ['Com avisos', 'atencao', 'i-atencao'] : ['Concluída sem pendências', 'sucesso', 'i-check'];
  resultado.replaceChildren(el('span', { class: `estado ${nivel[1]}` }, criarIcone(nivel[2]), nivel[0]));
  const icones = { BLOQUEIO: 'i-proibido', ERRO: 'i-x-circulo', AVISO: 'i-atencao', AGUARDANDO: 'i-relogio', OK: 'i-sucesso' };
  const prefixos = { BLOQUEIO: 'Bloqueia:', ERRO: 'Erro:', AVISO: 'Atenção:', AGUARDANDO: 'Aguardando:' };
  // Primeiro o que impede a aprovação; depois avisos e itens concluídos.
  const ordem = { ERRO: 0, BLOQUEIO: 1, AGUARDANDO: 2, AVISO: 3, OK: 4 };
  const itemDeAchado = (item) => {
    const texto = el('span', {});
    if (prefixos[item.nivel]) texto.append(el('b', {}, prefixos[item.nivel]), ' ');
    texto.append(item.texto);
    // "Ver no texto" funciona também na versão antiga (somente leitura); as demais ações pedem edição.
    if (item.acao && (item.acao.trecho || editavel())) {
      const botao = el('button', { type: 'button', class: 'link-acao' }, item.acao.rotulo);
      botao.addEventListener('click', () => {
        if (item.acao.trecho) verTrecho(item.acao.trecho);
        else if (item.acao.exemplo) usarFonteExemplo(item.acao.exemplo);
        else editarCampo(item.acao.campo);
      });
      texto.append(' ', botao);
    }
    return el('li', { 'data-nivel': item.nivel }, criarIcone(icones[item.nivel]), texto);
  };
  // Pendências primeiro, na ordem do que impede a aprovação; os itens já validados ficam num grupo recolhido abaixo.
  const ordenados = [...itens].sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  const pendentes = ordenados.filter((item) => item.nivel !== 'OK');
  const validados = ordenados.filter((item) => item.nivel === 'OK');
  lista.replaceChildren(...pendentes.map(itemDeAchado));
  if (!pendentes.length) lista.append(el('li', { 'data-nivel': 'OK' }, criarIcone('i-sucesso'), el('span', {}, 'Nenhuma pendência nesta versão.')));
  const grupoValidados = q('[data-rev-validados]');
  grupoValidados.hidden = !validados.length;
  q('[data-rev-validados-rotulo]').textContent = `${validados.length} ${validados.length === 1 ? 'item validado' : 'itens validados'}`;
  grupoValidados.querySelector('ul').replaceChildren(...validados.map(itemDeAchado));
  if (rev.versaoVista != null && exigeConferencia(itens)) {
    lista.append(el('li', { 'data-nivel': 'OK' }, criarIcone('i-info'), el('span', {}, `Conferência da v${rev.versaoVista}: ${versaoDe(rev, rev.versaoVista).conferida ? 'feita antes da aprovação' : 'não feita'}.`)));
  }
  conferencia.hidden = !(exigeConferencia(itens) && rev.estado === 'revisao' && rev.versaoVista == null && !rev.alterado);
  conferencia.querySelector('input').checked = versaoAtual().conferida;
  conferencia.querySelector('input').disabled = !pode('aprovar');
  const pendencias = itens.filter((item) => item.nivel !== 'OK').length;
  const abaChecagem = q('#aba-checagem');
  q('[data-contador-checagem]').textContent = pendencias ? String(pendencias) : '';
  abaChecagem.setAttribute('aria-label', pendencias ? `Checagem, ${pendencias} ${pendencias === 1 ? 'pendência' : 'pendências'}` : 'Checagem');

  const total = rev.geracoes.reduce((soma, geracao) => soma + geracao.custo, 0);
  q('[data-rev-custo]').replaceChildren(dolar(total), el('span', { class: 'metadados' }, ` em ${rev.geracoes.length} gerações · valores de demonstração`));
  q('[data-rev-geracoes]').replaceChildren(...rev.geracoes.map((geracao) => el('li', {}, `${geracao.parte} · ${geracao.modelo} · ${dolar(geracao.custo)}`)));
  q('[data-rev-bloco-publicacoes]').hidden = !rev.publicacoes.length;
  q('[data-rev-publicacoes]').replaceChildren(...rev.publicacoes.map((publicacao) => el('li', {}, `v${publicacao.versao} · publicada · ${publicacao.endereco}`)));
  q('[data-rev-historico]').replaceChildren(...rev.historico.map((item) => el('li', {}, el('span', {}, item.texto), el('span', { class: 'metadados' }, `${item.quem} · ${relativo(item.em)}`))));
}

function abrirRevisao(id, { campo } = {}) {
  if (revisoes[id]) rev = revisoes[id];
  posicaoFila.pautaId = rev.pautaId;
  irParaVista('revisao', { focar: !campo });
  if (rev.modo === 'editar' && rev.rascunho) preencherEdicao();
  levarAoPainel();
  if (campo) editarCampo(campo);
  else q('#titulo-revisao').focus({ preventScroll: true });
}

function selecionarColuna(id, focar = false) {
  abasRevisao.selecionar(id, focar);
}

function entrarEmEdicao() {
  if (!editavel()) return false;
  if (rev.modo !== 'editar') {
    rev.rascunho ??= structuredClone(versaoAtual().dados);
    rev.modo = 'editar';
    preencherEdicao();
    renderizarRevisao();
  }
  return true;
}

// Ir para um campo ou trecho: move o foco e mantém o destino visível abaixo dos cabeçalhos fixos (scroll-margin).
function levarAte(alvo) {
  alvo.scrollIntoView({ block: 'center' });
  alvo.focus({ preventScroll: true });
}

function editarCampo(campo) {
  if (!entrarEmEdicao()) return;
  selecionarColuna('coluna-conteudo');
  levarAte(q(`#edicao-${campo}`));
}

function irParaConferencia() {
  selecionarColuna('coluna-checagem');
  levarAte(q('#conferi'));
}

function usarFonteExemplo(tipo) {
  if (!entrarEmEdicao()) return;
  selecionarColuna('coluna-conteudo');
  camposEdicao.fonte.value = tipo === 'indisponivel' ? FONTE_FORA_DO_AR : FONTE_EXEMPLO;
  limparErroCampo(camposEdicao.fonte, erroFonteEdicao);
  registrarAlteracao();
  levarAte(camposEdicao.fonte);
}

function verTrecho(id) {
  if (rev.modo === 'editar' && rev.versaoVista == null) {
    rev.modo = 'preview';
    renderizarRevisao();
  }
  selecionarColuna('coluna-conteudo');
  const trecho = q(`#${id}`);
  if (!trecho) {
    mostrarToast({ tipo: 'atencao', titulo: 'Trecho não encontrado', texto: 'O texto desta versão não tem o trecho sinalizado.', tempo: 8000, grupo: 'trecho' });
    return;
  }
  for (const marcado of vistaRevisao.querySelectorAll('mark.destacado')) marcado.classList.remove('destacado');
  trecho.classList.add('destacado');
  trecho.tabIndex = -1;
  levarAte(trecho);
}

const camposEdicao = {
  titulo: q('#edicao-titulo'),
  resumo: q('#edicao-resumo'),
  fonte: q('#edicao-fonte'),
  tituloSeo: q('#edicao-titulo-seo'),
  palavra: q('#edicao-palavra'),
  meta: q('#edicao-meta'),
  slug: q('#edicao-slug'),
  alt: q('#edicao-alt'),
};
const areaArtigo = q('#edicao-artigo');
const erroFonteEdicao = q('#erro-edicao-fonte');
const resumoErrosEdicao = q('#erros-edicao');

function preencherEdicao() {
  for (const [chave, campo] of Object.entries(camposEdicao)) {
    campo.value = chave === 'fonte' ? rev.rascunho.fonte?.url ?? '' : rev.rascunho[chave] ?? '';
  }
  areaArtigo.innerHTML = rev.rascunho.artigo;
  limparErroCampo(camposEdicao.fonte, erroFonteEdicao);
  resumoErrosEdicao.hidden = true;
  atualizarContadores();
}

function atualizarContadores() {
  for (const contador of formularioEdicao.querySelectorAll('[data-contador]')) {
    const tamanho = rev.rascunho?.[contador.dataset.contador]?.length ?? 0;
    const limite = Number(contador.dataset.limite);
    contador.textContent = `${tamanho} de ${limite} caracteres${tamanho > limite ? `, ${tamanho - limite} acima do limite` : ''}`;
    contador.classList.toggle('excedido', tamanho > limite);
  }
}

function guardarRascunho() {
  if (!rev.alterado) {
    armazenamento.apagar(CHAVE_RASCUNHO + rev.pautaId);
    return;
  }
  armazenamento.gravar(CHAVE_RASCUNHO + rev.pautaId, { base: numeroAtual(), salvoEm: Date.now(), dados: rev.rascunho });
}

function registrarAlteracao() {
  const base = versaoAtual().dados;
  rev.rascunho.artigo = areaArtigo.innerHTML;
  for (const [chave, campo] of Object.entries(camposEdicao)) {
    if (chave !== 'fonte') rev.rascunho[chave] = campo.value;
  }
  const url = camposEdicao.fonte.value.trim();
  if (!url) rev.rascunho.fonte = null;
  else if (url === base.fonte?.url) rev.rascunho.fonte = base.fonte;
  else rev.rascunho.fonte = { url, situacao: 'pendente' };
  const antes = rev.alterado;
  rev.alterado = JSON.stringify(rev.rascunho) !== JSON.stringify(base);
  atualizarContadores();
  renderizarChecagem();
  guardarRascunho();
  if (antes !== rev.alterado) renderizarRevisao();
}

formularioEdicao.addEventListener('input', registrarAlteracao);
camposEdicao.fonte.addEventListener('input', () => limparErroCampo(camposEdicao.fonte, erroFonteEdicao));
formularioEdicao.addEventListener('submit', (evento) => evento.preventDefault());
for (const botao of formularioEdicao.querySelectorAll('[data-fonte-exemplo]')) {
  botao.addEventListener('click', () => usarFonteExemplo(botao.dataset.fonteExemplo));
}

for (const botao of q('.editor-barra').querySelectorAll('[data-formatar]')) {
  botao.addEventListener('click', () => {
    areaArtigo.focus();
    document.execCommand(botao.dataset.formatar, false, botao.dataset.valor ? `<${botao.dataset.valor}>` : null);
    registrarAlteracao();
  });
}

q('[data-rev-modo]').addEventListener('change', (evento) => {
  if (evento.target.value === 'editar') entrarEmEdicao();
  else {
    rev.modo = 'preview';
    renderizarRevisao();
  }
});

q('#conferi').addEventListener('change', (evento) => {
  versaoAtual().conferida = evento.target.checked;
  if (evento.target.checked) rev.historico.unshift({ texto: `Conferência da v${numeroAtual()} confirmada`, quem: 'Alex Moura', em: new Date() });
  renderizarRevisao();
  renderizarFila();
  q('#conferi').focus();
});

q('#seletor-versao').addEventListener('selecao', (evento) => {
  const numero = Number(evento.detail.valor);
  if (rev.alterado && numero !== numeroAtual()) {
    q('#seletor-versao').selecao.definir(String(numeroAtual()));
    mostrarToast({ tipo: 'atencao', titulo: 'Edição em andamento', texto: 'Salve ou descarte a edição antes de ver outra versão.', tempo: 8000, grupo: 'versao' });
    return;
  }
  rev.versaoVista = numero === numeroAtual() ? null : numero;
  if (rev.versaoVista != null) rev.modo = 'preview';
  renderizarRevisao();
});

vistaRevisao.addEventListener('click', async (evento) => {
  const alvo = evento.target;
  if (alvo.closest('[data-rev-voltar-atual]')) {
    rev.versaoVista = null;
    renderizarRevisao();
    q('#seletor-versao .selecao-gatilho').focus();
  } else if (alvo.closest('[data-rev-editar-campo]')) {
    editarCampo(alvo.closest('[data-rev-editar-campo]').dataset.revEditarCampo);
  } else if (alvo.closest('[data-rev-restaurar]')) {
    const recuperado = rev.rascunhoRecuperado;
    rev.rascunhoRecuperado = null;
    rev.versaoVista = null;
    rev.rascunho = { ...structuredClone(versaoAtual().dados), ...recuperado.dados };
    rev.modo = 'editar';
    rev.alterado = true;
    preencherEdicao();
    renderizarRevisao();
    levarAte(camposEdicao.titulo);
  } else if (alvo.closest('[data-rev-descartar-recuperado]')) {
    rev.rascunhoRecuperado = null;
    armazenamento.apagar(CHAVE_RASCUNHO + rev.pautaId);
    renderizarRevisao();
    q('#titulo-revisao').focus();
  } else if (alvo.closest('[data-rev-reprocessar]')) {
    const rvAlvo = rev;
    if (rvAlvo.estado !== 'falhou') return;
    const operacao = ++rvAlvo.operacao;
    rvAlvo.estado = 'gerando';
    rvAlvo.historico.unshift({ texto: 'Reprocessamento iniciado', quem: 'Alex Moura', em: new Date() });
    renderizarRevisao();
    renderizarFila();
    await espera(1800);
    if (rvAlvo.operacao !== operacao) return;
    rvAlvo.estado = 'revisao';
    rvAlvo.erro = '';
    rvAlvo.historico.unshift({ texto: 'Texto e validação refeitos', quem: 'Apollo', em: new Date() });
    if (rev === rvAlvo) renderizarRevisao();
    renderizarFila();
    mostrarToast({ tipo: 'sucesso', titulo: 'Reprocessada', texto: 'O conteúdo voltou para a revisão com a mesma versão.', grupo: `pauta-${rvAlvo.pautaId}` });
  }
});

q('[data-rev-descartar]').addEventListener('click', () => {
  rev.rascunho = null;
  rev.alterado = false;
  rev.modo = 'preview';
  armazenamento.apagar(CHAVE_RASCUNHO + rev.pautaId);
  renderizarRevisao();
  q('#titulo-revisao').focus();
  mostrarToast({ tipo: 'info', titulo: 'Edição descartada', texto: `O conteúdo voltou à v${numeroAtual()}.`, grupo: 'edicao' });
});

q('[data-rev-salvar]').addEventListener('click', async (evento) => {
  const botao = evento.currentTarget;
  if (estaOcupado(botao)) return;
  limparErroCampo(camposEdicao.fonte, erroFonteEdicao);
  resumoErrosEdicao.hidden = true;
  const url = camposEdicao.fonte.value.trim();
  if (exigeFonte() && url && !urlValida(url)) {
    mostrarErroCampo(camposEdicao.fonte, erroFonteEdicao, 'Erro: informe o endereço completo da página, começando por http:// ou https://, sem usuário nem senha.');
    mostrarResumo(resumoErrosEdicao, 'Não foi possível salvar: 1 campo precisa de correção. Nada foi alterado.');
    camposEdicao.fonte.focus();
    return;
  }
  const rvAlvo = rev;
  const operacao = ++rvAlvo.operacao;
  marcarOcupado(botao);
  await espera(1100);
  liberar(botao);
  if (rvAlvo.operacao !== operacao) return;
  const dados = structuredClone(rvAlvo.rascunho);
  if (dados.fonte?.situacao === 'pendente') dados.fonte = classificarFonte(dados.fonte.url);
  const anterior = versaoAtual(rvAlvo).dados.fonte;
  const numero = numeroAtual(rvAlvo) + 1;
  rvAlvo.versoes.push({ numero, origem: 'edição', quem: 'Alex Moura', em: new Date(), conferida: false, dados });
  rvAlvo.rascunho = null;
  rvAlvo.alterado = false;
  rvAlvo.modo = 'preview';
  armazenamento.apagar(CHAVE_RASCUNHO + rvAlvo.pautaId);
  const itens = achados(dados, rvAlvo);
  const pendencias = itens.filter((item) => item.nivel !== 'OK');
  const mudouFonte = dados.fonte?.url !== anterior?.url;
  rvAlvo.historico.unshift(
    { texto: `Validação da v${numero}: ${pendencias.length ? `${pendencias.length} ${pendencias.length === 1 ? 'item para tratar' : 'itens para tratar'}` : 'sem pendências'}`, quem: 'Apollo', em: new Date() },
    { texto: `Edição salva (v${numero})${mudouFonte && dados.fonte ? `, fonte ${hostDe(dados.fonte.url)}` : ''}`, quem: 'Alex Moura', em: new Date() });
  pautaPorId(rvAlvo.pautaId).atualizadaEm = new Date();
  if (rev !== rvAlvo || vistaAtual !== 'revisao') {
    renderizarFila();
    mostrarToast({ tipo: 'sucesso', titulo: `v${numero} salva`, texto: `“${dados.titulo}” foi salva enquanto você navegava.`, grupo: 'edicao' });
    return;
  }
  renderizarRevisao();
  renderizarFila();
  selecionarColuna('coluna-checagem');
  levarAte(q('#titulo-validacao'));
  const situacao = dados.fonte?.situacao;
  const mensagens = {
    simulada: { tipo: 'sucesso', texto: 'A fonte de exemplo foi lida (simulação). Confira o trecho sinalizado e confirme a conferência.' },
    informada: { tipo: 'atencao', texto: 'A fonte foi salva, mas não lida nesta prévia; a aprovação continua bloqueada. Use a fonte de exemplo para simular a conferência.' },
    indisponivel: { tipo: 'atencao', texto: 'A fonte não respondeu na leitura (simulação). Informe outra página para liberar a aprovação.' },
  };
  const mensagem = (mudouFonte && mensagens[situacao]) || { tipo: 'sucesso', texto: bloqueiam(itens) ? 'Ainda há um item que bloqueia a aprovação.' : 'A validação foi refeita.' };
  mostrarToast({ tipo: mensagem.tipo, titulo: `v${numero} salva e validada`, texto: mensagem.texto, tempo: mensagem.tipo === 'atencao' ? 8000 : 5000, grupo: 'edicao' });
});

// Próxima pauta do recorte em que a pessoa estava (busca, filtros e ordem da fila), depois da atual.
// Se a atual não está no recorte (aberta pelo Início, por exemplo), segue a fila geral na ordem de prioridade.
let fimDoRecorte = null;
function proximaDoRecorte(idAtual, ordem) {
  const indice = ordem.findIndex((pauta) => pauta.id === idAtual);
  const seguintes = indice >= 0 ? ordem.slice(indice + 1) : ordem;
  return seguintes.find((pauta) => pauta.id !== idAtual && revisoes[pauta.id]?.estado === 'revisao') ?? null;
}

async function aprovar() {
  if (motivoAprovar() || estaOcupado(botaoAprovar)) return;
  const rvAlvo = rev;
  const ordemNoClique = recorteFila();
  const recorte = descricaoRecorte();
  const operacao = ++rvAlvo.operacao;
  marcarOcupado(botaoAprovar);
  await espera(900);
  liberar(botaoAprovar);
  if (rvAlvo.operacao !== operacao) return;
  rvAlvo.estado = 'aprovado';
  rvAlvo.versaoAprovada = numeroAtual(rvAlvo);
  rvAlvo.historico.unshift({ texto: `Aprovada a v${rvAlvo.versaoAprovada}`, quem: 'Alex Moura', em: new Date() });
  const pauta = pautaPorId(rvAlvo.pautaId);
  pauta.atualizadaEm = new Date();
  pauta.falhaPublicacao = null;
  sincronizarPautaRevisao(rvAlvo);
  const proxima = proximaDoRecorte(rvAlvo.pautaId, ordemNoClique);
  const texto = `“${pauta.titulo}” v${rvAlvo.versaoAprovada}. ${proxima ? `Próxima${recorte ? ' do recorte' : ''}: “${proxima.titulo}”.` : `Não há outra pauta para revisar${recorte ? ' neste recorte' : ''}.`} Publicar continua como ação separada.`;
  renderizarFila();
  // Se a pessoa saiu da revisão durante a espera, a aprovação vale, mas a tela não muda sozinha.
  if (rev !== rvAlvo || vistaAtual !== 'revisao') {
    mostrarToast({ tipo: 'sucesso', titulo: 'Aprovada', texto, grupo: 'aprovacao' });
    return;
  }
  mostrarToast({ tipo: 'sucesso', titulo: 'Aprovada', texto, grupo: 'aprovacao' });
  if (proxima) abrirRevisao(proxima.id);
  else {
    fimDoRecorte = recorte;
    irParaVista('fim-revisao');
    levarAoPainel();
  }
}

botaoAprovar.addEventListener('click', aprovar);
q('[data-rev-publicar]').addEventListener('click', () => abrirPublicar(rev.pautaId));
for (const botao of vistaRevisao.querySelectorAll('[data-rev-criar-midia]')) botao.addEventListener('click', () => abrirMidia(rev.pautaId, { criar: true }));

/* Regenerar: cada parte muda o que o texto anuncia; parte sem variante aparece como exemplo indisponível. */
const dialogoRegenerar = document.querySelector('#dialogo-regenerar');
const ROTULOS_PARTE = { TITULO: 'título', SEO: 'SEO', ARTIGO: 'artigo completo', IMAGEM: 'imagem' };
let parteRegenerar = null;

function abrirRegenerar(parte, origem) {
  parteRegenerar = parte;
  dialogoRegenerar.querySelector('#titulo-regenerar').textContent = `Regenerar: ${ROTULOS_PARTE[parteRegenerar]}`;
  dialogoRegenerar.querySelector('#orientacao-regenerar').value = '';
  prepararPromptImagem(parte);
  abrirDialogo(dialogoRegenerar, origem);
}

for (const item of document.querySelectorAll('[data-regenerar]')) {
  item.addEventListener('click', () => {
    if (item.getAttribute('aria-disabled') === 'true') return;
    abrirRegenerar(item.dataset.regenerar, item);
  });
}

/* "Mais ações": no painel estreito, Rejeitar, Regenerar e o "Aprovar e próximo" secundário saem da barra fixa e
   ficam neste menu; a barra mostra só o motivo e a ação que resolve o bloqueio (ou a aprovação). */
const menuMaisAcoes = q('.mais-acoes-revisao');
const botaoMaisAcoes = q('#botao-mais-acoes');
function sincronizarMaisAcoes(grupo, temResolver, motivo) {
  const podeRegenerar = editavel() && pode('regenerar');
  const podeRejeitar = !q('[data-rev-rejeitar]').hidden;
  const itemAprovar = menuMaisAcoes.querySelector('[data-mais="aprovar"]');
  itemAprovar.hidden = !temResolver;
  itemAprovar.setAttribute('aria-disabled', String(Boolean(motivo)));
  itemAprovar.textContent = motivo ? `Aprovar e próximo (indisponível: ${motivo.replace(/\.$/, '')})` : 'Aprovar e próximo';
  menuMaisAcoes.querySelector('[data-mais-separador]').hidden = !temResolver || !(podeRegenerar || podeRejeitar);
  menuMaisAcoes.querySelector('[data-mais-grupo]').hidden = !podeRegenerar;
  for (const item of menuMaisAcoes.querySelectorAll('[data-mais="regenerar"]')) {
    item.hidden = !podeRegenerar;
    const semVariante = item.dataset.parte === 'IMAGEM' && rev.imagens.length < 2;
    item.setAttribute('aria-disabled', String(semVariante));
  }
  const rejeitar = menuMaisAcoes.querySelector('[data-mais="rejeitar"]');
  rejeitar.hidden = !podeRejeitar;
  rejeitar.previousElementSibling.hidden = !podeRejeitar || !podeRegenerar;
  menuMaisAcoes.hidden = grupo !== 'revisao' || !(podeRegenerar || podeRejeitar || temResolver);
}

menuMaisAcoes.addEventListener('click', (evento) => {
  const item = evento.target.closest('[data-mais]');
  if (!item || item.getAttribute('aria-disabled') === 'true') return;
  if (item.dataset.mais === 'aprovar') aprovar();
  else if (item.dataset.mais === 'regenerar') abrirRegenerar(item.dataset.parte, botaoMaisAcoes);
  else abrirRejeitar(botaoMaisAcoes);
});

dialogoRegenerar.querySelector('form').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const rvAlvo = rev;
  if (rvAlvo.estado !== 'revisao') return;
  const parte = parteRegenerar;
  const orientacao = dialogoRegenerar.querySelector('#orientacao-regenerar').value.trim();
  const promptImagem = lerPromptImagem(parte);
  if (promptImagem === null) return;
  dialogoRegenerar.close('confirmar');
  const operacao = ++rvAlvo.operacao;
  rvAlvo.estado = 'gerando';
  renderizarRevisao();
  renderizarFila();
  await espera(1500);
  if (rvAlvo.operacao !== operacao) return;
  const base = versaoAtual(rvAlvo).dados;
  const dados = structuredClone(base);
  let mudou = '';
  if (parte === 'TITULO') {
    dados.titulo = rvAlvo.titulos.find((titulo) => titulo !== base.titulo) ?? base.titulo;
    mudou = `título: “${dados.titulo}”`;
  } else if (parte === 'SEO') {
    dados.meta = rvAlvo.pautaId === 'revisao-preventiva' ? META_CURTA
      : rvAlvo.pautaId === 'doacao-sangue' ? 'Quem pode doar sangue, idade e peso mínimos, como se preparar e os cuidados depois da coleta.'
        : `${base.meta.slice(0, 140).replace(/\s\S*$/, '')}.`;
    dados.tituloSeo = base.tituloSeo.length > 50 ? base.tituloSeo.slice(0, 50).replace(/\s\S*$/, '') : `${base.tituloSeo}: guia`;
    mudou = `SEO: meta descrição com ${dados.meta.length} caracteres`;
  } else if (parte === 'ARTIGO') {
    const extra = !['revisao-preventiva', 'doacao-sangue'].includes(rvAlvo.pautaId);
    const inicial = rvAlvo.pautaId === 'revisao-preventiva' ? ARTIGO_INICIAL : extra ? versaoDe(rvAlvo, 1).dados.artigo : ARTIGO_DOACAO;
    const alternativo = rvAlvo.pautaId === 'revisao-preventiva' ? ARTIGO_REGENERADO
      : extra ? `<p>${base.resumo}</p><h6>Passo a passo</h6><p>O artigo foi reescrito em passos curtos, com o essencial no começo. Texto de demonstração.</p>` : ARTIGO_DOACAO_REGENERADO;
    dados.artigo = base.artigo === alternativo ? inicial : alternativo;
    dados.resumo = base.artigo === alternativo ? base.resumo : `${base.resumo.replace(/\.$/, '')}, em uma versão mais curta.`;
    mudou = 'artigo reescrito com nova divisão de seções';
  } else {
    aplicarPromptImagem(rvAlvo, dados, promptImagem);
    dados.imagem = rvAlvo.imagens.find((imagem) => imagem !== base.imagem) ?? rvAlvo.imagens[0];
    dados.alt = IMAGENS[dados.imagem];
    mudou = `imagem: ${dados.alt.toLowerCase()}`;
  }
  const numero = numeroAtual(rvAlvo) + 1;
  rvAlvo.versoes.push({ numero, origem: `${ROTULOS_PARTE[parte]} regenerado${orientacao ? ' com orientação' : ''}`, quem: 'Alex Moura', em: new Date(), conferida: false, dados });
  rvAlvo.geracoes.unshift({ parte: ROTULOS_PARTE[parte].replace(/^./, (letra) => letra.toUpperCase()), modelo: parte === 'IMAGEM' ? 'modelo de imagem' : 'modelo de texto', custo: parte === 'ARTIGO' ? 0.029 : parte === 'IMAGEM' ? 0.007 : 0.002 });
  rvAlvo.historico.unshift({ texto: `${ROTULOS_PARTE[parte].replace(/^./, (letra) => letra.toUpperCase())} regenerado (v${numero})${orientacao ? `, orientação: “${orientacao}”` : ''}`, quem: 'Alex Moura', em: new Date() });
  rvAlvo.estado = 'revisao';
  pautaPorId(rvAlvo.pautaId).atualizadaEm = new Date();
  renderizarFila();
  if (rev === rvAlvo && vistaAtual === 'revisao') {
    renderizarRevisao();
    q('#titulo-revisao').focus();
  }
  mostrarToast({ tipo: 'sucesso', titulo: `Nova versão v${numero}`, texto: `Mudou o ${mudou}. As outras partes continuam iguais; a conferência precisa ser refeita.`, grupo: 'regenerar' });
});

/* ===== Prompt da imagem (issue #65) =====
   Em "Regenerar: imagem", o editor vê o prompt que vai ao modelo de imagem e pode editar antes de gerar; a
   orientação continua somada ao final. Versão sem prompt (artigo importado do blog) ou com prompt curto: o
   campo vem vazio e, ao gerar, o Apollo cria o prompt a partir do título, do resumo e do começo do texto,
   numa chamada curta de texto com custo registrado. Mesmo mínimo da aplicação (MINIMO_PROMPT_VISUAL). */
const MINIMO_PROMPT_IMAGEM = 20;
const blocoPromptImagem = dialogoRegenerar.querySelector('[data-regenerar-prompt]');
const campoPromptImagem = blocoPromptImagem.querySelector('#prompt-regenerar');
const ajudaPromptImagem = blocoPromptImagem.querySelector('#ajuda-prompt-regenerar');
const erroPromptImagem = blocoPromptImagem.querySelector('#erro-prompt-regenerar');
// A ajuda segue o prompt que a versão já tem, não só o campo: com prompt na versão, apagar o campo usa o prompt atual.
const AJUDA_PROMPT_IMAGEM = {
  preenchido: 'É o texto que o modelo de imagem recebe. Ajuste se a imagem não combinar com o artigo; a orientação abaixo é somada ao final.',
  apagado: 'Campo vazio: o Apollo usa o prompt atual da versão.',
  semPrompt: 'Esta versão ainda não tem prompt da imagem. Deixe vazio e o Apollo cria um a partir do título, do resumo e do começo do texto antes de gerar, ou escreva o seu.',
};
let promptImagemOriginal = '';

function promptDaVersao(dados) {
  const prompt = (dados.promptVisual ?? '').trim();
  return prompt.length >= MINIMO_PROMPT_IMAGEM ? prompt : '';
}

function atualizarAjudaPromptImagem() {
  if (!promptImagemOriginal) ajudaPromptImagem.textContent = AJUDA_PROMPT_IMAGEM.semPrompt;
  else ajudaPromptImagem.textContent = campoPromptImagem.value.trim() ? AJUDA_PROMPT_IMAGEM.preenchido : AJUDA_PROMPT_IMAGEM.apagado;
}

function prepararPromptImagem(parte) {
  blocoPromptImagem.hidden = parte !== 'IMAGEM';
  limparErroCampo(campoPromptImagem, erroPromptImagem);
  promptImagemOriginal = parte === 'IMAGEM' ? promptDaVersao(versaoAtual().dados) : '';
  campoPromptImagem.value = promptImagemOriginal;
  atualizarAjudaPromptImagem();
}

campoPromptImagem.addEventListener('input', () => {
  limparErroCampo(campoPromptImagem, erroPromptImagem);
  atualizarAjudaPromptImagem();
});

// Alteração não salva, como no painel: a orientação escrita ou o prompt diferente do da versão. Registrado depois
// da marcação genérica dos diálogos (qualquer digitação), para que voltar ao prompt original não peça descarte.
for (const tipo of ['input', 'change']) {
  dialogoRegenerar.querySelector('form').addEventListener(tipo, () => {
    dialogoRegenerar.alterado = Boolean(dialogoRegenerar.querySelector('#orientacao-regenerar').value.trim())
      || (parteRegenerar === 'IMAGEM' && campoPromptImagem.value.trim() !== promptImagemOriginal);
  });
}

/** Prompt editado ('' para o Apollo criar); null quando está curto: mostra o erro e devolve o foco. */
function lerPromptImagem(parte) {
  if (parte !== 'IMAGEM') return '';
  const prompt = campoPromptImagem.value.trim();
  if (prompt && prompt.length < MINIMO_PROMPT_IMAGEM) {
    mostrarErroCampo(campoPromptImagem, erroPromptImagem, `Erro: escreva pelo menos ${MINIMO_PROMPT_IMAGEM} caracteres no prompt da imagem, ou deixe vazio para o Apollo criar a partir do texto.`);
    campoPromptImagem.focus();
    return null;
  }
  return prompt;
}

/** Como o executor: usa o prompt editado; sem prompt na versão, cria a partir do texto e registra a geração. */
function aplicarPromptImagem(rvAlvo, dados, prompt) {
  if (prompt) {
    dados.promptVisual = prompt;
    return;
  }
  if (promptDaVersao(dados)) return;
  const contexto = textoSimples(dados.resumo).split(/(?<=[.!?])\s+/)[0];
  dados.promptVisual = `Editorial photograph, realistic, natural light, no text, no letters, no logos, no identifiable faces. Article: ${dados.titulo}. Context: ${contexto}`;
  rvAlvo.geracoes.unshift({ parte: 'Prompt da imagem', modelo: 'modelo de texto', custo: 0.001 });
  rvAlvo.historico.unshift({ texto: 'Prompt da imagem criado a partir do texto', quem: 'Apollo', em: new Date() });
}

function textoSimples(texto) {
  return String(texto ?? '').replace(/\s+/g, ' ').trim();
}

/* Rejeitar: confirmação destrutiva com motivo obrigatório. */
const dialogoRejeitar = document.querySelector('#dialogo-rejeitar');
const campoMotivo = dialogoRejeitar.querySelector('#motivo-rejeicao');
const erroMotivo = dialogoRejeitar.querySelector('#erro-motivo-rejeicao');

function abrirRejeitar(origem) {
  campoMotivo.value = '';
  limparErroCampo(campoMotivo, erroMotivo);
  abrirDialogo(dialogoRejeitar, origem);
}
q('[data-rev-rejeitar]').addEventListener('click', (evento) => abrirRejeitar(evento.currentTarget));
campoMotivo.addEventListener('input', () => limparErroCampo(campoMotivo, erroMotivo));

dialogoRejeitar.querySelector('form').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const botao = evento.submitter;
  if (estaOcupado(botao)) return;
  if (campoMotivo.value.trim().length < 3) {
    mostrarErroCampo(campoMotivo, erroMotivo, 'Erro: escreva o motivo, com pelo menos 3 caracteres.');
    campoMotivo.focus();
    return;
  }
  const rvAlvo = rev;
  marcarOcupado(botao);
  await espera(800);
  liberar(botao);
  dialogoRejeitar.close('rejeitado');
  rvAlvo.operacao += 1;
  rvAlvo.estado = 'rejeitado';
  rvAlvo.motivoRejeicao = campoMotivo.value.trim();
  rvAlvo.historico.unshift({ texto: `Rejeitada: ${rvAlvo.motivoRejeicao}`, quem: 'Alex Moura', em: new Date() });
  pautaPorId(rvAlvo.pautaId).atualizadaEm = new Date();
  renderizarRevisao();
  renderizarFila();
  q('#titulo-revisao').focus();
  mostrarToast({ tipo: 'sucesso', titulo: 'Conteúdo rejeitado', texto: 'O motivo ficou no histórico. Use “Estado da revisão” nos controles da prévia para voltar ao exemplo.', grupo: 'rejeitar' });
});

/* Controle da prévia: estado da revisão (em revisão, gerando ou falhou). */
function sincronizarControleRevisao() {
  for (const opcao of document.querySelectorAll('input[name="estado-revisao"]')) opcao.checked = opcao.value === rev.estado;
}

for (const opcao of document.querySelectorAll('input[name="estado-revisao"]')) {
  opcao.addEventListener('change', () => {
    if (rev.alterado) {
      sincronizarControleRevisao();
      mostrarToast({ tipo: 'atencao', titulo: 'Edição em andamento', texto: 'Salve ou descarte a edição antes de trocar o estado da revisão.', tempo: 8000, grupo: 'versao' });
      return;
    }
    rev.operacao += 1;
    rev.modo = 'preview';
    rev.versaoVista = null;
    rev.estado = opcao.value;
    rev.erro = opcao.value === 'falhou' ? 'o serviço de geração não respondeu a tempo' : '';
    rev.versaoAprovada = null;
    rev.publicacoes = [];
    renderizarRevisao();
    renderizarFila();
  });
}

/* Atalhos da revisão, só com o foco dentro da revisão: E edita; Ctrl ou ⌘ + Enter aprova (nunca uma tecla sozinha). */
document.addEventListener('keydown', (evento) => {
  if (vistaAtual !== 'revisao' || document.querySelector('dialog[open]') || evento.defaultPrevented) return;
  const ativo = document.activeElement;
  if (!vistaRevisao.contains(ativo)) return;
  const emTexto = ativo.matches?.('input, textarea, select, [contenteditable="true"]');
  if ((evento.ctrlKey || evento.metaKey) && evento.key === 'Enter' && !emTexto) {
    evento.preventDefault();
    aprovar();
  } else if (!emTexto && !evento.ctrlKey && !evento.metaKey && !evento.altKey && evento.key.toLowerCase() === 'e' && editavel() && !ativo.matches?.('[role="tab"], [role="option"], [role^="menuitem"]')) {
    evento.preventDefault();
    editarCampo('titulo');
  }
});

/* Abas da revisão só existem com o painel estreito; largo, as três colunas aparecem lado a lado. */
const areaPrincipal = painelEditorial.querySelector('.area-principal');
new ResizeObserver(() => {
  const emAbas = areaPrincipal.clientWidth < 56 * 16;
  for (const coluna of colunasRevisao.querySelectorAll('.coluna')) {
    const aba = q(`[aria-controls="${coluna.id}"]`);
    if (emAbas) {
      coluna.setAttribute('role', 'tabpanel');
      coluna.setAttribute('aria-labelledby', aba.id);
    } else {
      coluna.removeAttribute('role');
      coluna.setAttribute('aria-labelledby', coluna.querySelector('.titulo-coluna').id);
    }
  }
  medirCabecalhoRevisao();
}).observe(areaPrincipal);

/* Rascunho: guardado neste navegador ao editar e oferecido de volta depois de recarregar a página. */
for (const rv of Object.values(revisoes)) {
  const salvo = armazenamento.ler(CHAVE_RASCUNHO + rv.pautaId);
  if (salvo?.dados && salvo.salvoEm) rv.rascunhoRecuperado = salvo;
}
window.addEventListener('beforeunload', (evento) => {
  // Sem armazenamento, a edição não pode ser recuperada: o navegador pede confirmação ao sair.
  const perderia = (!armazenamento.disponivel && Object.values(revisoes).some((rv) => rv.alterado)) || (dialogoNovaPauta.open && dialogoNovaPauta.alterado);
  if (perderia) {
    evento.preventDefault();
    evento.returnValue = '';
  }
});

/* ===== Fim da fila de revisão ===== */
function renderizarFimRevisao() {
  const restantesGerais = pautas.filter((pauta) => revisoes[pauta.id]?.estado === 'revisao').length;
  const vistaFim = document.querySelector('#vista-fim-revisao');
  vistaFim.querySelector('[data-fim-titulo]').textContent = fimDoRecorte ? 'Fim do recorte' : 'Nenhuma outra pauta para revisar';
  vistaFim.querySelector('[data-fim-orientacao]').textContent = fimDoRecorte
    ? `Não há outra pauta para revisar com ${fimDoRecorte}. ${restantesGerais ? `Na fila geral, ${restantesGerais} ${restantesGerais === 1 ? 'pauta aguarda' : 'pautas aguardam'} revisão.` : 'A fila geral também não tem revisões pendentes.'} Publicar é uma ação separada.`
    : 'A fila de revisão terminou. Publicar é uma ação separada, feita em cada pauta aprovada.';
  vistaFim.querySelector('[data-fim-fila-geral]').hidden = !(fimDoRecorte && restantesGerais);
  vistaFim.querySelector('[data-fim-voltar]').textContent = fimDoRecorte ? 'Voltar para a fila filtrada' : 'Voltar para a fila';
  const aprovadas = pautas.filter((pauta) => pauta.estado === 'aprovada');
  document.querySelector('[data-fim-resumo]').textContent = aprovadas.length
    ? `${aprovadas.length} ${aprovadas.length === 1 ? 'pauta aprovada aguarda' : 'pautas aprovadas aguardam'} publicação.`
    : 'Nenhuma pauta aprovada aguarda publicação.';
  document.querySelector('[data-fim-aprovadas]').replaceChildren(...aprovadas.map((pauta) => {
    const aprovada = dadosAprovados(pauta);
    return el('li', {}, el('span', {}, `${pauta.titulo} · v${aprovada.numero} · ${pauta.site} `),
      pode('publicar')
        ? el('button', { type: 'button', class: 'link-acao', 'data-publicar-pauta': pauta.id, 'aria-label': `Publicar a v${aprovada.numero}: ${pauta.titulo}` }, `Publicar a v${aprovada.numero}`)
        : el('span', { class: 'nota' }, 'Publicação feita por editor ou administrador.'));
  }));
}

document.querySelector('[data-fim-voltar]').addEventListener('click', () => {
  fimDoRecorte = null;
  irParaVista('fila');
});
document.querySelector('[data-fim-fila-geral]').addEventListener('click', () => {
  fimDoRecorte = null;
  limparFiltros({ busca: true });
  irParaVista('fila');
});

/* ===== Publicar: lê a versão aprovada; envio, demora, busca do resultado, falha, nova tentativa, sucesso e exportação ===== */
const vistaPublicar = document.querySelector('#vista-publicar');
const dialogoPublicar = document.querySelector('#dialogo-publicar');
const botaoConfirmarPublicar = dialogoPublicar.querySelector('[data-confirmar-publicar]');
let pautaPublicar = null;

function publicacaoDe(pauta) {
  pauta.publicacao ??= { estado: pauta.estado === 'publicada' ? 'publicada' : 'pronta', tentativas: 0, exportacao: false };
  return pauta.publicacao;
}

function dadosDePublicacao(pauta) {
  const aprovada = dadosAprovados(pauta);
  const site = siteDe(pauta.site);
  return {
    aprovada,
    site,
    endereco: `https://${site.host}/${aprovada.dados.slug}`,
    linhas: [
      ['Versão aprovada', `v${aprovada.numero} · ${aprovada.dados.titulo}`],
      ['Destino', `${site.nome} (${site.host})`],
      ['Endereço previsto', el('span', { class: 'mono' }, `https://${site.host}/${aprovada.dados.slug}`)],
      ['SEO', site.seo],
      ['Título SEO', aprovada.dados.tituloSeo],
      ['Meta descrição', aprovada.dados.meta],
      ['Status no site', 'Publicado imediatamente'],
    ],
  };
}

function abrirPublicar(id) {
  const pauta = pautaPorId(id);
  if (!pauta || !dadosAprovados(pauta)) return;
  if (!pode('publicar')) {
    mostrarToast({ tipo: 'atencao', titulo: `Indisponível para ${ROTULOS_PAPEL[papel]}`, texto: 'A publicação é feita por editor ou administrador.', tempo: 8000, grupo: 'papel' });
    return;
  }
  pautaPublicar = id;
  posicaoFila.pautaId = id;
  irParaVista('publicar');
  levarAoPainel();
}

function renderizarPublicar() {
  const pauta = pautaPorId(pautaPublicar);
  if (!pauta) return;
  const publicacao = publicacaoDe(pauta);
  const { linhas, endereco, aprovada } = dadosDePublicacao(pauta);
  vistaPublicar.querySelector('[data-pub-resumo]').replaceChildren(
    ...linhas.map(([rotulo, valor]) => el('div', {}, el('dt', {}, rotulo), el('dd', {}, valor))),
    el('div', {}, el('dt', {}, 'Estado atual'), el('dd', {}, etiquetaEstado(pauta.estado))));
  vistaPublicar.querySelector('[data-voltar-revisao]').hidden = !revisoes[pauta.id];

  const mensagens = [];
  const acoes = [];
  if (publicacao.estado === 'enviando' || publicacao.estado === 'demorando') {
    if (publicacao.estado === 'demorando') {
      mensagens.push(aviso('atencao', criarIcone('i-atencao'), el('strong', {}, 'O envio está demorando.'), ' O site ainda não respondeu. Você pode sair desta tela; “Buscar resultado” consulta o envio sem reenviar nada.'));
    }
    acoes.push(el('span', { class: 'status-envio', role: 'status' }, criarIcone('i-carregando', 'giro'), 'Enviando ao WordPress…'));
    acoes.push(el('button', { type: 'button', class: 'botao secundario', 'data-buscar-resultado': '' }, 'Buscar resultado'));
  } else if (publicacao.estado === 'publicada') {
    mensagens.push(aviso('sucesso', criarIcone('i-sucesso'), el('strong', {}, 'Publicada:'), ` v${aprovada.numero} em ${pauta.endereco ?? endereco}. Endereço fictício nesta prévia.`));
    acoes.push(el('span', { class: 'com-motivo' },
      el('button', { type: 'button', class: 'botao secundario', 'aria-disabled': 'true', 'aria-describedby': 'motivo-abrir-site' }, 'Abrir no site', criarIcone('i-externo')),
      el('span', { class: 'motivo', id: 'motivo-abrir-site' }, 'Endereço fictício nesta prévia.')));
    acoes.push(el('button', { type: 'button', class: 'botao primario', 'data-ir-vista': 'fila' }, 'Voltar para a fila'));
  } else {
    if (publicacao.estado === 'falhou') {
      mensagens.push(aviso('erro', criarIcone('i-erro'), el('strong', {}, 'A publicação falhou:'), ' o site não confirmou o envio (simulação). Nada foi duplicado: repetir reenvia o mesmo pedido, e o WordPress devolve o resultado se já tiver criado o artigo.'));
    }
    if (!siteDe(pauta.site).conectado) mensagens.push(aviso('erro', criarIcone('i-erro'), el('strong', {}, 'Site sem conexão:'), ' peça a um administrador para parear o site.'));
    acoes.push(el('a', { class: 'botao terciario', href: '#vista-revisao', 'data-voltar-revisao-acao': '' }, 'Cancelar'));
    acoes.push(el('button', { type: 'button', class: 'botao primario', 'data-publicar-agora': '' }, publicacao.estado === 'falhou' ? 'Tentar publicar de novo' : 'Publicar agora'));
  }
  vistaPublicar.querySelector('[data-pub-mensagens]').replaceChildren(...mensagens);
  vistaPublicar.querySelector('[data-pub-acoes]').replaceChildren(...acoes);
  renderizarExportacao(pauta);
}

function renderizarExportacao(pauta) {
  const publicacao = publicacaoDe(pauta);
  const { aprovada } = dadosDePublicacao(pauta);
  vistaPublicar.querySelector('[data-exp-resumo]').textContent = `${aprovada.dados.titulo} · v${aprovada.numero}. Para sites cadastrados como “Outro” e artigos importados, exportar é a ação principal.`;
  const acoes = vistaPublicar.querySelector('[data-exp-acoes]');
  if (!publicacao.exportacao) {
    acoes.replaceChildren(el('button', { type: 'button', class: 'botao secundario', 'data-preparar-exportacao': '' }, 'Preparar exportação'));
    return;
  }
  acoes.replaceChildren(
    el('button', { type: 'button', class: 'botao secundario', 'data-exportar': 'html' }, criarIcone('i-copiar'), 'Copiar HTML'),
    el('button', { type: 'button', class: 'botao secundario', 'data-exportar': 'texto' }, criarIcone('i-copiar'), 'Copiar texto'),
    el('button', { type: 'button', class: 'botao secundario', 'data-exportar': 'seo' }, criarIcone('i-copiar'), 'Copiar SEO'),
    el('span', { class: 'com-motivo' },
      el('button', { type: 'button', class: 'botao secundario', 'aria-disabled': 'true', 'aria-describedby': 'motivo-baixar-imagem' }, 'Baixar imagem'),
      el('span', { class: 'motivo', id: 'motivo-baixar-imagem' }, 'Imagem de demonstração: o download não é simulado.')));
}

async function enviarPublicacao(pauta) {
  const publicacao = publicacaoDe(pauta);
  if (publicacao.estado === 'enviando' || publicacao.estado === 'demorando') return;
  const resultado = document.querySelector('input[name="resultado-publicacao"]:checked')?.value ?? 'sucesso';
  publicacao.estado = 'enviando';
  publicacao.tentativas += 1;
  pauta.estado = 'publicando';
  pauta.falhaPublicacao = null;
  pauta.atualizadaEm = new Date();
  atualizarPublicacao(pauta);
  await espera(1400);
  if (resultado === 'demora') {
    publicacao.estado = 'demorando';
    atualizarPublicacao(pauta);
    return;
  }
  concluirPublicacao(pauta, resultado);
}

function concluirPublicacao(pauta, resultado) {
  const publicacao = publicacaoDe(pauta);
  const { aprovada, endereco } = dadosDePublicacao(pauta);
  const rv = revisoes[pauta.id];
  pauta.atualizadaEm = new Date();
  if (resultado === 'falha') {
    publicacao.estado = 'falhou';
    pauta.estado = 'aprovada';
    pauta.falhaPublicacao = 'o site não confirmou o envio';
    rv?.historico.unshift({ texto: `Publicação da v${aprovada.numero} falhou (tentativa ${publicacao.tentativas}); nada foi duplicado`, quem: 'Apollo', em: new Date() });
    atualizarPublicacao(pauta);
    mostrarToast({ tipo: 'atencao', titulo: 'Publicação não concluída', texto: `“${pauta.titulo}”: veja o motivo na tela de publicação e tente de novo.`, tempo: 8000, grupo: `publicar-${pauta.id}` });
    return;
  }
  publicacao.estado = 'publicada';
  pauta.estado = 'publicada';
  pauta.endereco = endereco;
  if (rv) {
    rv.estado = 'publicado';
    rv.publicacoes.unshift({ versao: aprovada.numero, endereco });
    rv.historico.unshift({ texto: `Publicada a v${aprovada.numero} em ${endereco}`, quem: 'Alex Moura', em: new Date() });
  }
  atualizarPublicacao(pauta);
  mostrarToast({ tipo: 'sucesso', titulo: 'Publicada', texto: `“${pauta.titulo}” v${aprovada.numero} está em ${endereco}. Endereço fictício nesta prévia.`, grupo: `publicar-${pauta.id}` });
}

// Atualiza a tela que estiver aberta; a fila e a revisão refletem o estado mesmo que a pessoa tenha navegado.
function atualizarPublicacao(pauta) {
  renderizarFila();
  if (vistaAtual === 'publicar' && pautaPublicar === pauta.id) {
    const tinhaFoco = vistaPublicar.contains(document.activeElement);
    renderizarPublicar();
    if (tinhaFoco) (vistaPublicar.querySelector('[data-pub-acoes] .primario') ?? vistaPublicar.querySelector('[data-pub-acoes] .botao:not([aria-disabled="true"])') ?? vistaPublicar.querySelector('h3')).focus();
  }
  if (vistaAtual === 'revisao' && rev.pautaId === pauta.id) renderizarRevisao();
}

vistaPublicar.addEventListener('click', async (evento) => {
  const pauta = pautaPorId(pautaPublicar);
  if (!pauta) return;
  if (evento.target.closest('[data-voltar-revisao], [data-voltar-revisao-acao]')) {
    evento.preventDefault();
    if (revisoes[pauta.id]) abrirRevisao(pauta.id);
    else irParaVista('fila');
  } else if (evento.target.closest('[data-publicar-agora]')) {
    // Confirmação: site e domínio em destaque, versão exata e quando entra no ar. O SEO completo ficou na tela anterior.
    const { aprovada, site, endereco } = dadosDePublicacao(pauta);
    const publicacao = publicacaoDe(pauta);
    dialogoPublicar.querySelector('#titulo-publicar').textContent = publicacao.estado === 'falhou' ? `Tentar publicar a v${aprovada.numero} de novo?` : `Publicar a v${aprovada.numero}?`;
    dialogoPublicar.querySelector('[data-publicar-descricao]').textContent = `“${aprovada.dados.titulo}” vai para o site abaixo.`;
    dialogoPublicar.querySelector('[data-publicar-site]').textContent = site.nome;
    dialogoPublicar.querySelector('[data-publicar-dominio]').textContent = site.host;
    dialogoPublicar.querySelector('[data-publicar-dados]').replaceChildren(
      el('div', {}, el('dt', {}, 'Versão'), el('dd', {}, el('strong', {}, `v${aprovada.numero}`), ` · aprovada · ${aprovada.dados.titulo}`)),
      el('div', {}, el('dt', {}, 'Entra no ar'), el('dd', {}, el('strong', {}, 'Assim que o WordPress confirmar'), ', com o status Publicado. Não há agendamento.')),
      el('div', {}, el('dt', {}, 'Endereço'), el('dd', { class: 'mono' }, endereco)));
    abrirDialogo(dialogoPublicar, evento.target.closest('[data-publicar-agora]'));
  } else if (evento.target.closest('[data-buscar-resultado]')) {
    const botao = evento.target.closest('[data-buscar-resultado]');
    if (estaOcupado(botao)) return;
    const publicacao = publicacaoDe(pauta);
    marcarOcupado(botao);
    await espera(800);
    if (botao.isConnected) liberar(botao);
    if (publicacao.estado === 'demorando') concluirPublicacao(pauta, 'sucesso');
    else if (publicacao.estado === 'enviando') mostrarToast({ tipo: 'info', titulo: 'Envio em andamento', texto: 'O site ainda não respondeu. Nada foi reenviado.', grupo: `publicar-${pauta.id}` });
  } else if (evento.target.closest('[data-preparar-exportacao]')) {
    const botao = evento.target.closest('[data-preparar-exportacao]');
    if (estaOcupado(botao)) return;
    marcarOcupado(botao);
    await espera(700);
    publicacaoDe(pauta).exportacao = true;
    renderizarExportacao(pauta);
    vistaPublicar.querySelector('[data-exportar="html"]').focus();
  } else if (evento.target.closest('[data-exportar]')) {
    const tipo = evento.target.closest('[data-exportar]').dataset.exportar;
    const { aprovada } = dadosDePublicacao(pauta);
    const dados = aprovada.dados;
    const conteudo = {
      html: `<h1>${dados.titulo}</h1>\n<p>${dados.resumo}</p>\n${dados.artigo.trim()}`,
      texto: `${dados.titulo}\n\n${dados.resumo}\n\n${Object.assign(document.createElement('div'), { innerHTML: dados.artigo }).textContent.trim()}`,
      seo: `Título SEO: ${dados.tituloSeo}\nMeta descrição: ${dados.meta}\nSlug: ${dados.slug}\nPalavra-chave: ${dados.palavra}`,
    }[tipo];
    const status = vistaPublicar.querySelector('[data-exp-status]');
    const rotulos = { html: 'HTML', texto: 'Texto', seo: 'SEO' };
    status.textContent = await copiarTexto(conteudo)
      ? `${rotulos[tipo]} da v${aprovada.numero} copiado para a área de transferência.`
      : `Não foi possível copiar: o navegador bloqueou a área de transferência. O conteúdo da v${aprovada.numero} continua disponível nesta tela.`;
  }
});

botaoConfirmarPublicar.addEventListener('click', async () => {
  const pauta = pautaPorId(pautaPublicar);
  if (estaOcupado(botaoConfirmarPublicar) || !pauta) return;
  marcarOcupado(botaoConfirmarPublicar);
  await espera(400);
  liberar(botaoConfirmarPublicar);
  dialogoPublicar.close('confirmado');
  enviarPublicacao(pauta);
  // O botão de origem foi recriado pelo envio: o foco vai para "Buscar resultado".
  vistaPublicar.querySelector('[data-buscar-resultado]')?.focus();
});

/* ===== Nova pauta em diálogo (issue #132, 02_DESIGN §8.3): modos e limites do código atual
   (dialogo-nova-pauta.ts e CriarPautasEntrada). Aberto pelo botão da Fila editorial; o endereço antigo
   (vista "nova-pauta") abre a fila com o diálogo. Fechar com algo digitado ou escolhido pede o descarte
   (marcação genérica dos diálogos com data-confirma-descarte). ===== */
const dialogoNovaPauta = document.querySelector('#dialogo-nova-pauta');
const corpoNovaPauta = dialogoNovaPauta.querySelector('[data-corpo-nova-pauta]');
const resultadoNovaPauta = dialogoNovaPauta.querySelector('[data-resultado-pauta]');
const acoesFormularioPauta = dialogoNovaPauta.querySelector('.acoes-dialogo > .acoes-padrao');
const acoesResultadoPauta = dialogoNovaPauta.querySelector('[data-acoes-resultado-pauta]');
const formularioPauta = document.querySelector('#formulario-pauta');
const selecaoSitePauta = document.querySelector('#selecao-site-pauta');
const campoSitePauta = document.querySelector('#site-pauta');
const erroSitePauta = document.querySelector('#erro-site-pauta');
const resumoPauta = document.querySelector('#erros-pauta');
const botaoCriar = formularioPauta.querySelector('[data-criar-pauta]');
const camposPauta = {
  urls: document.querySelector('#pauta-urls'),
  tituloFonte: document.querySelector('#pauta-titulo-fonte'),
  texto: document.querySelector('#pauta-texto'),
  referencia: document.querySelector('#pauta-referencia'),
  temas: document.querySelector('#pauta-temas'),
  orientacoes: document.querySelector('#pauta-orientacoes'),
};
const errosPauta = {
  urls: document.querySelector('#erro-pauta-urls'),
  tituloFonte: document.querySelector('#erro-pauta-titulo-fonte'),
  texto: document.querySelector('#erro-pauta-texto'),
  temas: document.querySelector('#erro-pauta-temas'),
};
// Artigos do blog por site (GET /articles do plugin). Site sem WordPress pareado: a importação pede URLs, como no código.
const ARTIGOS_BLOG = {
  'Oficina em Dia': [
    { id: 101, titulo: 'Quando trocar as palhetas do limpador', importado: false },
    { id: 102, titulo: 'Bateria do carro: sinais de que está no fim', importado: true },
    { id: 103, titulo: 'Como ler as luzes do painel', importado: true },
    { id: 104, titulo: 'Ar-condicionado do carro: limpeza e filtro', importado: false },
    { id: 105, titulo: 'Rodízio de pneus: por que e quando fazer', importado: false },
  ],
  [BEM_COMUM]: [
    { id: 201, titulo: 'Como se tornar voluntário no instituto', importado: false },
    { id: 202, titulo: 'Relatório anual de projetos sociais 2025', importado: true },
    { id: 203, titulo: 'Campanha de matrícula nas oficinas comunitárias', importado: false },
    { id: 204, titulo: 'O que fazemos com as doações em dinheiro', importado: false },
  ],
};
let enviandoPauta = false;

function modoPauta() {
  return formularioPauta.querySelector('input[name="modo-pauta"]:checked').value;
}

function analisarUrls(texto) {
  const linhas = texto.split(/[\n,]+/).map((linha) => linha.trim()).filter(Boolean);
  const validas = [];
  const invalidas = [];
  for (const linha of linhas) (urlValida(linha) ? validas : invalidas).push(linha);
  return { validas: [...new Set(validas)], repetidas: validas.length - new Set(validas).size, invalidas };
}

const temasDe = (texto) => texto.split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);

function renderizarNovaPauta() {
  const modo = modoPauta();
  for (const bloco of formularioPauta.querySelectorAll('[data-modo-campos]')) bloco.hidden = bloco.dataset.modoCampos !== modo;
  const analise = analisarUrls(camposPauta.urls.value);
  // Mesmo texto de contagemUrls em dialogo-nova-pauta.ts (issue #132).
  document.querySelector('#contagem-urls').textContent = `${analise.validas.length} ${analise.validas.length === 1 ? 'válida' : 'válidas'}, até 50 por lote${analise.repetidas ? `; ${analise.repetidas} repetida(s) no texto, contadas uma vez` : ''}${analise.invalidas.length ? `; ${analise.invalidas.length} linha(s) não são URLs http ou https: ${analise.invalidas[0]}` : ''}`;
  document.querySelector('#contagem-texto').textContent = `${camposPauta.texto.value.trim().length} caracteres, mínimo 200. A IA só usa o que estiver aqui.`;
  const siteEscolhido = selecaoSitePauta.dataset.valor;
  const listaArtigos = formularioPauta.querySelector('[data-lista-artigos]');
  const contagemArtigos = formularioPauta.querySelector('[data-contagem-artigos]');
  const blocoLista = formularioPauta.querySelector('[data-importacao-lista]');
  const blocoUrls = formularioPauta.querySelector('[data-importacao-urls]');
  const site = siteDe(siteEscolhido);
  formularioPauta.querySelector('[data-importacao-sem-site]').hidden = Boolean(site);
  blocoLista.hidden = !(site && site.conectado);
  blocoUrls.hidden = !(site && !site.conectado);
  if (modo === 'importacao' && site?.conectado) {
    // A lista e a legenda acompanham o site escolhido.
    formularioPauta.querySelector('[data-legenda-artigos]').textContent = 'Artigos do blog';
    if (listaArtigos.dataset.site !== site.nome || !listaArtigos.children.length) {
      listaArtigos.dataset.site = site.nome;
      listaArtigos.replaceChildren(...(ARTIGOS_BLOG[site.nome] ?? []).map((artigo) => el('li', {}, el('label', { class: 'opcao' },
        el('span', { class: 'caixa' }, el('input', { type: 'checkbox', value: String(artigo.id), disabled: artigo.importado, 'data-artigo': artigo.titulo }), criarIcone('i-check')),
        el('span', {}, artigo.titulo, artigo.importado ? el('span', { class: 'nota' }, ' Já importado') : null)))));
    }
    const marcados = listaArtigos.querySelectorAll('input:checked').length;
    contagemArtigos.textContent = `${marcados} de 20 selecionados`;
  }
  botaoCriar.textContent = rotuloCriar();
}

function rotuloCriar() {
  const modo = modoPauta();
  if (modo === 'importacao') return 'Importar artigos';
  if (modo === 'texto') return 'Criar pauta';
  const quantidade = modo === 'assunto' ? temasDe(camposPauta.temas.value).length : analisarUrls(camposPauta.urls.value).validas.length;
  return quantidade > 1 ? `Criar ${quantidade} pautas` : 'Criar pauta';
}

formularioPauta.addEventListener('input', () => renderizarNovaPauta());
formularioPauta.addEventListener('change', (evento) => {
  if (evento.target.name === 'modo-pauta') {
    resumoPauta.hidden = true;
    renderizarNovaPauta();
  }
});
selecaoSitePauta.addEventListener('selecao', () => {
  limparErroCampo(campoSitePauta, erroSitePauta);
  formularioPauta.querySelector('[data-lista-artigos]').replaceChildren();
  renderizarNovaPauta();
});
for (const [chave, campo] of Object.entries(camposPauta)) {
  if (errosPauta[chave]) campo.addEventListener('input', () => limparErroCampo(campo, errosPauta[chave]));
}
document.querySelector('#pauta-urls-artigos').addEventListener('input', (evento) => limparErroCampo(evento.target, document.querySelector('#erro-pauta-urls-artigos')));

function validarNovaPauta() {
  const modo = modoPauta();
  const erros = [];
  for (const [chave, erro] of Object.entries(errosPauta)) limparErroCampo(camposPauta[chave], erro);
  limparErroCampo(campoSitePauta, erroSitePauta);
  if (!selecaoSitePauta.dataset.valor) {
    mostrarErroCampo(campoSitePauta, erroSitePauta, 'Erro: escolha o site em que as pautas serão publicadas.');
    erros.push(campoSitePauta);
  }
  if (modo === 'urls') {
    const analise = analisarUrls(camposPauta.urls.value);
    if (!analise.validas.length && !analise.invalidas.length) {
      mostrarErroCampo(camposPauta.urls, errosPauta.urls, 'Erro: informe ao menos uma URL, uma por linha.');
      erros.push(camposPauta.urls);
    } else if (analise.invalidas.length) {
      mostrarErroCampo(camposPauta.urls, errosPauta.urls, `Erro: ${analise.invalidas.length} linha(s) não são URLs http ou https, por exemplo “${analise.invalidas[0]}”. Use o endereço completo, começando por http:// ou https://.`);
      erros.push(camposPauta.urls);
    } else if (analise.validas.length > 50) {
      mostrarErroCampo(camposPauta.urls, errosPauta.urls, `Erro: envie até 50 URLs por lote; há ${analise.validas.length}.`);
      erros.push(camposPauta.urls);
    }
  } else if (modo === 'texto') {
    if (camposPauta.tituloFonte.value.trim().length < 3) {
      mostrarErroCampo(camposPauta.tituloFonte, errosPauta.tituloFonte, 'Erro: informe o título da fonte, com 3 a 200 caracteres.');
      erros.push(camposPauta.tituloFonte);
    }
    if (camposPauta.texto.value.trim().length < 200) {
      mostrarErroCampo(camposPauta.texto, errosPauta.texto, `Erro: o texto da fonte precisa ter pelo menos 200 caracteres; tem ${camposPauta.texto.value.trim().length}.`);
      erros.push(camposPauta.texto);
    }
  } else if (modo === 'assunto') {
    const temas = temasDe(camposPauta.temas.value);
    const foraDoLimite = temas.filter((tema) => tema.length < 5 || tema.length > 200);
    if (!temas.length || temas.length > 20 || foraDoLimite.length) {
      const mensagem = !temas.length ? 'Erro: informe ao menos um tema, um por linha.'
        : temas.length > 20 ? `Erro: envie até 20 temas por lote; há ${temas.length}.`
          : `Erro: cada tema precisa ter de 5 a 200 caracteres; confira “${foraDoLimite[0].slice(0, 40)}”.`;
      mostrarErroCampo(camposPauta.temas, errosPauta.temas, mensagem);
      erros.push(camposPauta.temas);
    }
  } else if (siteDe(selecaoSitePauta.dataset.valor)?.conectado) {
    if (!formularioPauta.querySelectorAll('[data-lista-artigos] input:checked').length) erros.push(formularioPauta.querySelector('[data-lista-artigos] input:not(:disabled)'));
  } else if (selecaoSitePauta.dataset.valor) {
    // Site sem WordPress pareado: URLs dos artigos, até 20, do próprio site.
    const campo = document.querySelector('#pauta-urls-artigos');
    const erro = document.querySelector('#erro-pauta-urls-artigos');
    limparErroCampo(campo, erro);
    const analise = analisarUrls(campo.value);
    const host = siteDe(selecaoSitePauta.dataset.valor).host;
    const deOutroSite = analise.validas.filter((url) => new URL(url).hostname !== host);
    const mensagem = !analise.validas.length && !analise.invalidas.length ? 'Erro: informe ao menos uma URL de artigo, uma por linha.'
      : analise.invalidas.length ? `Erro: ${analise.invalidas.length} linha(s) não são URLs http ou https, por exemplo “${analise.invalidas[0]}”.`
        : analise.validas.length > 20 ? `Erro: importe até 20 artigos por vez; há ${analise.validas.length}.`
          : deOutroSite.length ? `Erro: use endereços de ${host}; “${deOutroSite[0]}” é de outro site.` : '';
    if (mensagem) {
      mostrarErroCampo(campo, erro, mensagem);
      erros.push(campo);
    }
  }
  return erros;
}

formularioPauta.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (enviandoPauta) return;
  const erros = validarNovaPauta();
  if (erros.length) {
    const semSelecao = modoPauta() === 'importacao' && erros.length === 1 && erros[0]?.closest?.('[data-lista-artigos]');
    mostrarResumo(resumoPauta, `Erro: ${semSelecao ? 'escolha ao menos um artigo.' : `corrija ${erros.length === 1 ? 'o campo marcado' : `os ${erros.length} campos marcados`}.`} Nada foi enviado.`);
    erros[0]?.focus();
    return;
  }
  resumoPauta.hidden = true;
  enviandoPauta = true;
  marcarOcupado(botaoCriar);
  await espera(900);
  liberar(botaoCriar);
  enviandoPauta = false;
  if (document.querySelector('input[name="envio-pauta"]:checked')?.value === 'falha') {
    mostrarResumo(resumoPauta, 'Erro: a conexão falhou. Seus dados continuam no formulário; tente de novo.');
    resumoPauta.scrollIntoView({ block: 'nearest' });
    botaoCriar.focus();
    return;
  }
  const site = selecaoSitePauta.dataset.valor;
  const modo = modoPauta();
  const novas = [];
  const duplicadas = [];
  const conhecidas = new Set(pautas.flatMap((pauta) => (pauta.origem.tipo === 'urls' ? pauta.origem.urls : [])));
  if (modo === 'urls') {
    for (const url of analisarUrls(camposPauta.urls.value).validas) {
      if (conhecidas.has(url)) { duplicadas.push(url); continue; }
      novas.push({ titulo: `Pauta de ${hostDe(url)}${new URL(url).pathname.replace(/\/$/, '')}`, origem: { tipo: 'urls', urls: [url] } });
    }
  } else if (modo === 'texto') {
    novas.push({ titulo: camposPauta.tituloFonte.value.trim(), origem: { tipo: 'texto', titulo: camposPauta.tituloFonte.value.trim(), caracteres: camposPauta.texto.value.trim().length, referencia: camposPauta.referencia.value.trim() } });
  } else if (modo === 'assunto') {
    for (const tema of temasDe(camposPauta.temas.value)) novas.push({ titulo: tema, origem: { tipo: 'assunto', tema, orientacoes: camposPauta.orientacoes.value.trim() } });
  } else if (siteDe(site)?.conectado) {
    for (const caixa of formularioPauta.querySelectorAll('[data-lista-artigos] input:checked')) {
      novas.push({ titulo: caixa.dataset.artigo, origem: { tipo: 'importacao', artigo: caixa.dataset.artigo } });
    }
  } else {
    for (const url of analisarUrls(document.querySelector('#pauta-urls-artigos').value).validas) {
      novas.push({ titulo: `Artigo importado de ${new URL(url).pathname.replace(/\/$/, '') || url}`, origem: { tipo: 'importacao', artigo: url } });
    }
  }
  const criadas = novas.map((nova, indice) => ({ id: `nova-${Date.now()}-${indice}`, site, estado: 'geracao', atualizadaEm: new Date(), autor: 'Alex Moura', ...nova }));
  pautas.unshift(...criadas);
  // A fila recarrega por trás do diálogo: sem busca e filtros, na página da primeira nova, com as novas destacadas.
  pautasNovas.clear();
  for (const criada of criadas) pautasNovas.add(criada.id);
  ultimaAtualizacao = new Date();
  irParaPrimeiraNova();
  mostrarResultadoNovaPauta(modo, criadas.length, duplicadas);
  for (const criada of criadas) {
    window.setTimeout(() => {
      if (criada.estado !== 'geracao') return;
      criada.estado = 'validacao';
      criada.atualizadaEm = new Date();
      renderizarFila();
    }, 4000);
  }
});

// Depois de criar, o foco vai para a primeira pauta nova ao fechar (por "Ver na fila", X ou Esc).
let focarNovasAoFechar = false;

function abrirNovaPauta(origem) {
  if (!pode('criar')) {
    // Na fila, o botão está em aria-disabled e o motivo já aparece na linha própria: nada acontece.
    if (origem?.closest?.('#vista-fila')) return;
    mostrarToast({ tipo: 'atencao', titulo: `Indisponível para ${ROTULOS_PAPEL[papel]}`, texto: 'Troque o papel nos controles da prévia para criar pautas.', tempo: 8000, grupo: 'papel' });
    return;
  }
  // O diálogo é da Fila editorial: o atalho do Início, o endereço antigo e os exemplos abrem a fila com ele.
  if (vistaAtual !== 'fila') irParaVista('fila', { focar: false });
  const botaoFila = document.querySelector('#vista-fila [data-abrir-nova-pauta]');
  reiniciarNovaPauta();
  focarNovasAoFechar = false;
  abrirDialogo(dialogoNovaPauta, origem?.closest?.('#vista-fila') ? origem : botaoFila);
  campoSitePauta.focus();
}

function reiniciarNovaPauta() {
  formularioPauta.reset();
  selecaoSitePauta.selecao.definir('');
  formularioPauta.querySelector('[data-lista-artigos]').replaceChildren();
  for (const [chave, erro] of Object.entries(errosPauta)) limparErroCampo(camposPauta[chave], erro);
  limparErroCampo(campoSitePauta, erroSitePauta);
  limparErroCampo(document.querySelector('#pauta-urls-artigos'), document.querySelector('#erro-pauta-urls-artigos'));
  resumoPauta.hidden = true;
  corpoNovaPauta.hidden = false;
  resultadoNovaPauta.hidden = true;
  resultadoNovaPauta.replaceChildren();
  acoesFormularioPauta.hidden = false;
  acoesResultadoPauta.hidden = true;
  renderizarNovaPauta();
}

// Sem busca e filtros, na página da primeira pauta nova; a fila fica por trás do diálogo.
function irParaPrimeiraNova() {
  campoBusca.value = '';
  filtroEstado.selecao.definir('');
  filtroSite.selecao.definir('');
  const indice = recorteFila().findIndex((pauta) => pautasNovas.has(pauta.id));
  paginaFila = indice < 0 ? 1 : Math.floor(indice / POR_PAGINA_FILA) + 1;
  renderizarFila();
  gravarFiltrosNaUrl();
}

// Resultado do lote no próprio diálogo (02_DESIGN §8.3), com os mesmos textos de dialogo-nova-pauta.ts.
function mostrarResultadoNovaPauta(modo, criadas, duplicadas) {
  const titulo = !criadas ? 'Nenhuma pauta criada'
    : modo === 'importacao' ? (criadas === 1 ? '1 artigo importado' : `${criadas} artigos importados`)
      : criadas === 1 ? '1 pauta criada' : `${criadas} pautas criadas`;
  const ignoradas = duplicadas.length;
  // replaceChildren escreve "null" como texto: só entram os blocos que existem.
  resultadoNovaPauta.replaceChildren(...[
    el('p', {}, el('strong', {}, titulo)),
    criadas ? el('p', {}, 'A geração começou. As novas aparecem destacadas na fila.') : null,
    ignoradas ? el('p', {}, `${ignoradas} já ${ignoradas === 1 ? 'estava' : 'estavam'} na fila e ${ignoradas === 1 ? 'foi ignorada' : 'foram ignoradas'}:`) : null,
    ignoradas ? el('ul', { class: 'lista-duplicadas' }, ...duplicadas.map((item) => el('li', {}, item))) : null,
  ].filter(Boolean));
  corpoNovaPauta.hidden = true;
  resultadoNovaPauta.hidden = false;
  acoesFormularioPauta.hidden = true;
  acoesResultadoPauta.hidden = false;
  dialogoNovaPauta.alterado = false;
  if (criadas) focarNovasAoFechar = true;
  acoesResultadoPauta.querySelector('[data-ver-na-fila]').focus();
}

acoesResultadoPauta.querySelector('[data-ver-na-fila]').addEventListener('click', () => dialogoNovaPauta.close('criado'));
acoesResultadoPauta.querySelector('[data-criar-mais-pautas]').addEventListener('click', () => {
  reiniciarNovaPauta();
  dialogoNovaPauta.alterado = false;
  campoSitePauta.focus();
});
// Registrado depois do fechamento genérico (que devolve o foco à origem): aqui o foco vai para a primeira nova.
dialogoNovaPauta.addEventListener('close', () => {
  if (!focarNovasAoFechar) return;
  focarNovasAoFechar = false;
  const destino = [...document.querySelectorAll('[data-pauta]')].find((item) => pautasNovas.has(item.dataset.pauta) && item.getClientRects().length);
  destino?.querySelector('.link-pauta')?.focus();
});

/* ===== Sites (issue #36): o nome abre a página do site; "Acessar site" abre o endereço em nova aba;
   na linha, só a pendência tem ação ("Conectar" no site sem pareamento ou revogado, "Ver o erro" no
   site com erro de conexão). ===== */
const corpoSites = document.querySelector('[data-sites]');
const dialogoCodigoSite = document.querySelector('#dialogo-codigo-site');
const codigosDemonstracao = ['APL-4F7K-2Q9M', 'APL-8D3R-6W1T'];
const DATA_HORA_CODIGO = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

// Link externo: nova aba, sem opener nem referrer; o domínio fica visível no próprio link.
function linkAcessarSite(site) {
  return el('a', { class: 'acesso-site', href: `https://${site.host}/`, target: '_blank', rel: 'noopener noreferrer', 'data-link-externo': '' },
    el('span', { class: 'acesso-rotulo' }, 'Acessar site', criarIcone('i-externo')),
    ' ',
    el('span', { class: 'acesso-dominio' }, site.host),
    el('span', { class: 'visualmente-oculto' }, ' (abre em nova aba)'));
}

// Estado da conexão na demonstração. O controle "Estado do site" da página troca o do site aberto,
// e a lista mostra o mesmo estado. A API não informa código pendente: gerar o código não muda o estado.
// A validação em andamento vale na lista e na página (validacaoEmAndamento da API), mesmo a que não
// respondeu; o site com erro cuja validação não respondeu ('erro-sem-resposta') continua com o erro.
function estadoDoSite(site) {
  if (site.cenario && site.cenario !== 'atual') return site.cenario;
  return site.conectado ? 'conectado' : 'sem-pareamento';
}

// Estados com "Erro de conexão", o aviso "Falhou" e "Ver o erro" na lista.
const ESTADOS_COM_ERRO = ['erro', 'erro-sem-resposta'];

// Mesma regra da aplicação (rotulos.ts): laranja para pendência, vermelho só para falha.
function etiquetaEstadoSite(estado) {
  const validando = ['', 'i-processando', 'Validando conexão'];
  const erro = ['erro', 'i-x-circulo', 'Erro de conexão'];
  const mapa = {
    conectado: ['sucesso', 'i-check', 'Conectado'],
    'sem-pareamento': ['atencao', 'i-atencao', 'Sem pareamento'],
    revogado: ['atencao', 'i-atencao', 'Pareamento revogado'],
    validando, demorando: validando, 'sem-resposta': validando, 'falha-atualizar': validando,
    erro, 'erro-sem-resposta': erro,
    outro: ['', 'i-sites', 'Exportação manual'],
  };
  const [tom, icone, rotulo] = mapa[estado];
  return el('span', { class: `estado ${tom}`.trim() }, criarIcone(icone), rotulo);
}

function acaoDoSite(site) {
  const estado = estadoDoSite(site);
  if (['sem-pareamento', 'revogado'].includes(estado)) {
    return pode('admin')
      ? el('button', { type: 'button', class: 'botao secundario compacto', 'data-parear': site.nome, 'aria-label': `Conectar: ${site.nome}` }, 'Conectar')
      : el('span', { class: 'nota' }, 'Feita por administrador');
  }
  // Site com erro de conexão: a pendência se resolve na página do site.
  if (ESTADOS_COM_ERRO.includes(estado)) return el('a', { class: 'botao secundario compacto', href: '#vista-site', 'data-abrir-site': site.nome, 'aria-label': `Ver o erro: ${site.nome}` }, 'Ver o erro');
  return el('span', { class: 'nota' }, 'Nenhuma');
}

function renderizarSites() {
  corpoSites.replaceChildren(...SITES.map((site) => el('tr', {},
    el('th', { scope: 'row' }, el('a', { class: 'link-pauta', href: '#vista-site', 'data-abrir-site': site.nome }, site.nome)),
    el('td', { 'data-rotulo': 'Endereço' }, linkAcessarSite(site)),
    el('td', { 'data-rotulo': 'Conexão' }, etiquetaEstadoSite(estadoDoSite(site))),
    el('td', { 'data-rotulo': 'Próxima ação', class: 'acoes-linha' }, acaoDoSite(site)))));
}

// Código de pareamento no diálogo "Conectar o WordPress", como na aplicação (dialogo-codigo.ts), na lista e na página.
function abrirCodigoSite(site, origem) {
  site.codigo = codigosDemonstracao[site.codigo === codigosDemonstracao[0] ? 1 : 0];
  dialogoCodigoSite.querySelector('[data-codigo-site-valor]').textContent = site.codigo;
  dialogoCodigoSite.querySelector('[data-codigo-site-validade]').textContent =
    `Uso único. Expira em ${DATA_HORA_CODIGO.format(new Date(Date.now() + 15 * 60000))}. Depois do pareamento, o Apollo valida a conexão sozinho.`;
  dialogoCodigoSite.querySelector('[data-codigo-site-copia]').replaceChildren();
  abrirDialogo(dialogoCodigoSite, origem);
}

dialogoCodigoSite.querySelector('[data-copiar-codigo-site]').addEventListener('click', async () => {
  const copiado = await copiarTexto(dialogoCodigoSite.querySelector('[data-codigo-site-valor]').textContent);
  dialogoCodigoSite.querySelector('[data-codigo-site-copia]').replaceChildren(copiado
    ? faixaSite('sucesso', 'Sucesso: código copiado')
    : faixaSite('atencao', 'Ação necessária: copie o código manualmente'));
});

corpoSites.addEventListener('click', async (evento) => {
  const botao = evento.target.closest('[data-parear]');
  if (!botao || estaOcupado(botao)) return;
  const site = siteDe(botao.dataset.parear);
  marcarOcupado(botao);
  await espera(700);
  liberar(botao);
  abrirCodigoSite(site, botao);
});

// Prévia: os endereços terminam em ".exemplo" e não existem. O link mantém href, target e rel da aplicação.
document.addEventListener('click', (evento) => {
  const link = evento.target.closest('[data-link-externo]');
  if (!link) return;
  evento.preventDefault();
  mostrarToast({ tipo: 'info', titulo: 'Endereço fictício nesta prévia', texto: `Na aplicação, ${link.href} abre em nova aba.`, grupo: 'link-externo' });
});

/* ===== Página do site (issue #36): resumo, plugin do WordPress e perfil editorial ===== */
// A estrutura segue o menu (ADR-012): tela interna de Sites, com o nome do site no breadcrumb.
TRILHAS.site = [{ texto: 'Administração' }, { texto: 'Sites', vista: 'sites' }, { texto: 'Site' }];
ROTAS_PREVISTAS.site = '/administracao/sites/:id';
MENU_DA_VISTA.site = 'sites';
REQUISITO_VISTA.site = 'admin';

const vistaSite = document.querySelector('#vista-site');
const dialogoNovoCodigo = document.querySelector('#dialogo-novo-codigo');
const TODAS_CAPACIDADES = ['site.health.read', 'site.sync', 'plugin.config.read', 'settings.preloader.write', 'content_types.read',
  'taxonomies.read', 'taxonomies.write', 'articles.read', 'articles.write', 'articles.publish', 'articles.schedule', 'media.read', 'media.write'];
const ROTULOS_CAPACIDADE = {
  'site.health.read': 'Ler a saúde do site', 'site.sync': 'Sincronizar o site', 'plugin.config.read': 'Ler a configuração do plugin',
  'settings.preloader.write': 'Configurar o preloader', 'content_types.read': 'Ler os tipos de conteúdo', 'taxonomies.read': 'Ler categorias e tags',
  'taxonomies.write': 'Criar categorias e tags', 'articles.read': 'Ler artigos', 'articles.write': 'Criar e editar artigos',
  'articles.publish': 'Publicar artigos', 'articles.schedule': 'Agendar artigos', 'media.read': 'Ler mídia', 'media.write': 'Enviar mídia',
};
// Dados do pareamento e da validação, só para a demonstração (na aplicação vêm de GET /sites/:id).
const PLUGIN_DEMONSTRACAO = {
  'Oficina em Dia': { versao: '0.4.0', capacidades: TODAS_CAPACIDADES, validadoEm: haMinutos(42) },
  [BEM_COMUM]: { versao: '0.3.2', capacidades: TODAS_CAPACIDADES.filter((c) => c !== 'settings.preloader.write'), validadoEm: haMinutos(180) },
};
// Os sete campos do perfil editorial, como na aplicação (CAMPOS_PERFIL em site.ts).
const CAMPOS_PERFIL_SITE = ['Público', 'Tom', 'Unidades', 'Regras editoriais', 'Restrições', 'Regras de SEO', 'Estrutura preferida'];
const PERFIS_DEMONSTRACAO = {
  'Oficina em Dia': ['Motoristas que cuidam do próprio carro.', 'Claro e prático, sem jargão.', 'Quilômetros, reais e litros.',
    'Explique o motivo de cada cuidado antes do passo a passo.', 'Sem indicar marcas nem oficinas.', '', ''],
  [BEM_COMUM]: ['Voluntários e doadores de projetos sociais.', 'Acolhedor e objetivo.', 'Reais e horas de voluntariado.', '', '', '', ''],
  [RECOMECO]: ['Famílias atendidas e voluntários da casa.', 'Acolhedor, sem expor pessoas atendidas.', 'Reais.', '', '', '', ''],
};
const ERRO_DEMONSTRACAO = 'A prova do handshake não confere com a chave do WordPress';
// Estados com a validação em andamento e recente: "Validar conexão" fica indisponível.
const VALIDACAO_RECENTE = ['validando', 'demorando', 'falha-atualizar'];
let siteAberto = null;
// Carregando e erro ao carregar são da tela; os demais estados são do site aberto (site.cenario).
let telaSite = 'dados';
// Validação pedida nesta tela: "Validar conexão" fica em carregando, com o foco, até o resultado.
let validandoNaTela = false;

function faixaSite(tipo, titulo, texto, acao) {
  const icones = { info: 'i-info', sucesso: 'i-check', atencao: 'i-atencao', erro: 'i-erro' };
  return el('div', { class: `faixa faixa-${tipo}`, role: tipo === 'erro' ? 'alert' : 'status' },
    criarIcone(icones[tipo]), el('div', { class: 'faixa-texto' }, el('p', { class: 'faixa-titulo' }, titulo), texto ? el('p', {}, texto) : null, acao ?? null));
}

function dadoSite(rotulo, valor) {
  return el('div', {}, el('dt', {}, rotulo), el('dd', {}, valor));
}

function marcarEstadoSite(valor) {
  const opcao = document.querySelector(`input[name="estado-site"][value="${valor}"]`);
  if (opcao) opcao.checked = true;
}

function abrirSite(nome) {
  siteAberto = siteDe(nome);
  telaSite = 'dados';
  validandoNaTela = false;
  marcarEstadoSite(siteAberto.cenario ?? 'atual');
  TRILHAS.site[2].texto = siteAberto.nome;
  irParaVista('site');
  renderizarSite();
}

function renderizarSite() {
  if (!siteAberto) return;
  const site = siteAberto;
  // Se o botão focado mudar ou ficar indisponível, o foco vai para "Validar conexão", para a ação do aviso ou para o aviso.
  const focoNaAreaPlugin = vistaSite.querySelector('[data-area-plugin]').contains(document.activeElement);
  // Quem já estava parado em "Validar conexão" indisponível, ouvindo o motivo, continua nele (como no painel).
  const focoNoValidarComMotivo = focoNaAreaPlugin && document.activeElement.matches('[data-validar-site]') && validarComMotivo(document.activeElement);
  for (const bloco of vistaSite.querySelectorAll('[data-estado-site]')) bloco.hidden = bloco.dataset.estadoSite !== telaSite;
  const estado = estadoDoSite(site);
  const wordpress = estado !== 'outro';
  const conectar = ['sem-pareamento', 'revogado'].includes(estado);
  // Revogado mantém os dados do último pareamento, como na aplicação.
  const pareado = wordpress && estado !== 'sem-pareamento';
  const plugin = PLUGIN_DEMONSTRACAO[site.nome];
  vistaSite.querySelector('[data-site-titulo]').textContent = site.nome;
  vistaSite.querySelector('[data-site-sobretitulo]').textContent = wordpress ? 'Site WordPress' : 'Site com exportação manual';
  vistaSite.querySelector('[data-site-nome]').textContent = site.nome;
  vistaSite.querySelector('[data-site-endereco]').textContent = `https://${site.host}`;
  vistaSite.querySelector('[data-site-plataforma]').textContent = wordpress ? 'WordPress' : 'Outro (exportação manual)';
  vistaSite.querySelector('[data-site-conexao]').replaceChildren(etiquetaEstadoSite(estado));
  vistaSite.querySelector('[data-site-seo]').textContent = !wordpress ? 'Não se aplica (exportação manual)'
    : pareado ? site.seo : 'Informado pelo plugin depois do pareamento';

  // Acessos externos: mesma barra, mesma altura; o painel do WordPress só em site WordPress.
  const acessos = [
    el('a', { class: 'botao secundario', href: `https://${site.host}/`, target: '_blank', rel: 'noopener noreferrer', 'data-link-externo': '' },
      'Acessar site', criarIcone('i-externo'), el('span', { class: 'visualmente-oculto' }, ` ${site.host} (abre em nova aba)`)),
  ];
  if (wordpress) acessos.push(el('a', { class: 'botao secundario', href: `https://${site.host}/wp-admin/`, target: '_blank', rel: 'noopener noreferrer', 'data-link-externo': '' },
    'Abrir o painel do WordPress', criarIcone('i-externo'), el('span', { class: 'visualmente-oculto' }, ' (abre em nova aba)')));
  vistaSite.querySelector('[data-acessos-site]').replaceChildren(...acessos);

  // Plugin: aviso conforme o estado, dados do pareamento e ações numa barra alinhada.
  const aviso = vistaSite.querySelector('[data-aviso-plugin]');
  const dados = vistaSite.querySelector('[data-dados-plugin]');
  const acoes = vistaSite.querySelector('[data-acoes-plugin]');
  dados.hidden = !wordpress;
  if (!wordpress) {
    aviso.replaceChildren(faixaSite('info', 'Informação: este site não usa o plugin', 'A publicação é por exportação manual, na tela Publicar da pauta.'));
    acoes.replaceChildren();
  } else {
    // Um aviso por vez, como na aplicação (site.html). Depois de 10 consultas sem resultado, "Atualizar";
    // se a consulta falhar, "Tentar de novo"; execução antiga sem resposta libera "Validar conexão".
    const atualizar = (rotulo) => el('button', { type: 'button', class: 'botao secundario compacto', 'data-atualizar-validacao': '' }, rotulo);
    // Sem resposta: a execução em andamento é antiga (25 min na demonstração).
    const inicioSemResposta = haMinutos(25);
    aviso.replaceChildren(...{
      'sem-pareamento': [faixaSite('atencao', 'Bloqueado: o site ainda não está conectado', 'Publicar no WordPress fica bloqueado até parear. Gere o código e cole no plugin Apollo do WordPress.')],
      revogado: [faixaSite('atencao', 'Bloqueado: o pareamento foi revogado', 'Publicar no WordPress fica bloqueado até parear de novo. Gere o código e cole no plugin Apollo do WordPress.')],
      validando: [faixaSite('info', 'Informação: validando a conexão com o plugin', 'A página se atualiza quando o resultado chegar.')],
      demorando: [faixaSite('info', 'Informação: a validação ainda não terminou', 'O plugin ainda não respondeu. Atualize em alguns instantes.', atualizar('Atualizar'))],
      'sem-resposta': [faixaSite('atencao', 'Ação necessária: a validação anterior não respondeu', 'Valide a conexão de novo. Se continuar sem resposta, confira se o plugin Apollo está ativo no WordPress.')],
      'falha-atualizar': [faixaSite('erro', 'Erro: não foi possível atualizar o resultado', 'A validação continua no Apollo. Tente de novo para ver o resultado.', atualizar('Tentar de novo'))],
      erro: [faixaSite('erro', 'Falhou: a última validação não passou', ERRO_DEMONSTRACAO)],
      // A linha "Última validação" mostra a execução sem resposta; o aviso explica por que dá para validar de novo.
      'erro-sem-resposta': [faixaSite('erro', 'Falhou: a última validação não passou', ERRO_DEMONSTRACAO,
        el('p', {}, `A validação seguinte, iniciada às ${hora(inicioSemResposta)}, não respondeu. Valide de novo.`))],
      conectado: [],
    }[estado]);
    const capacidades = pareado && plugin ? plugin.capacidades : [];
    vistaSite.querySelector('[data-plugin-versao]').textContent = pareado && plugin ? plugin.versao : 'Informada no pareamento';
    vistaSite.querySelector('[data-plugin-capacidades]').replaceChildren(capacidades.length
      ? el('ul', { class: 'capacidades-site' }, ...capacidades.map((c) => el('li', {}, ROTULOS_CAPACIDADE[c], ' ', el('code', {}, c))))
      : document.createTextNode('Informadas no pareamento'));
    const validacao = vistaSite.querySelector('[data-plugin-validacao]');
    // Etiqueta e quando, na mesma linha.
    const linhaValidacao = (...partes) => el('span', { class: 'validacao-site' }, ...partes);
    const semResposta = ['sem-resposta', 'erro-sem-resposta'].includes(estado);
    // Execução antiga sem resposta: "Sem resposta", não "Em andamento", com ou sem erro no site.
    if (semResposta) validacao.replaceChildren(linhaValidacao(el('span', { class: 'estado atencao' }, criarIcone('i-atencao'), 'Sem resposta'), ` iniciada às ${hora(inicioSemResposta)}`));
    else if (VALIDACAO_RECENTE.includes(estado)) {
      const inicio = site.validacaoIniciadaEm ?? new Date();
      validacao.replaceChildren(linhaValidacao(el('span', { class: 'estado' }, criarIcone('i-processando'), 'Em andamento'), ` iniciada às ${hora(inicio)}`));
    }
    else if (estado === 'erro') validacao.replaceChildren(linhaValidacao(el('span', { class: 'estado erro' }, criarIcone('i-x-circulo'), 'Falhou'), ` ${relativo(haMinutos(6))}; a última com sucesso foi ${plugin ? relativo(plugin.validadoEm) : 'nunca'}`));
    else if (pareado && plugin) validacao.replaceChildren(linhaValidacao(el('span', { class: 'estado sucesso' }, criarIcone('i-check'), 'Concluída'), ` ${relativo(plugin.validadoEm)}`));
    else validacao.replaceChildren('Nenhuma validação ainda');
    vistaSite.querySelector('[data-plugin-erro]').textContent = ESTADOS_COM_ERRO.includes(estado) ? ERRO_DEMONSTRACAO : 'Nenhum';

    // Ação principal só com pendência: "Conectar" (atenção) no site sem pareamento ou revogado. Pareado, "Gerar novo código" é secundário.
    const botaoCodigo = conectar
      ? el('button', { type: 'button', class: 'botao atencao-acao', 'data-codigo-site': '' }, criarIcone('i-atencao'), 'Conectar')
      : el('button', { type: 'button', class: 'botao secundario', 'data-codigo-site': '', 'data-confirmar-codigo': '' }, 'Gerar novo código');
    // O motivo fica abaixo da barra, nunca dentro dela: os botões continuam na mesma linha e na mesma altura.
    // Durante a validação pedida aqui, o botão fica em carregando (aria-disabled, foco mantido), sem motivo.
    const motivo = conectar ? 'conecte o site antes de validar.'
      : !validandoNaTela && VALIDACAO_RECENTE.includes(estado) ? 'a validação já está em andamento.' : null;
    // Issue #100: indisponível por aria-disabled, como o ap-botao com motivo do painel (PR #71): o Tab chega
    // ao botão, o leitor de tela lê o motivo (.motivo-acao, por aria-describedby) e Enter não faz nada.
    const validar = el('button', { type: 'button', class: 'botao secundario', 'data-validar-site': '',
      'aria-disabled': motivo ? 'true' : null, 'aria-describedby': motivo ? 'motivo-validar-site' : null }, 'Validar conexão');
    if (validandoNaTela) marcarOcupado(validar);
    const preloader = el('a', { class: 'botao secundario', href: '#vista-preloader', 'data-preloader-site': '' }, 'Preloader');
    acoes.replaceChildren(el('div', { class: 'barra-site' }, botaoCodigo, validar, preloader));
    if (motivo) acoes.append(el('p', { class: 'motivo-acao', id: 'motivo-validar-site' }, criarIcone('i-info'), el('b', {}, 'Indisponível:'), ` ${motivo}`));
  }

  const perfil = PERFIS_DEMONSTRACAO[site.nome] ?? [];
  vistaSite.querySelector('[data-perfil-site]').replaceChildren(
    ...CAMPOS_PERFIL_SITE.map((rotulo, indice) => dadoSite(rotulo, perfil[indice] || 'Não informado')));

  if (focoNaAreaPlugin && !vistaSite.querySelector('[data-area-plugin]').contains(document.activeElement)) {
    const validar = vistaSite.querySelector('[data-validar-site]');
    // Disponível ou em carregando (foco mantido); com motivo, o foco vai para a ação do aviso, salvo para
    // quem já estava no botão com motivo.
    const alvo = validar && (focoNoValidarComMotivo || !validarComMotivo(validar)) ? validar
      : vistaSite.querySelector('[data-aviso-plugin] button') ?? vistaSite.querySelector('[data-aviso-plugin]');
    alvo?.focus();
  }
}

async function gerarCodigoSite(botao) {
  marcarOcupado(botao);
  await espera(700);
  liberar(botao);
}

// Resultado da validação na demonstração: o site com erro continua falhando; os demais passam.
function concluirValidacaoSite(site) {
  validandoNaTela = false;
  const falhou = ESTADOS_COM_ERRO.includes(site.cenarioAntesDaValidacao);
  site.cenario = falhou ? 'erro' : 'atual';
  if (!falhou) {
    site.conectado = true;
    if (PLUGIN_DEMONSTRACAO[site.nome]) PLUGIN_DEMONSTRACAO[site.nome].validadoEm = new Date();
  }
  marcarEstadoSite(site.cenario);
  renderizarSite();
  renderizarSites();
  mostrarToast(falhou
    ? { tipo: 'erro', titulo: 'A validação falhou', texto: ERRO_DEMONSTRACAO, grupo: 'site' }
    : { tipo: 'sucesso', titulo: 'Conexão validada', texto: `O plugin de ${site.nome} respondeu e a assinatura confere.`, grupo: 'site' });
}

// "Validar conexão" indisponível com motivo: aria-disabled sem carregando (issue #100).
function validarComMotivo(botao) {
  return botao.getAttribute('aria-disabled') === 'true' && !estaOcupado(botao);
}

vistaSite.addEventListener('click', async (evento) => {
  const alvo = evento.target.closest('button, a');
  // Enter, Espaço e clique no botão com aria-disabled (motivo ou carregando) não fazem nada.
  if (!alvo || estaOcupado(alvo) || alvo.disabled || alvo.getAttribute('aria-disabled') === 'true') return;
  if (alvo.matches('[data-codigo-site][data-confirmar-codigo]')) {
    dialogoNovoCodigo.querySelector('[data-novo-codigo-site]').textContent = siteAberto.nome;
    abrirDialogo(dialogoNovoCodigo, alvo);
  } else if (alvo.matches('[data-codigo-site]')) {
    // Sem pareamento ou revogado: gera direto, sem confirmação, e abre "Conectar o WordPress".
    await gerarCodigoSite(alvo);
    abrirCodigoSite(siteAberto, alvo);
  } else if (alvo.matches('[data-validar-site]')) {
    // Como na aplicação: carregando com o foco, aviso "Validação iniciada", a página acompanha e avisa o resultado.
    const site = siteAberto;
    validandoNaTela = true;
    marcarOcupado(alvo);
    await espera(700);
    if (siteAberto !== site || vistaSite.hidden) {
      validandoNaTela = false;
      return;
    }
    site.cenarioAntesDaValidacao = estadoDoSite(site);
    site.cenario = 'validando';
    site.validacaoIniciadaEm = new Date();
    marcarEstadoSite('validando');
    renderizarSite();
    renderizarSites();
    mostrarToast({ tipo: 'info', titulo: 'Validação iniciada', texto: 'A página se atualiza quando o resultado chegar.', grupo: 'site' });
    await espera(3000);
    // Saiu da página ou trocou o estado no controle: o acompanhamento para, sem aviso.
    if (siteAberto !== site || vistaSite.hidden || !validandoNaTela) {
      validandoNaTela = false;
      return;
    }
    concluirValidacaoSite(site);
  } else if (alvo.matches('[data-atualizar-validacao]')) {
    // "Atualizar" e "Tentar de novo": consulta uma vez; nesta prévia, o resultado chega.
    const site = siteAberto;
    marcarOcupado(alvo);
    await espera(700);
    if (siteAberto !== site || vistaSite.hidden) return;
    site.cenarioAntesDaValidacao = 'atual';
    concluirValidacaoSite(site);
  } else if (alvo.matches('[data-preloader-site]')) {
    evento.preventDefault();
    abrirPreloader();
  } else if (alvo.matches('[data-editar-site], [data-editar-perfil-site]')) {
    mostrarToast({ tipo: 'info', titulo: 'Edição fica na aplicação', texto: 'Na aplicação, abre um diálogo com os campos; esta prévia não salva alterações.', grupo: 'site' });
  } else if (alvo.matches('[data-recarregar-site]')) {
    telaSite = 'dados';
    marcarEstadoSite(siteAberto.cenario ?? 'atual');
    renderizarSite();
    vistaSite.querySelector('h3').focus();
  }
});

// Confirmado: a confirmação fecha e devolve o foco a "Gerar novo código"; só então abre o código,
// que guarda esse botão como origem e devolve o foco a ele ao fechar (como na aplicação).
dialogoNovoCodigo.querySelector('[data-confirmar-novo-codigo]').addEventListener('click', async (evento) => {
  const botao = evento.currentTarget;
  if (estaOcupado(botao)) return;
  await gerarCodigoSite(botao);
  dialogoNovoCodigo.addEventListener('close', () => {
    abrirCodigoSite(siteAberto, vistaSite.querySelector('[data-codigo-site]'));
  }, { once: true });
  dialogoNovoCodigo.close('confirmado');
});

for (const opcao of document.querySelectorAll('input[name="estado-site"]')) {
  opcao.addEventListener('change', () => {
    validandoNaTela = false;
    if (['carregando', 'falha'].includes(opcao.value)) telaSite = opcao.value;
    else {
      telaSite = 'dados';
      siteAberto.cenario = opcao.value;
    }
    renderizarSite();
    renderizarSites();
  });
}

document.addEventListener('click', (evento) => {
  const link = evento.target.closest('[data-abrir-site]');
  if (!link) return;
  evento.preventDefault();
  abrirSite(link.dataset.abrirSite);
});

/* ===== Preloader do site (issue #87): tela interna da página do site ===== */
// Breadcrumb "Administração / Sites / <nome do site> / Preloader": o nome do site é link para a página
// do site. Na aplicação, o título da aba é "Preloader - <nome do site> - Apollo". A configuração não é simulada.
TRILHAS.preloader = [{ texto: 'Administração' }, { texto: 'Sites', vista: 'sites' }, { texto: 'Site', vista: 'site' }, { texto: 'Preloader' }];
ROTAS_PREVISTAS.preloader = '/administracao/sites/:id/preloader';
MENU_DA_VISTA.preloader = 'sites';
REQUISITO_VISTA.preloader = 'admin';
const vistaPreloader = document.querySelector('#vista-preloader');

function abrirPreloader() {
  if (!siteAberto) return;
  TRILHAS.preloader[2].texto = siteAberto.nome;
  vistaPreloader.querySelector('[data-preloader-nome]').textContent = siteAberto.nome;
  vistaPreloader.querySelector('[data-preloader-titulo-aba]').textContent = `Preloader - ${siteAberto.nome} - Apollo`;
  irParaVista('preloader');
}

/* ===== Usuários: tabela com ordenação, seleção em lote, linha clicável e paginação ===== */
const usuarios = [
  ['Alex Moura', 'Administrador', ['Oficina em Dia', 'Bem Comum', 'Bem Comum Recomeço'], true, 'agora', 0],
  ['Beatriz Antunes', 'Editor', ['Oficina em Dia'], true, 'há 5 min', 5],
  ['Caio Ferraz', 'Revisor', ['Oficina em Dia', 'Bem Comum'], true, 'há 1 h', 60],
  ['Daniela Rocha', 'Editor', ['Bem Comum'], true, 'hoje, 9:12', 300],
  ['Eduardo Lins', 'Revisor', ['Bem Comum Recomeço'], false, 'há 3 semanas', 30000],
  ['Fernanda Prado', 'Editor', ['Oficina em Dia', 'Bem Comum Recomeço'], true, 'ontem', 1500],
  ['Gustavo Teles', 'Revisor', ['Oficina em Dia'], true, 'há 2 dias', 2900],
  ['Helena Brito', 'Administrador', ['Oficina em Dia', 'Bem Comum', 'Bem Comum Recomeço'], true, 'há 20 min', 20],
  ['Igor Sampaio', 'Editor', ['Bem Comum'], true, 'há 4 dias', 5800],
  ['Joana Vilela', 'Revisor', ['Bem Comum'], true, 'há 1 semana', 10100],
  ['Kaique Duarte', 'Editor', ['Oficina em Dia'], false, 'nunca acessou', 99999],
  ['Larissa Mota', 'Revisor', ['Oficina em Dia', 'Bem Comum'], true, 'há 3 h', 180],
  ['Márcio Queiroz', 'Editor', ['Bem Comum Recomeço'], true, 'ontem', 1600],
  ['Natália Siqueira', 'Revisor', ['Oficina em Dia'], true, 'há 6 dias', 8700],
].map(([nome, papelUsuario, sites, ativo, acesso, minutos], indice) => ({
  id: `u${indice + 1}`,
  nome,
  email: `${normalizarBusca(nome).replace(' ', '.')}@example.com`,
  papel: papelUsuario,
  sites,
  ativo,
  acesso,
  minutos,
}));

const tabelaUsuarios = document.querySelector('#tabela-usuarios');
const corpoUsuarios = tabelaUsuarios.querySelector('tbody');
const selecionarTodos = tabelaUsuarios.querySelector('[data-selecionar-todos]');
const barraLote = document.querySelector('[data-barra-lote]');
const POR_PAGINA = 5;
let ordenacao = { chave: 'nome', direcao: 'ascending' };
let pagina = 1;
const selecionados = new Set();

function usuariosOrdenados() {
  const fator = ordenacao.direcao === 'ascending' ? 1 : -1;
  const valor = (usuario) => (ordenacao.chave === 'acesso' ? usuario.minutos : normalizarBusca(usuario[ordenacao.chave]));
  return [...usuarios].sort((a, b) => (valor(a) > valor(b) ? 1 : valor(a) < valor(b) ? -1 : 0) * fator);
}

function caixaSelecao(rotulo, marcado) {
  const input = el('input', { type: 'checkbox', 'aria-label': rotulo });
  input.checked = marcado;
  return el('label', { class: 'alvo-toque' }, el('span', { class: 'caixa' }, input, criarIcone('i-check')));
}

function renderizarUsuarios() {
  const ordenados = usuariosOrdenados();
  const paginas = Math.max(1, Math.ceil(ordenados.length / POR_PAGINA));
  pagina = Math.min(pagina, paginas);
  const inicio = (pagina - 1) * POR_PAGINA;
  const daPagina = ordenados.slice(inicio, inicio + POR_PAGINA);
  corpoUsuarios.replaceChildren(...daPagina.map((usuario) => {
    const caixa = caixaSelecao(`Selecionar ${usuario.nome}`, selecionados.has(usuario.id));
    caixa.querySelector('input').dataset.selecionar = usuario.id;
    return el('tr', { class: selecionados.has(usuario.id) ? 'selecionada' : '', 'data-usuario': usuario.id },
      el('td', { class: 'coluna-selecao' }, caixa),
      el('th', { scope: 'row' }, el('button', { type: 'button', class: 'link-pauta', 'data-editar-usuario': usuario.id, 'aria-label': `Editar ${usuario.nome}` }, usuario.nome), el('span', { class: 'metadados', style: 'display:block' }, usuario.email)),
      el('td', { 'data-rotulo': 'Papel' }, usuario.papel),
      el('td', { 'data-rotulo': 'Sites' }, usuario.sites.join(', ')),
      el('td', { 'data-rotulo': 'Situação' }, el('span', { class: `estado ${usuario.ativo ? 'sucesso' : 'neutro'}` }, criarIcone(usuario.ativo ? 'i-check' : 'i-proibido'), usuario.ativo ? 'Ativo' : 'Inativo')),
      el('td', { 'data-rotulo': 'Último acesso', class: 'numero' }, usuario.acesso));
  }));
  const naPagina = daPagina.filter((usuario) => selecionados.has(usuario.id)).length;
  selecionarTodos.checked = naPagina > 0 && naPagina === daPagina.length;
  selecionarTodos.indeterminate = naPagina > 0 && naPagina < daPagina.length;
  barraLote.hidden = !selecionados.size;
  const paginasComSelecao = new Set(ordenados.map((usuario, indice) => (selecionados.has(usuario.id) ? Math.floor(indice / POR_PAGINA) : null)).filter((valor) => valor != null)).size;
  barraLote.querySelector('[data-lote-contagem]').textContent = `${selecionados.size} ${selecionados.size === 1 ? 'pessoa selecionada' : 'pessoas selecionadas'}${paginasComSelecao > 1 ? `, em ${paginasComSelecao} páginas` : ''}`;
  for (const th of tabelaUsuarios.querySelectorAll('th[data-ordenar]')) {
    const ativa = th.dataset.ordenar === ordenacao.chave;
    th.setAttribute('aria-sort', ativa ? ordenacao.direcao : 'none');
    th.querySelector('use').setAttribute('href', ativa ? (ordenacao.direcao === 'ascending' ? '#i-asc' : '#i-desc') : '#i-ordenar');
  }
  document.querySelector('[data-paginacao-resumo]').textContent = `${inicio + 1}–${inicio + daPagina.length} de ${ordenados.length} pessoas`;
  const botoes = [el('button', { type: 'button', class: 'botao terciario compacto', 'data-pagina': pagina - 1, 'aria-label': 'Página anterior', ...(pagina === 1 ? { 'aria-disabled': 'true' } : {}) }, criarIcone('i-esquerda'), 'Anterior')];
  for (let numero = 1; numero <= paginas; numero++) botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-pagina': numero, 'aria-label': `Página ${numero}`, ...(numero === pagina ? { 'aria-current': 'page' } : {}) }, String(numero)));
  botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-pagina': pagina + 1, 'aria-label': 'Próxima página', ...(pagina === paginas ? { 'aria-disabled': 'true' } : {}) }, 'Próxima', criarIcone('i-direita')));
  document.querySelector('[data-paginacao]').replaceChildren(...botoes);
}

tabelaUsuarios.querySelector('thead').addEventListener('click', (evento) => {
  const th = evento.target.closest('th[data-ordenar]');
  if (!th || !evento.target.closest('.ordenar')) return;
  ordenacao = th.dataset.ordenar === ordenacao.chave
    ? { chave: ordenacao.chave, direcao: ordenacao.direcao === 'ascending' ? 'descending' : 'ascending' }
    : { chave: th.dataset.ordenar, direcao: 'ascending' };
  pagina = 1;
  renderizarUsuarios();
  tabelaUsuarios.querySelector(`th[data-ordenar="${th.dataset.ordenar}"] .ordenar`).focus();
});

selecionarTodos.addEventListener('change', () => {
  const daPagina = usuariosOrdenados().slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  for (const usuario of daPagina) {
    if (selecionarTodos.checked) selecionados.add(usuario.id);
    else selecionados.delete(usuario.id);
  }
  renderizarUsuarios();
});

corpoUsuarios.addEventListener('change', (evento) => {
  const id = evento.target.dataset.selecionar;
  if (!id) return;
  if (evento.target.checked) selecionados.add(id);
  else selecionados.delete(id);
  renderizarUsuarios();
  corpoUsuarios.querySelector(`[data-selecionar="${id}"]`).focus();
});

// Linha clicável: o nome é o controle real; o resto da linha só repete o clique nele.
corpoUsuarios.addEventListener('click', (evento) => {
  if (evento.target.closest('.coluna-selecao, button, input, label')) {
    const botao = evento.target.closest('[data-editar-usuario]');
    if (botao) abrirUsuario(botao.dataset.editarUsuario, botao);
    return;
  }
  const linha = evento.target.closest('tr[data-usuario]');
  if (linha) linha.querySelector('[data-editar-usuario]').click();
});

document.querySelector('[data-paginacao]').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-pagina]');
  if (!botao || botao.getAttribute('aria-disabled') === 'true') return;
  pagina = Number(botao.dataset.pagina);
  renderizarUsuarios();
  document.querySelector(`[data-pagina="${pagina}"][aria-current="page"]`)?.focus();
});

barraLote.querySelector('[data-lote-limpar]').addEventListener('click', () => {
  selecionados.clear();
  renderizarUsuarios();
  selecionarTodos.focus();
});

barraLote.querySelector('[data-lote-desativar]').addEventListener('click', (evento) => {
  const quantidade = selecionados.size;
  const nomes = usuarios.filter((usuario) => selecionados.has(usuario.id)).map((usuario) => usuario.nome);
  abrirConfirmacao({
    titulo: `Desativar ${quantidade} ${quantidade === 1 ? 'pessoa' : 'pessoas'}?`,
    descricao: `Vale para todas as pessoas selecionadas, em qualquer página: ${nomes.join(', ')}. Elas perdem o acesso no próximo login; o histórico e as pautas continuam, e é possível reativar depois em Editar.`,
    rotulo: 'Desativar',
    executar: () => {
      for (const usuario of usuarios) if (selecionados.has(usuario.id)) usuario.ativo = false;
      selecionados.clear();
      renderizarUsuarios();
      // A lista muda: o foco vai para a caixa estável do cabeçalho, que existe em qualquer página.
      selecionarTodos.focus();
      mostrarToast({ tipo: 'sucesso', titulo: 'Acesso desativado', texto: `${quantidade} ${quantidade === 1 ? 'pessoa foi desativada' : 'pessoas foram desativadas'} nesta demonstração. A seleção foi limpa.`, grupo: 'usuarios' });
    },
  }, evento.currentTarget);
});

const dialogoUsuario = document.querySelector('#dialogo-usuario');
let usuarioEditado = null;

function abrirUsuario(id, origem) {
  usuarioEditado = usuarios.find((usuario) => usuario.id === id);
  if (!usuarioEditado) return;
  dialogoUsuario.querySelector('#titulo-usuario').textContent = `Editar ${usuarioEditado.nome}`;
  dialogoUsuario.querySelector('#usuario-email').value = usuarioEditado.email;
  dialogoUsuario.querySelector('#usuario-papel').selecao.definir(usuarioEditado.papel);
  for (const caixa of dialogoUsuario.querySelectorAll('[name="usuario-site"]')) caixa.checked = usuarioEditado.sites.includes(caixa.value);
  dialogoUsuario.querySelector('#usuario-ativo').checked = usuarioEditado.ativo;
  abrirDialogo(dialogoUsuario, origem);
}

dialogoUsuario.querySelector('form').addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const botao = evento.submitter;
  if (estaOcupado(botao)) return;
  marcarOcupado(botao);
  await espera(700);
  liberar(botao);
  usuarioEditado.papel = dialogoUsuario.querySelector('#usuario-papel').dataset.valor;
  usuarioEditado.sites = [...dialogoUsuario.querySelectorAll('[name="usuario-site"]:checked')].map((caixa) => caixa.value);
  usuarioEditado.ativo = dialogoUsuario.querySelector('#usuario-ativo').checked;
  dialogoUsuario.alterado = false;
  dialogoUsuario.close('salvo');
  renderizarUsuarios();
  mostrarToast({ tipo: 'sucesso', titulo: 'Dados salvos', texto: `${usuarioEditado.nome}: ${usuarioEditado.papel}, ${usuarioEditado.sites.length} ${usuarioEditado.sites.length === 1 ? 'site' : 'sites'}, acesso ${usuarioEditado.ativo ? 'ativo' : 'inativo'}.`, grupo: 'usuarios' });
});

/* Menu do usuário: tema e sair. */
for (const item of document.querySelectorAll('[data-tema-menu]')) item.addEventListener('click', () => definirTema(item.dataset.temaMenu));

const resultadoEntrar = document.querySelector('#resultado-entrar');
document.querySelector('[data-sair]').addEventListener('click', () => {
  for (const fechar of fechamentosMenuMovel) fechar({ devolverFoco: false });
  resultadoEntrar.textContent = 'Você saiu do painel nesta prévia. Entre de novo para voltar à fila.';
  document.querySelector('#entrar').scrollIntoView({ block: 'start' });
  document.querySelector('#titulo-entrar').focus({ preventScroll: true });
});

/* ===== Entrar: erros junto ao campo e no topo do formulário, estado de envio e volta à fila ===== */
const formularioEntrar = document.querySelector('#formulario-entrar');
const campoEmail = document.querySelector('#email');
const campoSenha = document.querySelector('#senha');
const erroEmail = document.querySelector('#erro-email');
const erroSenha = document.querySelector('#erro-senha');
const resumoErrosEntrar = document.querySelector('#erros-entrar');
const botaoEntrar = formularioEntrar.querySelector('button[type="submit"]');

formularioEntrar.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (estaOcupado(botaoEntrar)) return;
  resultadoEntrar.textContent = '';
  const camposComErro = [];
  limparErroCampo(campoEmail, erroEmail);
  limparErroCampo(campoSenha, erroSenha);
  if (!campoEmail.value.trim()) {
    mostrarErroCampo(campoEmail, erroEmail, 'Erro: informe o e-mail.');
    camposComErro.push(campoEmail);
  } else if (!campoEmail.validity.valid) {
    mostrarErroCampo(campoEmail, erroEmail, 'Erro: informe um e-mail válido, como nome@empresa.com.br.');
    camposComErro.push(campoEmail);
  }
  if (!campoSenha.value) {
    mostrarErroCampo(campoSenha, erroSenha, 'Erro: informe a senha.');
    camposComErro.push(campoSenha);
  }
  if (camposComErro.length) {
    mostrarResumo(resumoErrosEntrar, camposComErro.length === 1
      ? 'Não foi possível entrar: 1 campo precisa de correção.'
      : `Não foi possível entrar: ${camposComErro.length} campos precisam de correção.`);
    camposComErro[0].focus();
    return;
  }
  resumoErrosEntrar.hidden = true;
  marcarOcupado(botaoEntrar);
  await espera(700);
  liberar(botaoEntrar);
  irParaVista('inicio', { focar: false });
  painelEditorial.scrollIntoView({ block: 'start' });
  document.querySelector('#titulo-inicio').focus({ preventScroll: true });
  mostrarToast({ tipo: 'sucesso', titulo: 'Acesso simulado', texto: 'Você está no Início. Nada foi enviado.', grupo: 'entrar' });
});

campoEmail.addEventListener('input', () => limparErroCampo(campoEmail, erroEmail));
campoSenha.addEventListener('input', () => limparErroCampo(campoSenha, erroSenha));

/* Esqueci a senha (demonstração): e-mail → mensagem neutra, que não revela se a conta existe → nova senha com a regra
   do sistema (senhaNova em bibliotecas/contratos: 12 a 200 caracteres). O backend ainda não tem este fluxo. */
const telaEntrada = document.querySelector('#entrar');
function irParaEtapaEntrada(etapa) {
  for (const bloco of telaEntrada.querySelectorAll('[data-etapa-entrada]')) bloco.hidden = bloco.dataset.etapaEntrada !== etapa;
  const titulos = { entrar: '#titulo-entrar', esqueci: '#titulo-esqueci', enviado: '#titulo-enviado', 'nova-senha': '#titulo-nova-senha' };
  telaEntrada.querySelector(titulos[etapa]).focus();
}
telaEntrada.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-ir-etapa]');
  if (!botao) return;
  if (botao.dataset.irEtapa === 'esqueci') telaEntrada.querySelector('#email-esqueci').value = campoEmail.value;
  irParaEtapaEntrada(botao.dataset.irEtapa);
});

const formularioEsqueci = document.querySelector('#formulario-esqueci');
formularioEsqueci.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const campo = formularioEsqueci.querySelector('#email-esqueci');
  const erro = formularioEsqueci.querySelector('#erro-email-esqueci');
  const botao = formularioEsqueci.querySelector('button[type="submit"]');
  if (estaOcupado(botao)) return;
  limparErroCampo(campo, erro);
  if (!campo.value.trim() || !campo.validity.valid) {
    mostrarErroCampo(campo, erro, campo.value.trim() ? 'Erro: informe um e-mail válido, como nome@empresa.com.br.' : 'Erro: informe o e-mail da sua conta.');
    campo.focus();
    return;
  }
  marcarOcupado(botao);
  await espera(800);
  liberar(botao);
  telaEntrada.querySelector('[data-email-enviado]').textContent = campo.value.trim();
  irParaEtapaEntrada('enviado');
});
formularioEsqueci.querySelector('#email-esqueci').addEventListener('input', (evento) => limparErroCampo(evento.target, formularioEsqueci.querySelector('#erro-email-esqueci')));

const formularioNovaSenha = document.querySelector('#formulario-nova-senha');
const campoNovaSenha = formularioNovaSenha.querySelector('#nova-senha');
const campoConfirmarSenha = formularioNovaSenha.querySelector('#confirmar-senha');
function atualizarRegrasSenha() {
  const regra = formularioNovaSenha.querySelector('[data-regra="tamanho"]');
  const ok = campoNovaSenha.value.length >= 12 && campoNovaSenha.value.length <= 200;
  regra.classList.toggle('cumprida', ok);
  regra.querySelector('use').setAttribute('href', ok ? '#i-sucesso' : '#i-info');
  regra.querySelector('span').textContent = `De 12 a 200 caracteres · ${campoNovaSenha.value.length} ${campoNovaSenha.value.length === 1 ? 'caractere' : 'caracteres'}${ok ? ', regra cumprida' : ''}`;
}
campoNovaSenha.addEventListener('input', () => {
  limparErroCampo(campoNovaSenha, formularioNovaSenha.querySelector('#erro-nova-senha'));
  atualizarRegrasSenha();
});
campoConfirmarSenha.addEventListener('input', () => limparErroCampo(campoConfirmarSenha, formularioNovaSenha.querySelector('#erro-confirmar-senha')));
atualizarRegrasSenha();
formularioNovaSenha.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  const botao = formularioNovaSenha.querySelector('button[type="submit"]');
  if (estaOcupado(botao)) return;
  const erroSenhaNova = formularioNovaSenha.querySelector('#erro-nova-senha');
  const erroConfirmar = formularioNovaSenha.querySelector('#erro-confirmar-senha');
  const resumo = formularioNovaSenha.querySelector('#erros-nova-senha');
  limparErroCampo(campoNovaSenha, erroSenhaNova);
  limparErroCampo(campoConfirmarSenha, erroConfirmar);
  resumo.hidden = true;
  const comErro = [];
  if (campoNovaSenha.value.length < 12) {
    mostrarErroCampo(campoNovaSenha, erroSenhaNova, 'Erro: a senha precisa ter pelo menos 12 caracteres.');
    comErro.push(campoNovaSenha);
  }
  if (campoConfirmarSenha.value !== campoNovaSenha.value) {
    mostrarErroCampo(campoConfirmarSenha, erroConfirmar, 'Erro: a confirmação não é igual à nova senha.');
    comErro.push(campoConfirmarSenha);
  }
  if (comErro.length) {
    mostrarResumo(resumo, `Não foi possível salvar: ${comErro.length} ${comErro.length === 1 ? 'campo precisa' : 'campos precisam'} de correção.`);
    comErro[0].focus();
    return;
  }
  marcarOcupado(botao);
  await espera(800);
  liberar(botao);
  formularioNovaSenha.reset();
  atualizarRegrasSenha();
  irParaEtapaEntrada('entrar');
  resultadoEntrar.textContent = 'Senha redefinida nesta demonstração. Entre com a nova senha; nada foi salvo.';
});

/* Apresentação da marca na entrada, uma vez por sessão, em 850 ms: o A verde aparece (0–220 ms), a travessa completa
   o símbolo (180–420 ms), o nome do logotipo escolhido se revela ao lado (380–640 ms) e o slogan entra (600–850 ms).
   O símbolo não se move nem é trocado por outro A. A marca tem nome acessível e o formulário funciona desde o início.
   Sem brilho, gradiente nem efeito luminoso; com movimento reduzido, o estado final aparece direto. */
const bannerEntrada = document.querySelector('[data-entrada-animada]');
const logoEntrada = document.querySelector('[data-logo-entrada]');
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
const CHAVE_APRESENTACAO = 'apollo.identidade.apresentacao-vista';
const DURACAO_APRESENTACAO = 850;
let inicioApresentacao = 0;

function montarLogoEntrada(id) {
  const logo = montarMarca(id, 40);
  logo.classList.add('logo-banner');
  logoEntrada.replaceChildren(logo);
  ajustarCaixasTexto(logoEntrada);
}

function apresentarMarca() {
  if (movimentoReduzido.matches) return false;
  bannerEntrada.classList.remove('apresentando');
  void bannerEntrada.getBoundingClientRect();
  inicioApresentacao = performance.now();
  bannerEntrada.classList.add('apresentando');
  return true;
}
// A última etapa encerra a apresentação; a duração medida fica registrada para a validação da prévia.
bannerEntrada.addEventListener('animationend', (evento) => {
  if (!evento.target.matches('.apoio-banner')) return;
  bannerEntrada.dataset.duracaoMedida = String(Math.round(performance.now() - inicioApresentacao));
  bannerEntrada.classList.remove('apresentando');
});

function apresentacaoJaVista() {
  try { return sessionStorage.getItem(CHAVE_APRESENTACAO) === '1'; } catch { return false; }
}
if (!apresentacaoJaVista() && 'IntersectionObserver' in window) {
  const observador = new IntersectionObserver((entradas) => {
    if (!entradas.some((entrada) => entrada.isIntersecting)) return;
    observador.disconnect();
    apresentarMarca();
    try { sessionStorage.setItem(CHAVE_APRESENTACAO, '1'); } catch { /* sem sessão: repete na próxima visita */ }
  }, { threshold: 0.5 });
  observador.observe(bannerEntrada);
}
const botaoRepetirAnimacao = document.querySelector('[data-repetir-animacao]');
botaoRepetirAnimacao.addEventListener('click', () => {
  if (!apresentarMarca()) resultadoEntrar.textContent = 'Apresentação desligada: o sistema pede movimento reduzido, então a marca aparece no estado final.';
});

/* ===== Marca: alternativas avaliadas, em tamanho real ===== */
// Pernas e travessa com classes próprias: a entrada anima uma de cada vez, sem mover o símbolo.
const SIMBOLO_RAIO = '<path class="logo-pernas" mask="url(#mascara-raio)" d="M5 28 13.8 4h4.4L27 28h-4.6L16 10.55 9.6 28z"/><path class="logo-raio" d="M7.5 22.41 27 15v2.8L7.5 25.21z"/>';
const SIMBOLO_CONTIDO = '<path class="logo-pernas" d="M5 28 13.8 4h4.4L27 28h-4.6L16 10.55 9.6 28z"/><path class="logo-raio" d="M7.5 22.26 22.5 16.5v3L7.5 25.26z"/>';
// Símbolo desenhado para 16 px (mesma geometria dos arquivos de favicon), sem o nome.
const SIMBOLO_16 = {
  contido: '<path d="M2 15 6.5 1h3L14 15h-3L8 5.6 5 15z"/><path d="M3.5 11.48 11.6 8.37v2L3.5 13.48z"/>',
  raio: '<path d="M2 15 6.5 1h3L14 15h-3L8 5.6 5 15z"/><path d="M3.5 11.03 14 7.35v2.2L3.5 13.23z"/>',
};
const PALAVRA_REFINADA = '<path fill="currentColor" d="M39.5 35 46.32 16.4h3L56.14 35h-3.62L47.82 22.18 43.12 35zm3.9-7.1h8.8v3h-8.8z"/><g fill="none" stroke="currentColor" stroke-width="3.4"><path d="M60.34 35V18.1h4.4a4.9 4.9 0 0 1 0 9.8h-4.4M99.24 16.4v16.9h8.6M112.04 16.4v16.9h8.6"/><circle cx="83.94" cy="25.7" r="7.9"/><circle cx="131.74" cy="25.7" r="7.9"/></g>';
const SIMBOLO_GRANDE = 'translate(-3.75 0) scale(1.25)';
const SIMBOLO_MENOR = 'translate(-4.4167 4.6667) scale(1.08333)';
const PALAVRA_MAIOR = 'translate(35.33 35) scale(1.1828) translate(-39.5 -35)';
const FAVICON_CONTIDO = 'marca/apollo-favicon-16.svg';
const FAVICON_RAIO = 'marca/alternativas/meridiano-raio-aparente-favicon-16.svg';
const DESENHO_APARENTE = { caixa: [1.5, 4, 141, 32], maiuscula: 18.6, simbolo: SIMBOLO_RAIO, ts: SIMBOLO_GRANDE, palavra: PALAVRA_REFINADA };
const DESENHO_CONTIDO = { ...DESENHO_APARENTE, simbolo: SIMBOLO_CONTIDO };
const DESENHO_MISTO = { caixa: [0, 8, 156, 28], maiuscula: 22, simbolo: SIMBOLO_CONTIDO, ts: SIMBOLO_MENOR, texto: true };
// Adotada em 01/12/2026: a mesma opção (c), com as letras em contorno (marca/desenho-all-apollo.js, gerado por
// scripts/gerar-logotipo.mjs junto com marca/apollo-logo-*.svg). A caixa inclui a descendente do "p"; a altura
// pedida continua valendo para as 28 unidades do símbolo. Sem o arquivo, volta ao texto na fonte da página.
const CONTORNO_ALL_APOLLO = window.DESENHO_ALL_APOLLO;
const DESENHO_ALL_APOLLO = CONTORNO_ALL_APOLLO
  ? { caixa: CONTORNO_ALL_APOLLO.caixa, maiuscula: 21.7, simbolo: SIMBOLO_CONTIDO, ts: SIMBOLO_MENOR, contorno: CONTORNO_ALL_APOLLO }
  : DESENHO_MISTO;
const DESENHO_B = { caixa: [0, 8, 157, 28], maiuscula: 22, simbolo: SIMBOLO_RAIO, ts: SIMBOLO_MENOR, palavra: PALAVRA_REFINADA, tp: PALAVRA_MAIOR };
const DESENHO_MERIDIANO = { ...DESENHO_B, simbolo: SIMBOLO_CONTIDO };
const MODELOS_MARCA = [
  ['meridiano', 'Meridiano · APOLLO', DESENHO_MERIDIANO],
  ['meridiano-misto', 'Meridiano · Apollo', DESENHO_MISTO],
  ['all', 'A + LL · APOLLO', DESENHO_MERIDIANO, 'cor'],
  ['all-misto', 'A + LL · Apollo (Space Grotesk)', DESENHO_ALL_APOLLO, 'cor'],
  ['all-inter', 'A + LL · Apollo (Inter)', { ...DESENHO_MISTO, fonte: 'inter' }, 'cor'],
  ['all-sistema', 'A + LL · Apollo (fonte do sistema)', { ...DESENHO_MISTO, fonte: 'sistema' }, 'cor'],
  ['all-aparente', 'A + LL · raio aparente', DESENHO_APARENTE, 'cor'],
  ['all-presenca', 'A + LL · nome com mais presença', DESENHO_B, 'cor'],
  ['all-contido', 'A + LL · raio contido', DESENHO_CONTIDO, 'cor'],
  ['all-amplo', 'A + LL · raio aparente na entrada', DESENHO_MERIDIANO, 'ampla'],
  ['all-mono', 'A + LL · monocromática', DESENHO_MERIDIANO, 'mono'],
  ['all-peso', 'A + LL · peso nos L', DESENHO_MERIDIANO, 'peso'],
  ['all-forma', 'A + LL · ligadura nos L', DESENHO_MERIDIANO, 'forma'],
];
const ALTURAS_MARCA = [24, 28, 32, 48];

function arquivoMarca(escuro, claro, proporcao, maiuscula) {
  return (altura) => {
    const largura = Math.round(altura * proporcao);
    return [
      el('img', { class: 'so-escuro', src: escuro, alt: '', width: largura, height: altura }),
      el('img', { class: 'so-claro', src: claro, alt: '', width: largura, height: altura }),
      el('small', {}, `maiúscula ${((altura * maiuscula)).toFixed(0)} px`),
    ];
  };
}

function desenhoMarca(desenho) {
  return (altura) => [svgMarca(desenho, altura), el('small', {}, `maiúscula ${((altura * desenho.maiuscula) / desenho.caixa[3]).toFixed(0)} px`)];
}

const MERIDIANO_ESCURO = 'marca/alternativas/meridiano-logo-escuro.svg';
const MERIDIANO_CLARO = 'marca/alternativas/meridiano-logo-claro.svg';
const OPCOES_MARCA = [
  { nome: 'Meridiano: (d) com a proporção de (b)', etiqueta: 'Alternativa', favicon: FAVICON_CONTIDO,
    tamanho: arquivoMarca(MERIDIANO_ESCURO, MERIDIANO_CLARO, 157 / 28, 22 / 28),
    leitura: 'Adotada até 30/11/2026; desde 01/12/2026 é alternativa, com o mesmo símbolo do A + LL · Apollo. Arquivos em marca/alternativas/meridiano-logo-*.svg.' },
  { nome: '(a) Raio aparente refinado', favicon: FAVICON_RAIO,
    tamanho: desenhoMarca({ caixa: [1.5, 4, 141, 32], maiuscula: 18.6, simbolo: SIMBOLO_RAIO, ts: SIMBOLO_GRANDE, palavra: PALAVRA_REFINADA }),
    leitura: 'O raio sai da perna direita e, em 16 px, pode virar acento ou símbolo de moeda. O símbolo domina o nome.' },
  { nome: '(b) Nome com mais presença', favicon: FAVICON_RAIO, tamanho: desenhoMarca(DESENHO_B),
    leitura: 'Símbolo de 26 e maiúsculas de 22 unidades; o nome se lê melhor, mas o raio continua saindo do A.' },
  { nome: '(c) Caixa alta e baixa', favicon: FAVICON_RAIO,
    tamanho: desenhoMarca({ caixa: [0, 8, 140, 28], maiuscula: 22, simbolo: SIMBOLO_RAIO, ts: SIMBOLO_MENOR, texto: true }),
    leitura: 'Mais amigável, mas aproxima a marca de muitos produtos digitais e depende de outra fonte para o nome.' },
  { nome: '(d) Raio contido', favicon: FAVICON_CONTIDO,
    tamanho: desenhoMarca({ caixa: [1.5, 4, 141, 32], maiuscula: 18.6, simbolo: SIMBOLO_CONTIDO, ts: SIMBOLO_GRANDE, palavra: PALAVRA_REFINADA }),
    leitura: 'As pontas do raio ficam dentro das pernas; lê-se um A em qualquer tamanho. Sozinha, mantém o nome pequeno.' },
  { nome: '(e) Raio aparente só em tamanhos grandes', favicon: FAVICON_CONTIDO, comparacao: true,
    tamanho: (altura) => (altura >= 48 ? desenhoMarca(DESENHO_B)(altura) : arquivoMarca(MERIDIANO_ESCURO, MERIDIANO_CLARO, 157 / 28, 22 / 28)(altura)),
    leitura: 'Só para comparação: versão contida no favicon e no menu, raio aparente na entrada e no banner (coluna de 48 px). Exige dois desenhos e traz de volta a leitura de acento onde a marca é maior. Não muda a adoção.' },
];

// "A + LL": os dois L na cor do A. Todas as famílias e proporções da tabela anterior, em "APOLLO" e em "Apollo",
// nas mesmas escalas, em fundo escuro, fundo claro e monocromia. Decidido em 01/12/2026: adotada a (c), A + LL · Apollo.
const ALT = 'marca/alternativas/meridiano-all-logo';
const OPCOES_ALL = [
  { id: 'all-misto', nome: 'A + LL · Apollo, Space Grotesk (c)', etiqueta: 'Adotada', favicon: 'contido', arquivo: 'apollo-logo-*.svg',
    leitura: 'Adotada em 01/12/2026. Os “ll” minúsculos verdes se leem como par em qualquer escala. Letras em contorno no arquivo, geradas da Space Grotesk 600.' },
  { id: 'meridiano', nome: 'Meridiano · APOLLO', etiqueta: 'Alternativa', favicon: 'contido', arquivo: 'alternativas/meridiano-logo-*.svg',
    leitura: 'Padrão até 30/11/2026: verde só no símbolo; o nome lê “APOLLO” na cor do texto.' },
  { id: 'meridiano-misto', nome: 'Meridiano · Apollo', etiqueta: 'Referência', favicon: 'contido',
    leitura: 'Referência em caixa alta e baixa (Space Grotesk), sem destaque nos L.' },
  { id: 'all', nome: 'A + LL · APOLLO, proporção do Meridiano', etiqueta: 'Alternativa', favicon: 'contido', arquivo: 'alternativas/meridiano-all-logo-*.svg',
    leitura: 'Em 24 px os dois L verdes já se destacam; “ALL” se lê a partir de 28 px. Sem explicação, pode parecer destaque decorativo.' },
  { id: 'all-presenca', nome: 'A + LL · APOLLO, nome com mais presença (b)', favicon: 'raio',
    leitura: 'Nome grande e raio aparente; o verde dos L pesa quase tanto quanto o símbolo.' },
  { id: 'all-aparente', nome: 'A + LL · APOLLO, raio aparente (a)', favicon: 'raio',
    leitura: 'Símbolo domina; os L verdes ficam pequenos e a leitura “ALL” só aparece a partir de 32 px.' },
  { id: 'all-contido', nome: 'A + LL · APOLLO, raio contido (d)', favicon: 'contido',
    leitura: 'Mesmo símbolo do adotado com nome menor; os L verdes perdem força em 24 px.' },
  { id: 'all-amplo', nome: 'A + LL · APOLLO, raio aparente só em 48 px (e)', favicon: 'contido',
    leitura: 'Raio contido até 32 px e aparente em 48 px; exige dois desenhos.' },
  { id: 'all-inter', nome: 'A + LL · Apollo, Inter', favicon: 'contido',
    leitura: 'Mais neutra e igual à interface; os “ll” estreitos somem um pouco em 24 px.' },
  { id: 'all-sistema', nome: 'A + LL · Apollo, fonte do sistema', favicon: 'contido',
    leitura: 'Muda de aparelho para aparelho: só serve para comparação, não para arquivo.' },
  { id: 'all-peso', nome: 'A + LL sem cor · APOLLO, por peso', modos: ['mono'], favicon: 'contido', arquivo: 'alternativas/meridiano-all-logo-mono-peso-*.svg',
    leitura: 'LL com o traço das pernas do A (4,6 contra 3,4). Perceptível a partir de 24 px e mais clara em 28 e 32 px; lê-se como ênfase, menos que a cor.' },
  { id: 'all-forma', nome: 'A + LL sem cor · APOLLO, por forma (ligadura)', modos: ['mono'], favicon: 'contido', arquivo: 'alternativas/meridiano-all-logo-mono-ligadura-*.svg',
    leitura: 'LL com base única. Agrupa sem cor nem peso a partir de 24 px, mas muda o desenho do nome e lembra um “U” deitado em tamanhos pequenos.' },
];
const opcaoAll = (id) => OPCOES_ALL.find((opcao) => opcao.id === id) ?? OPCOES_ALL[0];

// Símbolo sozinho para 16 px: o favicon nunca leva o nome, em nenhuma variante.
function simbolo16(tipo, { mono = false } = {}) {
  const svg = `<svg xmlns="${SVG}" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><g fill="${mono ? 'currentColor' : 'var(--marca-simbolo)'}">${SIMBOLO_16[tipo]}</g></svg>`;
  return document.createRange().createContextualFragment(svg).firstElementChild;
}

const palcoAll = document.querySelector('[data-palco-all]');
const corpoAll = document.querySelector('#comparacao-all tbody');
function renderizarComparacaoAll() {
  const modo = document.querySelector('input[name="modo-all"]:checked')?.value ?? 'escuro';
  const mono = modo === 'mono';
  // Escuro e claro usam o fundo próprio; a monocromia segue o tema da página.
  if (mono) palcoAll.removeAttribute('data-tema');
  else palcoAll.dataset.tema = modo;
  corpoAll.replaceChildren(...OPCOES_ALL.filter((opcao) => !opcao.modos || opcao.modos.includes(modo)).map((opcao) => {
    const leitura = mono && !opcao.modos && opcao.id.startsWith('all')
      ? `Sem cor, os L ficam iguais às outras letras e a leitura “ALL” desaparece. ${opcao.leitura}`
      : opcao.leitura;
    const linha = el('tr', {},
      el('th', { scope: 'row' }, opcao.nome, opcao.etiqueta && el('span', { class: 'etiqueta-neutra' }, opcao.etiqueta)),
      el('td', { 'data-rotulo': '16 px' }, el('div', { class: 'celula-marca' }, simbolo16(opcao.favicon, { mono }), el('small', {}, 'só o símbolo'))));
    for (const altura of ALTURAS_MARCA) linha.append(el('td', { 'data-rotulo': `${altura} px` }, el('div', { class: 'celula-marca' }, montarMarca(opcao.id, altura, { mono }))));
    linha.append(el('td', { 'data-rotulo': 'Leitura' }, leitura, opcao.arquivo && el('small', { class: 'arquivo-marca' }, el('code', {}, `marca/${opcao.arquivo}`))));
    return linha;
  }));
  ajustarCaixasTexto(corpoAll);
}

// A caixa dos logotipos com o nome em texto ("Apollo") acompanha a largura real da fonte carregada.
function ajustarCaixasTexto(container) {
  for (const texto of container.querySelectorAll('svg .marca-texto')) {
    const svg = texto.ownerSVGElement;
    if (!svg.getClientRects().length) continue;
    const caixa = texto.getBBox();
    if (!caixa.width) continue;
    const [x, y, , altura] = svg.getAttribute('viewBox').split(' ').map(Number);
    const largura = Math.ceil(caixa.x + caixa.width + 1 - x);
    svg.setAttribute('viewBox', `${x} ${y} ${largura} ${altura}`);
    svg.setAttribute('width', String(Math.round((Number(svg.getAttribute('height')) * largura) / altura)));
  }
}

function montarMarca(id, alturaPedida, { mono = false } = {}) {
  const [, , modelo, variante] = MODELOS_MARCA.find(([chave]) => chave === id) ?? MODELOS_MARCA[0];
  const desenho = variante === 'ampla' && alturaPedida >= 48 ? DESENHO_B : modelo;
  const [x, y, largura, alturaCaixa] = desenho.caixa;
  // A altura pedida vale para as 28 unidades do símbolo; uma caixa maior (descendente do "p") cresce junto.
  const proporcaoCaixa = alturaCaixa / 28;
  const altura = Math.round(alturaPedida * proporcaoCaixa);
  const cor = mono || variante === 'mono' ? 'currentColor' : 'var(--marca-simbolo)';
  const corL = ['cor', 'ampla'].includes(variante) ? cor : 'currentColor';
  const caminhoL = 'M99.24 16.4v16.9h8.6M112.04 16.4v16.9h8.6';
  // Peso e forma repetem a geometria dos arquivos de marca/alternativas/.
  const tracoL = { forma: 'M99.24 16.4v16.9h21.4M112.04 16.4v16.9', peso: 'M99.84 16.4v16.3h8.6M112.64 16.4v16.3h8.6' }[variante] ?? caminhoL;
  const palavra = desenho.palavra?.replace(caminhoL, '');
  const fonte = desenho.fonte ? ` marca-palavra-${desenho.fonte}` : '';
  const nome = desenho.contorno
    ? `<path fill="currentColor" d="${desenho.contorno.nome}"/><path class="logo-ll" fill="${corL}" d="${desenho.contorno.ll}"/>`
    : desenho.texto
      ? `<text x="35.33" y="35" class="marca-texto${fonte}" font-size="31" fill="currentColor">Apo<tspan class="logo-ll" fill="${corL}">ll</tspan>o</text>`
      : `<g transform="${desenho.tp ?? ''}">${palavra}<path class="logo-ll" d="${tracoL}" fill="none" stroke="${corL}" stroke-width="${variante === 'peso' ? 4.6 : 3.4}"/></g>`;
  const proporcao = largura / alturaCaixa;
  const svg = `<svg xmlns="${SVG}" viewBox="${x} ${y} ${largura} ${alturaCaixa}" width="${Math.round(altura * proporcao)}" height="${altura}" style="--proporcao-caixa: ${proporcaoCaixa}" aria-hidden="true" focusable="false"><g transform="${desenho.ts}" fill="${cor}"><g class="marca-simbolo-apresentacao">${desenho.simbolo}</g></g><g class="logo-nome">${nome}</g></svg>`;
  const elemento = document.createRange().createContextualFragment(svg).firstElementChild;
  if (desenho.simbolo === SIMBOLO_RAIO) {
    const mascara = document.querySelector('#mascara-raio');
    if (mascara) {
      const copia = mascara.cloneNode(true);
      copia.id = `mascara-aparencia-${++sequencia}`;
      elemento.prepend(copia);
      elemento.querySelector('[mask]').setAttribute('mask', `url(#${copia.id})`);
    }
  }
  return elemento;
}

function svgMarca(opcao, altura) {
  const [x, y, largura, alturaCaixa] = opcao.caixa;
  const conteudo = opcao.texto
    ? '<text x="35.33" y="35" class="marca-texto" font-size="31" fill="currentColor">Apollo</text>'
    : `<g transform="${opcao.tp ?? ''}">${opcao.palavra}</g>`;
  const html = `<svg xmlns="${SVG}" viewBox="${x} ${y} ${largura} ${alturaCaixa}" height="${altura}" width="${Math.round((altura * largura) / alturaCaixa)}" aria-hidden="true" focusable="false"><g transform="${opcao.ts}" style="fill: var(--marca-simbolo)">${opcao.simbolo}</g>${conteudo}</svg>`;
  return document.createRange().createContextualFragment(html).firstElementChild;
}

const corpoMarcas = document.querySelector('#comparacao-marcas tbody');
corpoMarcas.replaceChildren(...OPCOES_MARCA.map((opcao) => {
  const linha = el('tr', { class: opcao.etiqueta ? 'recomendada' : 'em-avaliacao' },
    el('th', { scope: 'row' }, opcao.nome, opcao.etiqueta && el('span', { class: 'etiqueta-neutra' }, opcao.etiqueta), opcao.comparacao && el('span', { class: 'etiqueta-neutra' }, 'Só comparação')),
    el('td', { 'data-rotulo': '16 px' }, el('div', { class: 'celula-marca' }, el('img', { src: opcao.favicon, alt: '', width: 16, height: 16 }), el('small', {}, 'favicon'))));
  for (const altura of ALTURAS_MARCA) linha.append(el('td', { 'data-rotulo': `${altura} px` }, el('div', { class: 'celula-marca' }, opcao.tamanho(altura))));
  linha.append(el('td', { 'data-rotulo': 'Leitura' }, opcao.leitura));
  return linha;
}));

// A caixa da opção (c) acompanha a largura real do texto depois que a fonte carrega.
document.fonts.ready.then(() => {
  const textos = corpoMarcas.querySelectorAll('.marca-texto');
  if (!textos.length) return;
  const caixa = textos[0].getBBox();
  const largura = Math.ceil(caixa.x + caixa.width + 1);
  for (const texto of textos) {
    const svg = texto.ownerSVGElement;
    svg.setAttribute('viewBox', `0 8 ${largura} 28`);
    svg.setAttribute('width', String(Math.round((Number(svg.getAttribute('height')) * largura) / 28)));
  }
});

for (const opcao of document.querySelectorAll('input[name="modo-all"]')) opcao.addEventListener('change', renderizarComparacaoAll);
renderizarComparacaoAll();
document.fonts.ready.then(() => {
  ajustarCaixasTexto(corpoAll);
  aplicarMarcaAtiva();
});

/* ===== Referência: tokens e contraste lidos dos valores efetivos do CSS ===== */
const TOKENS = [
  ['Fundo', 'superficie-pagina'],
  ['Superfície', 'superficie'],
  ['Superfície sutil e hover', 'superficie-sutil'],
  ['Superfície pressionada', 'superficie-pressionada', true],
  ['Divisória decorativa', 'borda'],
  ['Contorno de controle', 'borda-forte'],
  ['Texto principal', 'texto'],
  ['Texto secundário', 'texto-secundario'],
  ['Texto terciário', 'texto-terciario'],
  ['Ação primária', 'acao'],
  ['Ação em hover', 'acao-hover'],
  ['Ação pressionada', 'acao-pressionado', true],
  ['Texto sobre ação', 'acao-texto'],
  ['Seleção', 'acao-sutil'],
  ['Foco, neutro', 'foco'],
  ['Perigo', 'perigo', true],
  ['Perigo em hover', 'perigo-hover', true],
  ['Perigo pressionado', 'perigo-pressionado', true],
  ['Texto sobre perigo', 'perigo-texto', true],
  ['Atenção (botão)', 'atencao', true],
  ['Atenção em hover', 'atencao-hover', true],
  ['Atenção pressionado', 'atencao-pressionado', true],
  ['Texto sobre atenção', 'atencao-texto', true],
  ['Informação · texto', 'info-texto', true],
  ['Informação · fundo', 'info-fundo', true],
  ['Sucesso · texto', 'sucesso-texto'],
  ['Sucesso · fundo', 'sucesso-fundo'],
  ['Atenção e ação humana · texto', 'aviso-texto'],
  ['Atenção e ação humana · fundo', 'aviso-fundo'],
  ['Erro e falha · texto', 'erro-texto'],
  ['Erro e falha · fundo', 'erro-fundo'],
];

function lerTokens(tema) {
  const sonda = el('div', { 'data-tema': tema, hidden: true });
  document.body.append(sonda);
  const estilo = getComputedStyle(sonda);
  const valores = Object.fromEntries(TOKENS.map(([, token]) => [token, estilo.getPropertyValue(`--ap-${token}`).trim().toUpperCase()]));
  sonda.remove();
  return valores;
}

function luminancia(hex) {
  const canais = [1, 3, 5].map((indice) => parseInt(hex.slice(indice, indice + 2), 16) / 255)
    .map((valor) => (valor <= 0.03928 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4));
  return 0.2126 * canais[0] + 0.7152 * canais[1] + 0.0722 * canais[2];
}

function contraste(a, b) {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (maior + 0.05) / (menor + 0.05);
}

const SUPERFICIES = ['superficie-pagina', 'superficie', 'superficie-sutil'];
const FUNDOS_ESTADO = ['info-fundo', 'sucesso-fundo', 'aviso-fundo', 'erro-fundo', 'acao-sutil', 'superficie-pressionada'];
// [rótulo, mínimo WCAG, alvo interno, primeiro plano, fundos]
const PARES_CONTRASTE = [
  ['Texto principal e links / superfícies', 4.5, 4.8, 'texto', SUPERFICIES],
  ['Texto secundário / superfícies', 4.5, 4.8, 'texto-secundario', SUPERFICIES],
  ['Texto terciário / superfícies', 4.5, 4.8, 'texto-terciario', SUPERFICIES],
  ['Texto principal / seleção', 4.5, 4.8, 'texto', ['acao-sutil']],
  ['Texto principal / superfície pressionada', 4.5, 4.8, 'texto', ['superficie-pressionada']],
  ['Texto do botão primário / normal', 4.5, 4.8, 'acao-texto', ['acao']],
  ['Texto do botão primário / hover', 4.5, 4.8, 'acao-texto', ['acao-hover']],
  ['Texto do botão primário / pressionado', 4.5, 4.8, 'acao-texto', ['acao-pressionado']],
  ['Texto do botão de perigo / normal', 4.5, 4.8, 'perigo-texto', ['perigo']],
  ['Texto do botão de perigo / hover', 4.5, 4.8, 'perigo-texto', ['perigo-hover']],
  ['Texto do botão de perigo / pressionado', 4.5, 4.8, 'perigo-texto', ['perigo-pressionado']],
  ['Texto do botão atenção / normal', 4.5, 4.8, 'atencao-texto', ['atencao']],
  ['Texto do botão atenção / hover', 4.5, 4.8, 'atencao-texto', ['atencao-hover']],
  ['Texto do botão atenção / pressionado', 4.5, 4.8, 'atencao-texto', ['atencao-pressionado']],
  ['Informação / fundo de informação', 4.5, 4.8, 'info-texto', ['info-fundo']],
  ['Sucesso / fundo de sucesso', 4.5, 4.8, 'sucesso-texto', ['sucesso-fundo']],
  ['Ação humana e atenção (laranja) / fundo de atenção', 4.5, 4.8, 'aviso-texto', ['aviso-fundo']],
  ['Ação humana e atenção (laranja) / superfícies', 4.5, 4.8, 'aviso-texto', SUPERFICIES],
  ['Erro e falha (vermelho) / fundo de erro', 4.5, 4.8, 'erro-texto', ['erro-fundo']],
  ['Erro e falha (vermelho) / superfícies', 4.5, 4.8, 'erro-texto', SUPERFICIES],
  ['Dica (tooltip) / fundo invertido', 4.5, 4.8, 'superficie-pagina', ['texto']],
  ['Borda de controle / superfícies', 3, 3, 'borda-forte', SUPERFICIES],
  ['Contorno do item ativo / seleção', 3, 3, 'borda-forte', ['acao-sutil']],
  ['Contorno do segmento escolhido / seleção', 3, 3, 'texto', ['acao-sutil']],
  ['Anel de foco / superfícies, seleção e fundos de estado', 3, 3, 'foco', [...SUPERFICIES, ...FUNDOS_ESTADO]],
  ['Barra de progresso / trilho', 3, 3, 'acao', ['superficie-sutil']],
  ['Botão primário normal / superfícies', 3, 3, 'acao', SUPERFICIES],
  ['Botão de perigo normal / superfícies', 3, 3, 'perigo', SUPERFICIES],
  ['Botão atenção normal / superfícies', 3, 3, 'atencao', SUPERFICIES],
  // Informativo: o rótulo em texto identifica o botão, então o 1.4.11 não exige contraste do fundo nesses estados.
  ['Hover e pressionado do primário / superfícies (informativo)', null, null, ['acao-hover', 'acao-pressionado'], SUPERFICIES],
  ['Hover e pressionado do perigo / superfícies (informativo)', null, null, ['perigo-hover', 'perigo-pressionado'], SUPERFICIES],
  // Separação sem depender do matiz: quanto o laranja é mais claro que o vermelho (informativo).
  ['Atenção normal × perigo normal, só luminância (informativo)', null, null, 'atencao', ['perigo']],
  // Desabilitado é um estado à parte (a WCAG não exige contraste de controle inativo): legível, mas sem a cor da variante.
  ['Rótulo desabilitado / fundo desabilitado (estado distinto: legível, ≥ 3:1)', 3, 3, 'texto-terciario', ['superficie-sutil']],
  ['Rótulo desabilitado × rótulo ativo do atenção (informativo)', null, null, 'texto-terciario', ['atencao-texto']],
  ['Símbolo da marca / fundo e superfície', 3, 3, 'acao', ['superficie-pagina', 'superficie']],
];

function menorContraste(valores, frentes, fundos) {
  const lista = Array.isArray(frentes) ? frentes : [frentes];
  return Math.min(...lista.flatMap((frente) => fundos.map((fundo) => contraste(valores[frente], valores[fundo]))));
}

function renderizarReferencia() {
  const temas = { escuro: lerTokens('escuro'), claro: lerTokens('claro') };
  document.querySelector('[data-tabela-paleta]').replaceChildren(...TOKENS.map(([rotulo, token, novo]) => {
    const amostra = () => el('span', { class: 'amostra-cor', style: `--cor-amostra: var(--ap-${token})`, 'aria-hidden': 'true' });
    return el('tr', {},
      el('th', { scope: 'row' }, rotulo, el('code', {}, `--ap-${token}`), novo && el('span', { class: 'etiqueta-neutra' }, 'Novo')),
      el('td', { 'data-tema': 'escuro' }, amostra(), el('code', {}, temas.escuro[token])),
      el('td', { 'data-tema': 'claro' }, amostra(), el('code', {}, temas.claro[token])));
  }));
  const formatar = (valor) => `${valor.toFixed(2).replace('.', ',')}:1`;
  document.querySelector('[data-tabela-contraste]').replaceChildren(...PARES_CONTRASTE.map(([rotulo, minimo, alvo, frente, fundos]) => {
    const celula = (tema) => {
      const valor = menorContraste(temas[tema], frente, fundos);
      if (minimo == null) return el('td', {}, formatar(valor));
      const classe = valor < minimo ? 'abaixo' : valor < alvo ? 'margem' : '';
      const texto = formatar(valor) + (valor < minimo ? ' (abaixo do mínimo)' : valor < alvo ? ' (abaixo do alvo de 4,8:1)' : '');
      return el('td', { class: classe }, texto);
    };
    return el('tr', {}, el('th', { scope: 'row' }, rotulo), el('td', {}, minimo == null ? 'não exigido' : `${String(minimo).replace('.', ',')}:1`), celula('escuro'), celula('claro'));
  }));
}

/* Família atenção: botão nos seis estados, aviso e etiqueta, nos dois temas, com o contraste do rótulo de cada um. */
const formatarRazao = (valor) => `${valor.toFixed(2).replace('.', ',')}:1`;
function renderizarFamiliaAtencao() {
  const destino = document.querySelector('[data-familia-atencao]');
  if (!destino) return;
  const estadosBotao = [
    ['Normal', '', 'atencao'],
    ['Hover', 'forcar-hover', 'atencao-hover'],
    ['Pressionado', 'forcar-pressionado', 'atencao-pressionado'],
    ['Foco', 'forcar-foco', 'atencao'],
    ['Desabilitado', 'forcar-desabilitado', 'superficie-sutil'],
    ['Carregando', '', 'atencao', true],
  ];
  destino.replaceChildren(...['escuro', 'claro'].map((tema) => {
    const valores = lerTokens(tema);
    const lista = el('ul', { class: 'estados-atencao', role: 'list' }, estadosBotao.map(([rotulo, classe, fundo, carregando]) => {
      const frente = classe === 'forcar-desabilitado' ? 'texto-terciario' : 'atencao-texto';
      const razao = contraste(valores[frente], valores[fundo]);
      const botao = el('span', { class: `botao atencao-acao ${classe}`.trim() }, criarIcone(carregando ? 'i-carregando' : 'i-atencao', carregando ? 'giro' : undefined), 'Informar a fonte');
      const criterio = classe === 'forcar-desabilitado' ? 'inativo, neutro' : razao >= 4.8 ? 'acima de 4,8:1' : 'abaixo de 4,8:1';
      return el('li', {}, botao, el('span', { class: 'metadados' }, `${rotulo} · ${formatarRazao(razao)} · ${criterio}`));
    }));
    const aviso = el('div', { class: 'faixa faixa-compacta faixa-atencao' }, criarIcone('i-atencao'),
      el('p', {}, el('strong', {}, 'Ação necessária:'), ' informe a fonte para liberar a aprovação.'));
    const etiqueta = el('span', { class: 'estado atencao' }, criarIcone('i-atencao'), 'Sem pareamento');
    const razaoAviso = contraste(valores['aviso-texto'], valores['aviso-fundo']);
    return el('section', { class: 'painel-tema', 'data-tema': tema, 'aria-label': `Família atenção, tema ${tema}` },
      el('h5', {}, tema === 'escuro' ? 'Tema escuro' : 'Tema claro'),
      lista,
      aviso,
      el('p', { class: 'linha-etiqueta' }, etiqueta, el('span', { class: 'metadados' }, `Aviso e etiqueta · ${formatarRazao(razaoAviso)} sobre o fundo tingido`)));
  }));
}

document.querySelector('[data-lista-etiquetas]').replaceChildren(...Object.keys(ESTADOS).map((chave) =>
  el('li', {}, etiquetaEstado(chave), el('span', {}, ESTADOS[chave].descricao))));

/* ===== Administração › Aparência (REGRAS §44; regras de personalização em 02_DESIGN §16) =====
   Uma aparência global para o Apollo. Fluxo: selecionar → visualizar (prévia ao vivo) → validar (contraste AA nos
   dois temas, bloqueia aplicar) → aplicar → restaurar o padrão. Só tokens semânticos e opções validadas: sem CSS
   livre, sem cor por componente. Persistência local ao navegador nesta demonstração. */
const CHAVE_APARENCIA = 'apollo.identidade.aparencia';
const CHAVE_RASCUNHO_APARENCIA = 'apollo.identidade.aparencia.rascunho';
const ESQUEMA_APARENCIA = 'apollo.aparencia';
const VERSAO_APARENCIA = 1;
// A aplicação oferece só as versões com arquivo pronto (all-misto, meridiano e all); a demonstração mantém as demais
// para comparação.
const LOGOTIPOS = ['all-misto', 'meridiano', 'all', 'all-presenca', 'all-aparente', 'all-contido', 'all-amplo', 'all-inter', 'all-sistema'];
const LOGOTIPO_PADRAO = 'all-misto';
const TOKENS_EDITAVEIS = [
  ['Ação', [['acao', 'Primária'], ['acao-hover', 'Primária em hover'], ['acao-texto', 'Texto sobre a primária']]],
  ['Fundo e superfícies', [['superficie-pagina', 'Fundo da página'], ['superficie', 'Superfície'], ['superficie-sutil', 'Superfície sutil e hover']]],
  ['Texto, bordas e foco', [['texto', 'Texto principal'], ['texto-secundario', 'Texto secundário'], ['borda', 'Divisória'], ['borda-forte', 'Contorno de controle'], ['foco', 'Foco']]],
  ['Estados', [['sucesso-texto', 'Sucesso · texto'], ['sucesso-fundo', 'Sucesso · fundo'], ['atencao', 'Atenção · botão'], ['aviso-texto', 'Atenção · texto'],
    ['aviso-fundo', 'Atenção · fundo'], ['erro-texto', 'Erro · texto'], ['erro-fundo', 'Erro · fundo'], ['info-texto', 'Informação · texto'], ['info-fundo', 'Informação · fundo']]],
];
const CHAVES_COR = TOKENS_EDITAVEIS.flatMap(([, itens]) => itens.map(([chave]) => chave));
const ROTULO_TOKEN = { ...Object.fromEntries(TOKENS_EDITAVEIS.flatMap(([, itens]) => itens)), 'atencao-texto': 'Rótulo do botão atenção (fixo)' };
// Opções validadas: cada uma fica dentro dos limites de 02_DESIGN §2.1 (raio até 12 px e na hierarquia
// etiqueta ≤ controle ≤ painel ≤ diálogo; controle de 32 a 40 px; corpo de 14 ou 15 px).
const OPCOES_FORMA = {
  fonte: ['Fonte da interface', {
    inter: ['Inter (padrão)', '"Inter Variable", system-ui, sans-serif'],
    'space-grotesk': ['Space Grotesk', '"Space Grotesk", "Inter Variable", system-ui, sans-serif'],
    sistema: ['Fonte do sistema', 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'],
  }],
  escala: ['Escala tipográfica', {
    padrao: ['Padrão · corpo de 14 px', { legenda: 0.75, auxiliar: 0.8125, corpo: 0.875, leitura: 1, secao: 1.125, pagina: 1.375 }],
    ampla: ['Ampla · corpo de 15 px', { legenda: 0.8125, auxiliar: 0.875, corpo: 0.9375, leitura: 1.0625, secao: 1.25, pagina: 1.5 }],
  }],
  densidade: ['Espaçamento e densidade', {
    padrao: ['Padrão · controles de 36 px', { controle: 2.25, compacto: 1.75 }],
    compacta: ['Compacta · controles de 32 px', { controle: 2, compacto: 1.5 }],
    confortavel: ['Confortável · controles de 40 px', { controle: 2.5, compacto: 2 }],
  }],
  raios: ['Raios', {
    reto: ['Reto (padrão) · etiqueta 2, controle 4, painel 0, diálogo 6', { pequeno: 2, controle: 4, painel: 0, dialogo: 6 }],
    suave: ['Suave · etiqueta 4, controle 6, painel 8, diálogo 12', { pequeno: 4, controle: 6, painel: 8, dialogo: 12 }],
    minimo: ['Mínimo · etiqueta 0, controle 2, painel 0, diálogo 4', { pequeno: 0, controle: 2, painel: 0, dialogo: 4 }],
  }],
};
const APARENCIA_PADRAO = Object.freeze({ esquema: ESQUEMA_APARENCIA, versao: VERSAO_APARENCIA, logotipo: LOGOTIPO_PADRAO,
  fonte: 'inter', escala: 'padrao', densidade: 'padrao', raios: 'reto', cores: { escuro: {}, claro: {} } });
const CORES_PADRAO = { escuro: lerTokens('escuro'), claro: lerTokens('claro') };
const hexValido = (valor) => /^#[0-9A-F]{6}$/i.test(valor ?? '');
const copiaAparencia = (aparencia) => JSON.parse(JSON.stringify(aparencia));

// Lê e saneia uma aparência (salva, rascunho ou importada): campos fora do esquema ou das opções voltam ao padrão.
function normalizarAparencia(valor) {
  const base = copiaAparencia(APARENCIA_PADRAO);
  if (!valor || typeof valor !== 'object' || valor.esquema !== ESQUEMA_APARENCIA || valor.versao !== VERSAO_APARENCIA) return base;
  if (LOGOTIPOS.includes(valor.logotipo)) base.logotipo = valor.logotipo;
  for (const campo of Object.keys(OPCOES_FORMA)) if (valor[campo] in OPCOES_FORMA[campo][1]) base[campo] = valor[campo];
  for (const tema of ['escuro', 'claro']) {
    for (const [chave, cor] of Object.entries(valor.cores?.[tema] ?? {})) {
      if (CHAVES_COR.includes(chave) && hexValido(cor) && cor.toUpperCase() !== CORES_PADRAO[tema][chave]) base.cores[tema][chave] = cor.toUpperCase();
    }
  }
  return base;
}

const coresDe = (aparencia, tema) => ({ ...CORES_PADRAO[tema], ...aparencia.cores[tema] });
const mesmaAparencia = (a, b) => JSON.stringify(normalizarAparencia(a)) === JSON.stringify(normalizarAparencia(b));
const ehPadrao = (aparencia) => mesmaAparencia(aparencia, APARENCIA_PADRAO);

function varsDe(aparencia, tema) {
  const cores = coresDe(aparencia, tema);
  const escala = OPCOES_FORMA.escala[1][aparencia.escala][1];
  const densidade = OPCOES_FORMA.densidade[1][aparencia.densidade][1];
  const raios = OPCOES_FORMA.raios[1][aparencia.raios][1];
  return {
    ...Object.fromEntries(CHAVES_COR.map((chave) => [`--ap-${chave}`, cores[chave]])),
    '--ap-fonte': OPCOES_FORMA.fonte[1][aparencia.fonte][1],
    ...Object.fromEntries(Object.entries(escala).map(([nome, valor]) => [`--ap-texto-${nome}`, `${valor}rem`])),
    '--ap-altura-controle': `${densidade.controle}rem`,
    '--ap-altura-controle-compacto': `${densidade.compacto}rem`,
    '--ap-raio-pequeno': `${raios.pequeno}px`,
    '--ap-raio': `${raios.controle}px`,
    '--ap-raio-painel': `${raios.painel}px`,
    '--ap-raio-dialogo': `${raios.dialogo}px`,
  };
}
const declaracoes = (vars) => Object.entries(vars).map(([nome, valor]) => `${nome}: ${valor};`).join(' ');

// Aparência ativa: vale para o produto simulado (painel, entrada, diálogos e avisos); a referência da página
// continua documentando o padrão Apollo.
const estiloAparencia = document.head.appendChild(el('style', { id: 'aparencia-ativa' }));
function aplicarAparenciaAtiva() {
  if (ehPadrao(aparenciaAtiva)) estiloAparencia.textContent = '';
  else {
    estiloAparencia.textContent = ['escuro', 'claro'].map((tema) =>
      `[data-tema="${tema}"] :is(.painel-editorial, .tela-entrada, .regiao-toasts), dialog[data-tema="${tema}"], .tela-entrada [data-tema="${tema}"] { ${declaracoes(varsDe(aparenciaAtiva, tema))} font-family: var(--ap-fonte); }`).join('\n')
      + '\n.painel-editorial, .tela-entrada, dialog { font-size: var(--ap-texto-corpo); }';
  }
  aplicarMarcaAtiva();
}

// Logotipo ativo no menu e na entrada, colorido nos dois temas (exceção de 02_DESIGN §2.1, 01/12/2026),
// e no favicon (só o símbolo).
function aplicarMarcaAtiva() {
  const id = aparenciaAtiva.logotipo;
  const marcaDemo = painelEditorial.querySelector('.marca-demo');
  for (const antigo of marcaDemo.querySelectorAll('.logo-completo')) antigo.remove();
  const logoMenu = montarMarca(id, 22);
  logoMenu.classList.add('logo-completo');
  marcaDemo.prepend(logoMenu);
  marcaDemo.dataset.logotipo = id;
  montarLogoEntrada(id);
  ajustarCaixasTexto(marcaDemo);
  const tipo = opcaoAll(id).favicon;
  const arquivos = tipo === 'raio'
    ? ['marca/alternativas/meridiano-raio-aparente-favicon-16.svg', 'marca/alternativas/meridiano-raio-aparente-favicon-16.svg']
    : ['marca/apollo-favicon-16.svg', 'marca/apollo-favicon.svg'];
  document.querySelectorAll('link[rel="icon"]').forEach((link, indice) => {
    link.href = arquivos[indice] ?? arquivos[1];
    link.dataset.logotipo = id;
  });
}

let aparenciaAtiva = normalizarAparencia(armazenamento.ler(CHAVE_APARENCIA));
let rascunhoAparencia = normalizarAparencia(armazenamento.ler(CHAVE_RASCUNHO_APARENCIA) ?? aparenciaAtiva);
let temaEdicaoAparencia = 'escuro';
let cenarioTema = 'completo';
const podeTema = (acao) => pode(`tema.${acao}`) && (cenarioTema === 'completo' || acao === 'visualizar');
aplicarAparenciaAtiva();

const PARES_APARENCIA = [
  ['Texto principal', 'texto', ['superficie-pagina', 'superficie', 'superficie-sutil'], 4.5],
  ['Texto secundário', 'texto-secundario', ['superficie-pagina', 'superficie', 'superficie-sutil'], 4.5],
  ['Texto sobre a primária', 'acao-texto', ['acao', 'acao-hover'], 4.5],
  ['Rótulo do botão atenção', 'atencao-texto', ['atencao'], 4.5],
  ['Sucesso', 'sucesso-texto', ['sucesso-fundo'], 4.5],
  ['Atenção', 'aviso-texto', ['aviso-fundo', 'superficie'], 4.5],
  ['Erro', 'erro-texto', ['erro-fundo', 'superficie'], 4.5],
  ['Informação', 'info-texto', ['info-fundo'], 4.5],
  ['Contorno de controle', 'borda-forte', ['superficie-pagina', 'superficie'], 3],
  ['Anel de foco', 'foco', ['superficie-pagina', 'superficie', 'superficie-sutil'], 3],
  ['Botão primário', 'acao', ['superficie-pagina', 'superficie'], 3],
];
function validarAparencia(aparencia) {
  return ['escuro', 'claro'].flatMap((tema) => {
    const cores = { ...coresDe(aparencia, tema), 'atencao-texto': CORES_PADRAO[tema]['atencao-texto'] };
    return PARES_APARENCIA.flatMap(([rotulo, frente, fundos, minimo]) => fundos.map((fundo) => {
      const valor = contraste(cores[frente], cores[fundo]);
      return { tema, rotulo, frente, fundo, valor, minimo, ok: valor >= minimo };
    }));
  });
}

const vistaAparencia = document.querySelector('#vista-aparencia');
const formularioAparencia = vistaAparencia.querySelector('[data-editor-aparencia]');
const amostraAparencia = vistaAparencia.querySelector('[data-amostra-aparencia]');
const nomeTema = (tema) => (tema === 'escuro' ? 'escuro' : 'claro');

function construirCamposAparencia() {
  vistaAparencia.querySelector('[data-opcoes-logotipo]').replaceChildren(...LOGOTIPOS.map((id) => el('label', { class: 'opcao-logotipo' },
    el('input', { type: 'radio', name: 'logotipo-aparencia', value: id }),
    el('span', { class: 'nome-logotipo' }, opcaoAll(id).nome, id === LOGOTIPO_PADRAO && el('span', { class: 'etiqueta-neutra' }, 'Padrão')),
    el('span', { class: 'amostra-logotipo', 'aria-hidden': 'true' }, montarMarca(id, 24), simbolo16(opcaoAll(id).favicon)),
    el('span', { class: 'metadados' }, opcaoAll(id).favicon === 'raio' ? 'Favicon com raio aparente' : 'Favicon: o mesmo símbolo do Meridiano'))));
  vistaAparencia.querySelector('[data-campos-forma]').replaceChildren(...Object.entries(OPCOES_FORMA).map(([campo, [rotulo, opcoes]]) =>
    el('div', { class: 'campo' }, el('label', { for: `aparencia-${campo}` }, rotulo),
      el('select', { id: `aparencia-${campo}`, name: campo, 'data-campo-forma': campo }, Object.entries(opcoes).map(([valor, [texto]]) => el('option', { value: valor }, texto))))));
  montarAmostraAparencia();
}

function construirCamposCores() {
  const tema = temaEdicaoAparencia;
  const cores = coresDe(rascunhoAparencia, tema);
  vistaAparencia.querySelector('[data-campos-cores]').replaceChildren(...TOKENS_EDITAVEIS.map(([grupo, itens]) => el('div', { class: 'grupo-cores' },
    el('p', { class: 'rotulo-grupo-cores' }, grupo),
    itens.map(([chave, rotulo]) => {
      const id = `cor-${tema}-${chave}`;
      return el('div', { class: 'campo campo-cor', 'data-campo-cor': chave },
        el('label', { for: id }, rotulo, el('code', {}, `--ap-${chave}`)),
        el('div', { class: 'linha-cor' },
          el('input', { type: 'color', value: cores[chave].toLowerCase(), 'aria-label': `${rotulo}, seletor de cor`, 'data-cor-seletor': chave, tabindex: '-1', disabled: !podeTema('editar') }),
          el('input', { type: 'text', id, value: cores[chave], maxlength: '7', spellcheck: 'false', autocomplete: 'off', inputmode: 'text', 'data-cor': chave, 'aria-describedby': `erro-${id} motivo-aparencia`, readonly: !podeTema('editar') }),
          rascunhoAparencia.cores[tema][chave] && el('span', { class: 'etiqueta-neutra' }, 'Alterado')),
        el('p', { class: 'erro-campo', id: `erro-${id}`, hidden: true }, criarIcone('i-erro'), el('span')));
    }))));
}

// Prévia representativa (REGRAS §44): botões, campos, select, menu, tabela, cartão, diálogo, toast, avisos e link.
function montarAmostraAparencia() {
  amostraAparencia.replaceChildren(
    el('div', { class: 'amostra-linha' },
      el('span', { class: 'botao primario' }, 'Aprovar e próximo'),
      el('span', { class: 'botao secundario' }, 'Cancelar'),
      el('span', { class: 'botao atencao-acao' }, criarIcone('i-atencao'), 'Informar a fonte'),
      el('span', { class: 'botao perigo' }, criarIcone('i-excluir'), 'Excluir'),
      el('span', { class: 'botao secundario forcar-foco' }, 'Com foco')),
    el('div', { class: 'amostra-grade' },
      el('div', { class: 'campo' }, el('label', { for: 'amostra-campo' }, 'Título da pauta'), el('input', { id: 'amostra-campo', type: 'text', value: 'Como calibrar pneus', readonly: true, tabindex: '-1' })),
      el('div', { class: 'campo' }, el('label', { for: 'amostra-select' }, 'Site'), el('select', { id: 'amostra-select', tabindex: '-1' }, el('option', {}, 'Rota Certa · carros')))),
    el('div', { class: 'amostra-grade' },
      el('nav', { class: 'amostra-menu', 'aria-label': 'Menu, prévia' }, el('ul', { role: 'list' },
        el('li', {}, el('span', { class: 'item-menu' }, criarIcone('i-inicio'), 'Início')),
        el('li', {}, el('span', { class: 'item-menu item-sub', 'aria-current': 'page' }, 'Fila editorial')),
        el('li', {}, el('span', { class: 'item-menu item-sub' }, 'Nova pauta')))),
      el('div', { class: 'amostra-cartao' }, el('p', { class: 'faixa-titulo' }, 'Produção do período'), el('p', { class: 'nota' }, '18 de 30 publicações da meta · dados de demonstração'), el('a', { href: '#vista-aparencia', class: 'link-amostra' }, 'Ver a fila'))),
    el('table', { class: 'tabela-dados' }, el('caption', { class: 'visualmente-oculto' }, 'Tabela, prévia'),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Pauta'), el('th', { scope: 'col' }, 'Estado'))),
      el('tbody', {},
        el('tr', {}, el('td', {}, 'Revisão preventiva'), el('td', {}, el('span', { class: 'estado atencao' }, criarIcone('i-atencao'), 'Falta a fonte'))),
        el('tr', {}, el('td', {}, 'Como calibrar pneus'), el('td', {}, etiquetaEstado('aprovada'))))),
    el('div', { class: 'amostra-dialogo', role: 'group', 'aria-label': 'Diálogo, prévia' },
      el('p', { class: 'faixa-titulo' }, 'Publicar no site?'),
      el('p', { class: 'nota' }, 'Rota Certa · versão 3 · entra no ar assim que o WordPress confirmar.'),
      el('div', { class: 'amostra-linha' }, el('span', { class: 'botao secundario compacto' }, 'Cancelar'), el('span', { class: 'botao primario compacto' }, 'Publicar'))),
    el('div', { class: 'toast toast-sucesso amostra-toast' }, criarIcone('i-sucesso'), el('div', { class: 'faixa-texto' }, el('p', { class: 'faixa-titulo' }, 'Rascunho salvo'), el('p', {}, 'Você pode continuar editando.'))),
    ...[['info', 'i-info', 'Informação:', 'a prévia usa dados de demonstração.'], ['sucesso', 'i-sucesso', 'Sucesso:', 'publicado no site.'],
      ['atencao', 'i-atencao', 'Ação necessária:', 'informe a fonte.'], ['erro', 'i-erro', 'Falhou:', 'o site não respondeu.']]
      .map(([tipo, icone, titulo, texto]) => el('div', { class: `faixa faixa-compacta faixa-${tipo}` }, criarIcone(icone), el('p', {}, el('strong', {}, titulo), ` ${texto}`))),
  );
}

function sincronizarAparencia() {
  const editar = podeTema('editar');
  const publicar = podeTema('publicar');
  const restaurar = podeTema('restaurar');
  vistaAparencia.querySelector('[data-aparencia-somente-leitura]').hidden = editar;
  for (const grupo of vistaAparencia.querySelectorAll('[data-grupo-edicao]')) grupo.disabled = !editar;
  for (const opcao of vistaAparencia.querySelectorAll('input[name="logotipo-aparencia"]')) opcao.checked = opcao.value === rascunhoAparencia.logotipo;
  for (const select of vistaAparencia.querySelectorAll('[data-campo-forma]')) select.value = rascunhoAparencia[select.dataset.campoForma];
  for (const opcao of vistaAparencia.querySelectorAll('input[name="tema-aparencia"]')) opcao.checked = opcao.value === temaEdicaoAparencia;

  // 2. Visualizar: a prévia lê o rascunho, no tema em edição.
  amostraAparencia.dataset.tema = temaEdicaoAparencia;
  amostraAparencia.style.cssText = declaracoes(varsDe(rascunhoAparencia, temaEdicaoAparencia));
  vistaAparencia.querySelector('[data-tema-previa-aparencia]').textContent = `Tema ${nomeTema(temaEdicaoAparencia)}, como está no rascunho. Troque o tema em edição para ver o outro.`;

  // 3. Validar: todos os pares nos dois temas; qualquer falha bloqueia aplicar e aponta o par.
  const resultado = validarAparencia(rascunhoAparencia);
  const falhas = resultado.filter((item) => !item.ok);
  const destinoValidacao = vistaAparencia.querySelector('[data-validacao-aparencia]');
  const linhaPar = (item) => el('li', { class: item.ok ? 'par-ok' : 'par-falhou' },
    criarIcone(item.ok ? 'i-sucesso' : 'i-erro'),
    el('span', {}, el('strong', {}, item.ok ? 'Aprovado: ' : 'Falhou: '), `${item.rotulo} (${ROTULO_TOKEN[item.frente]}) sobre ${ROTULO_TOKEN[item.fundo]}, tema ${nomeTema(item.tema)}: ${formatarRazao(item.valor)}, mínimo ${String(item.minimo).replace('.', ',')}:1`),
    !item.ok && editar && CHAVES_COR.includes(item.frente) && el('button', { type: 'button', class: 'link-acao', 'data-corrigir-par': `${item.tema}|${item.frente}` }, `Corrigir ${ROTULO_TOKEN[item.frente]}`));
  destinoValidacao.replaceChildren(
    el('p', { class: falhas.length ? 'resumo-validacao falhou' : 'resumo-validacao' }, criarIcone(falhas.length ? 'i-erro' : 'i-sucesso'),
      falhas.length ? `${falhas.length} ${falhas.length === 1 ? 'par abaixo' : 'pares abaixo'} do WCAG AA: aplicar fica bloqueado até corrigir.` : `Os ${resultado.length} pares passam no WCAG AA nos dois temas.`),
    ...(falhas.length ? [el('ul', { class: 'pares-aparencia', role: 'list' }, falhas.map(linhaPar))] : []),
    el('details', { class: 'detalhes-validacao' }, el('summary', {}, `Ver os ${resultado.length} pares`), el('ul', { class: 'pares-aparencia', role: 'list' }, resultado.map(linhaPar))));

  // 4 e 5. Aplicar e restaurar: indisponíveis mostram o motivo.
  const alterado = !mesmaAparencia(rascunhoAparencia, aparenciaAtiva);
  const motivos = [];
  if (!publicar) motivos.push(['Aplicar', 'falta a permissão tema.publicar.']);
  else if (!alterado) motivos.push(['Aplicar', 'o rascunho é igual à aparência ativa.']);
  else if (falhas.length) motivos.push(['Aplicar', `bloqueado por contraste: ${falhas[0].rotulo} sobre ${ROTULO_TOKEN[falhas[0].fundo]}, tema ${nomeTema(falhas[0].tema)}${falhas.length > 1 ? ` e mais ${falhas.length - 1}` : ''}.`]);
  if (!editar) motivos.push(['Descartar rascunho', 'falta a permissão tema.editar.']);
  else if (!alterado) motivos.push(['Descartar rascunho', 'não há alterações.']);
  if (!restaurar) motivos.push(['Restaurar padrão Apollo', 'falta a permissão tema.restaurar.']);
  else if (ehPadrao(aparenciaAtiva) && ehPadrao(rascunhoAparencia)) motivos.push(['Restaurar padrão Apollo', 'a aparência ativa já é o padrão Apollo.']);
  const indisponivel = (botao, nome) => botao.setAttribute('aria-disabled', String(motivos.some(([acao]) => acao === nome)));
  indisponivel(formularioAparencia.querySelector('[data-aplicar-aparencia]'), 'Aplicar');
  indisponivel(formularioAparencia.querySelector('[data-descartar-aparencia]'), 'Descartar rascunho');
  indisponivel(formularioAparencia.querySelector('[data-restaurar-aparencia]'), 'Restaurar padrão Apollo');
  // Ícone de informação em todo motivo, inclusive a falta de permissão, como o ap-motivo-acao do painel (PR #71).
  vistaAparencia.querySelector('[data-motivo-aparencia]').replaceChildren(...motivos.map(([acao, motivo]) =>
    el('li', {}, criarIcone('i-info'), el('span', {}, el('strong', {}, `${acao}: `), motivo))));

  const mudancas = contarMudancas(rascunhoAparencia, aparenciaAtiva);
  vistaAparencia.querySelector('[data-situacao-aparencia]').textContent =
    `Ativa: ${ehPadrao(aparenciaAtiva) ? 'padrão Apollo' : 'personalizada'} · logotipo ${opcaoAll(aparenciaAtiva.logotipo).nome}. `
    + (alterado ? `Rascunho com ${mudancas} ${mudancas === 1 ? 'alteração' : 'alterações'} não aplicadas.` : 'Rascunho sem alterações.');
  const etapas = [
    ['Selecionar', alterado ? `${mudancas} ${mudancas === 1 ? 'alteração' : 'alterações'}` : 'sem alterações', alterado ? 'feita' : ''],
    ['Visualizar', `prévia no tema ${nomeTema(temaEdicaoAparencia)}`, 'feita'],
    ['Validar', falhas.length ? `${falhas.length} ${falhas.length === 1 ? 'falha' : 'falhas'}` : 'aprovado', falhas.length ? 'falhou' : 'feita'],
    ['Aplicar', alterado ? 'pendente' : 'aplicada', alterado ? '' : 'feita'],
    ['Restaurar', ehPadrao(aparenciaAtiva) ? 'padrão ativo' : 'disponível', ''],
  ];
  vistaAparencia.querySelector('[data-etapas-aparencia]').replaceChildren(...etapas.map(([nome, estado, classe], indice) =>
    el('li', { class: classe }, el('span', { class: 'numero-etapa' }, String(indice + 1)), el('span', {}, el('strong', {}, nome), el('span', { class: 'metadados' }, estado)))));
  vistaAparencia.querySelector('[data-importar-aparencia]').disabled = !editar;
  renderizarHistoricoAparencia();
}

// Histórico das aplicações: as 10 mais recentes, locais ao navegador; restaurar carrega a versão como rascunho.
const CHAVE_HISTORICO_APARENCIA = 'apollo.identidade.aparencia.historico';
const lerHistoricoAparencia = () => (Array.isArray(armazenamento.ler(CHAVE_HISTORICO_APARENCIA)) ? armazenamento.ler(CHAVE_HISTORICO_APARENCIA) : []);
function registrarHistoricoAparencia(acao) {
  const historico = [{ em: new Date().toISOString(), acao, aparencia: normalizarAparencia(aparenciaAtiva) }, ...lerHistoricoAparencia()].slice(0, 10);
  armazenamento.gravar(CHAVE_HISTORICO_APARENCIA, historico);
}
function renderizarHistoricoAparencia() {
  const lista = vistaAparencia.querySelector('[data-historico-aparencia]');
  const historico = lerHistoricoAparencia();
  if (!historico.length) {
    lista.replaceChildren(el('li', { class: 'nota' }, 'Nenhuma aplicação neste navegador ainda. Cada aplicação e cada restauração do padrão entram aqui.'));
    return;
  }
  const editar = podeTema('editar');
  lista.replaceChildren(...historico.map((item, indice) => el('li', {},
    el('span', {}, el('strong', {}, item.acao), ` · ${new Date(item.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${opcaoAll(normalizarAparencia(item.aparencia).logotipo).nome}${indice === 0 ? ' · ativa' : ''}`),
    indice > 0 && el('button', { type: 'button', class: 'botao terciario compacto', 'data-restaurar-historico': String(indice), 'aria-disabled': editar ? null : 'true', 'aria-describedby': 'motivo-aparencia' }, 'Carregar como rascunho'))));
}

// Exportar: JSON com o esquema versionado. Importar: valida o esquema, saneia os valores e carrega só o rascunho.
vistaAparencia.querySelector('[data-exportar-aparencia]').addEventListener('click', () => {
  const conteudo = JSON.stringify({ ...normalizarAparencia(aparenciaAtiva), exportadaEm: new Date().toISOString() }, null, 2);
  const link = el('a', { href: URL.createObjectURL(new Blob([conteudo], { type: 'application/json' })), download: `apollo-aparencia-v${VERSAO_APARENCIA}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  mostrarToast({ tipo: 'sucesso', titulo: 'Aparência exportada', texto: `Arquivo apollo-aparencia-v${VERSAO_APARENCIA}.json com a aparência ativa.`, grupo: 'aparencia' });
});
const campoImportar = vistaAparencia.querySelector('[data-importar-aparencia]');
const erroImportar = vistaAparencia.querySelector('#erro-importar-aparencia');
campoImportar.addEventListener('change', async () => {
  const arquivo = campoImportar.files?.[0];
  if (!arquivo) return;
  limparErroCampo(campoImportar, erroImportar);
  if (!podeTema('editar')) {
    mostrarErroCampo(campoImportar, erroImportar, 'Importar altera o rascunho e exige a permissão tema.editar.');
    campoImportar.value = '';
    return;
  }
  let dados = null;
  try { dados = JSON.parse(await arquivo.text()); } catch { dados = null; }
  campoImportar.value = '';
  if (!dados || dados.esquema !== ESQUEMA_APARENCIA) {
    mostrarErroCampo(campoImportar, erroImportar, `Erro: o arquivo não é uma aparência do Apollo (esquema ${ESQUEMA_APARENCIA}). Nada mudou.`);
    return;
  }
  if (dados.versao !== VERSAO_APARENCIA) {
    mostrarErroCampo(campoImportar, erroImportar, `Erro: versão ${dados.versao} do esquema não suportada; esta tela lê a versão ${VERSAO_APARENCIA}. Nada mudou.`);
    return;
  }
  const saneada = normalizarAparencia(dados);
  const descartados = ['escuro', 'claro'].flatMap((tema) => Object.entries(dados.cores?.[tema] ?? {})
    .filter(([chave, cor]) => !CHAVES_COR.includes(chave) || !hexValido(cor)).map(([chave]) => `${chave} (${tema})`));
  rascunhoAparencia = saneada;
  guardarRascunhoAparencia();
  construirCamposCores();
  sincronizarAparencia();
  mostrarToast({ tipo: descartados.length ? 'atencao' : 'sucesso', titulo: 'Rascunho importado',
    texto: `Confira a prévia e a validação; a aparência ativa só muda ao aplicar.${descartados.length ? ` Valores ignorados por estarem fora do esquema: ${descartados.join(', ')}.` : ''}`, grupo: 'aparencia', tempo: 8000 });
});
vistaAparencia.querySelector('[data-historico-aparencia]').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-restaurar-historico]');
  if (!botao || botao.getAttribute('aria-disabled') === 'true') return;
  const item = lerHistoricoAparencia()[Number(botao.dataset.restaurarHistorico)];
  if (!item) return;
  rascunhoAparencia = normalizarAparencia(item.aparencia);
  guardarRascunhoAparencia();
  construirCamposCores();
  sincronizarAparencia();
  formularioAparencia.querySelector('[data-aplicar-aparencia]').focus();
  mostrarToast({ tipo: 'info', titulo: 'Versão carregada como rascunho', texto: `${item.acao} em ${new Date(item.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}. Aplique para torná-la ativa.`, grupo: 'aparencia' });
});

function contarMudancas(a, b) {
  const campos = ['logotipo', ...Object.keys(OPCOES_FORMA)].filter((campo) => a[campo] !== b[campo]).length;
  const cores = ['escuro', 'claro'].reduce((soma, tema) => soma + CHAVES_COR.filter((chave) => coresDe(a, tema)[chave] !== coresDe(b, tema)[chave]).length, 0);
  return campos + cores;
}

function guardarRascunhoAparencia() {
  if (mesmaAparencia(rascunhoAparencia, aparenciaAtiva)) armazenamento.apagar(CHAVE_RASCUNHO_APARENCIA);
  else armazenamento.gravar(CHAVE_RASCUNHO_APARENCIA, rascunhoAparencia);
}

let camposAparenciaProntos = false;
function renderizarAparencia() {
  if (!camposAparenciaProntos) {
    construirCamposAparencia();
    camposAparenciaProntos = true;
  }
  construirCamposCores();
  sincronizarAparencia();
  ajustarCaixasTexto(vistaAparencia);
}

formularioAparencia.addEventListener('change', (evento) => {
  const alvo = evento.target;
  if (alvo.name === 'tema-aparencia') {
    temaEdicaoAparencia = alvo.value;
    construirCamposCores();
    sincronizarAparencia();
    return;
  }
  if (!podeTema('editar')) return;
  if (alvo.name === 'logotipo-aparencia') rascunhoAparencia.logotipo = alvo.value;
  else if (alvo.dataset.campoForma) rascunhoAparencia[alvo.dataset.campoForma] = alvo.value;
  else return;
  guardarRascunhoAparencia();
  sincronizarAparencia();
});

// Cor: o campo de texto aceita #RRGGBB; o seletor nativo é um atalho. Valor inválido fica junto ao campo, sem ir ao rascunho.
formularioAparencia.addEventListener('input', (evento) => {
  const alvo = evento.target;
  const chave = alvo.dataset.cor ?? alvo.dataset.corSeletor;
  if (!chave || !podeTema('editar')) return;
  const campo = alvo.closest('[data-campo-cor]');
  const texto = campo.querySelector('[data-cor]');
  const seletor = campo.querySelector('[data-cor-seletor]');
  const erro = campo.querySelector('.erro-campo');
  let valor = alvo.value.trim().toUpperCase();
  if (alvo === seletor) texto.value = valor;
  if (valor && !valor.startsWith('#')) valor = `#${valor}`;
  if (!hexValido(valor)) {
    mostrarErroCampo(texto, erro, 'Use o formato #RRGGBB, por exemplo #3DD872.');
    return;
  }
  limparErroCampo(texto, erro);
  seletor.value = valor.toLowerCase();
  const tema = temaEdicaoAparencia;
  if (valor === CORES_PADRAO[tema][chave]) delete rascunhoAparencia.cores[tema][chave];
  else rascunhoAparencia.cores[tema][chave] = valor;
  guardarRascunhoAparencia();
  sincronizarAparencia();
});

formularioAparencia.addEventListener('click', (evento) => {
  const corrigir = evento.target.closest('[data-corrigir-par]');
  if (!corrigir) return;
  const [tema, chave] = corrigir.dataset.corrigirPar.split('|');
  if (tema !== temaEdicaoAparencia) {
    temaEdicaoAparencia = tema;
    construirCamposCores();
    sincronizarAparencia();
  }
  const campo = vistaAparencia.querySelector(`#cor-${tema}-${chave}`);
  campo?.focus();
  campo?.select();
});

formularioAparencia.addEventListener('submit', (evento) => {
  evento.preventDefault();
  const botao = formularioAparencia.querySelector('[data-aplicar-aparencia]');
  if (botao.getAttribute('aria-disabled') === 'true') {
    vistaAparencia.querySelector('[data-motivo-aparencia]').scrollIntoView({ block: 'nearest' });
    mostrarToast({ tipo: 'atencao', titulo: 'Aparência não aplicada', texto: vistaAparencia.querySelector('[data-motivo-aparencia] li')?.textContent ?? 'Confira os motivos abaixo dos botões.', grupo: 'aparencia', tempo: 8000 });
    return;
  }
  const anterior = aparenciaAtiva;
  aparenciaAtiva = normalizarAparencia(rascunhoAparencia);
  armazenamento.gravar(CHAVE_APARENCIA, aparenciaAtiva);
  guardarRascunhoAparencia();
  registrarHistoricoAparencia('Aplicada', anterior);
  aplicarAparenciaAtiva();
  sincronizarAparencia();
  mostrarToast({ tipo: 'sucesso', titulo: 'Aparência aplicada', texto: 'Menu, entrada, favicon e componentes do Apollo já usam a nova aparência. Para voltar, use “Restaurar padrão Apollo”.', grupo: 'aparencia' });
});

formularioAparencia.querySelector('[data-descartar-aparencia]').addEventListener('click', (evento) => {
  if (evento.currentTarget.getAttribute('aria-disabled') === 'true') return;
  rascunhoAparencia = copiaAparencia(aparenciaAtiva);
  guardarRascunhoAparencia();
  construirCamposCores();
  sincronizarAparencia();
  mostrarToast({ tipo: 'info', titulo: 'Rascunho descartado', texto: 'O editor voltou para a aparência ativa; nada mudou no Apollo.', grupo: 'aparencia' });
});

formularioAparencia.querySelector('[data-restaurar-aparencia]').addEventListener('click', (evento) => {
  if (evento.currentTarget.getAttribute('aria-disabled') === 'true') return;
  const anterior = aparenciaAtiva;
  aparenciaAtiva = copiaAparencia(APARENCIA_PADRAO);
  rascunhoAparencia = copiaAparencia(APARENCIA_PADRAO);
  armazenamento.apagar(CHAVE_APARENCIA);
  armazenamento.apagar(CHAVE_RASCUNHO_APARENCIA);
  if (!ehPadrao(anterior)) registrarHistoricoAparencia('Padrão restaurado', anterior);
  aplicarAparenciaAtiva();
  construirCamposCores();
  sincronizarAparencia();
  mostrarToast({ tipo: 'sucesso', titulo: 'Padrão Apollo restaurado', texto: 'Logotipo A + LL · Apollo, cores, tipografia e raios voltaram ao padrão. O rascunho também foi limpo.', grupo: 'aparencia' });
});

for (const opcao of document.querySelectorAll('input[name="cenario-tema"]')) {
  opcao.addEventListener('change', () => {
    cenarioTema = opcao.value;
    if (vistaAtual === 'aparencia') renderizarAparencia();
    mostrarToast({ tipo: 'info', titulo: cenarioTema === 'completo' ? 'Administrador com todas as permissões de tema' : 'Administrador só com tema.visualizar',
      texto: cenarioTema === 'completo' ? 'Editar, aplicar e restaurar estão liberados.' : 'A tela fica em somente leitura; editor e revisor continuam sem acesso a Administração.', grupo: 'papel' });
  });
}

/* ===== Reprodutor de vídeo (peças do Módulo de Mídia) ===== */
// Vídeo real e local (midia/calibrar-pneus-9x16.mp4, 36 KB, sem narração gravada). A legenda é a mesma do arquivo
// midia/calibrar-pneus.vtt, montada aqui como faixa de texto: navegadores bloqueiam <track> em páginas abertas como arquivo.
const VIDEO_CALIBRAR = {
  src: 'midia/calibrar-pneus-9x16.mp4',
  poster: 'midia/calibrar-pneus-cartaz.jpg',
  vtt: 'midia/calibrar-pneus.vtt',
  titulo: 'Como calibrar pneus, vídeo 9:16',
  frases: [
    [0, 4, 'Pneu calibrado roda com mais segurança e gasta menos.'],
    [4, 8, 'A pressão indicada fica na porta do motorista ou no manual.'],
    [8, 12, 'Calibre com os pneus frios, a cada 15 dias e antes de viajar.'],
    [12, 16, 'Inclua o estepe. O guia completo está no blog Oficina em Dia.'],
  ],
};
function obterVideoCalibrar(formato = '9x16') {
  if (formato === '9x16') return VIDEO_CALIBRAR;
  return {
    ...VIDEO_CALIBRAR,
    src: `midia/calibrar-pneus-${formato}.mp4`,
    poster: `midia/calibrar-pneus-cartaz-${formato}.jpg`,
    titulo: `Como calibrar pneus, vídeo ${formato.replace('x', ':')}`,
  };
}
const VELOCIDADES = [0.75, 1, 1.25, 1.5, 2];
const tempoDe = (segundos) => `${Math.floor(segundos / 60)}:${String(Math.floor(segundos % 60)).padStart(2, '0')}`;

/* A classe do envoltório dá o lugar do controle na grade do 9:16 (issue #84). */
function botaoReprodutor(icone, rotulo, classe, atributos = {}) {
  const botao = el('button', { type: 'button', class: 'botao terciario so-icone compacto', 'aria-label': rotulo, ...atributos }, criarIcone(icone));
  return { botao, envoltorio: el('span', { class: `com-dica ${classe}` }, botao, el('span', { class: 'dica', 'aria-hidden': 'true' }, rotulo)) };
}

function criarReprodutor({ src, poster, vtt, titulo, frases }, { formato = '9x16', estado = 'normal', motivoIndisponivel } = {}) {
  const id = `reprodutor-${++sequencia}`;
  const raizReprodutor = el('div', { class: `reprodutor formato-${formato}` });
  const anuncio = el('p', { class: 'visualmente-oculto', role: 'status', id: `${id}-estado` });
  const video = el('video', { preload: 'metadata', playsinline: true, poster, 'aria-hidden': 'true' });
  const palco = el('div', { class: 'reprodutor-palco', tabindex: '0', role: 'group', 'aria-roledescription': 'reprodutor de vídeo', 'aria-label': `${titulo}. Espaço reproduz e pausa; setas avançam, voltam e mudam o volume; M som, C legenda, F tela cheia.`, 'aria-describedby': `${id}-estado` }, video);
  const sobreposicao = el('div', { class: 'reprodutor-sobreposicao' });
  palco.append(sobreposicao);

  const play = botaoReprodutor('i-play', 'Reproduzir', 'reprodutor-reproduzir');
  const mudo = botaoReprodutor('i-volume', 'Tirar o som', 'reprodutor-som', { 'aria-pressed': 'false' });
  const legenda = botaoReprodutor('i-legenda', 'Legendas', 'reprodutor-legenda', { 'aria-pressed': 'true' });
  const telaCheia = botaoReprodutor('i-tela-cheia', 'Tela cheia', 'reprodutor-tela-cheia');
  const progresso = el('input', { type: 'range', class: 'reprodutor-progresso', min: '0', max: '16', step: '0.1', value: '0', 'aria-label': 'Posição no vídeo' });
  const volume = el('input', { type: 'range', class: 'reprodutor-volume', min: '0', max: '100', step: '10', value: '80', 'aria-label': 'Volume', 'aria-valuetext': '80%' });
  const tempo = el('span', { class: 'reprodutor-tempo', 'aria-hidden': 'true' }, '0:00 / 0:16');
  const idMenu = `${id}-velocidade`;
  const botaoVelocidade = el('button', { type: 'button', class: 'botao terciario compacto', id: `${idMenu}-botao`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': idMenu, 'aria-label': 'Velocidade: 1×' }, '1×');
  const menuVelocidade = el('div', { class: 'menu-acoes-painel', role: 'menu', id: idMenu, 'aria-labelledby': `${idMenu}-botao`, hidden: true },
    ...VELOCIDADES.map((valor) => el('button', { type: 'button', role: 'menuitemradio', tabindex: '-1', 'aria-checked': String(valor === 1), 'data-velocidade': valor }, criarIcone('i-check'), `${String(valor).replace('.', ',')}×`)));
  const velocidade = el('div', { class: 'menu-acoes reprodutor-velocidade', 'data-menu-acoes': '', 'data-abrir': 'acima', 'data-alinhar': 'fim' }, botaoVelocidade, menuVelocidade);
  // A ordem do DOM é a do painel (ap-reprodutor-video) e a do Tab: a barra de posição primeiro, como
  // aparece na tela, e depois os botões; a grade do 9:16 segue esta ordem (issue #84, WCAG 2.4.3).
  const controles = el('div', { class: 'reprodutor-controles', role: 'group', 'aria-label': 'Controles do vídeo' },
    progresso, play.envoltorio, tempo, mudo.envoltorio, volume, legenda.envoltorio, velocidade, telaCheia.envoltorio);
  const midia = el('div', { class: 'reprodutor-midia' }, palco, controles, anuncio);

  const listaFrases = el('ol', { class: 'roteiro-frases', role: 'list' }, ...frases.map(([inicio, , texto], indice) =>
    el('li', {}, el('button', { type: 'button', class: 'frase', 'data-indice': indice, 'aria-label': `${tempoDe(inicio)}: ${texto}. Pular para este trecho.` }, el('span', { class: 'frase-tempo' }, tempoDe(inicio)), el('span', {}, texto)))));
  const roteiro = el('section', { class: 'roteiro', 'aria-label': 'Roteiro e legenda' },
    el('h5', {}, 'Roteiro e legenda'),
    el('p', { class: 'nota' }, 'Narração: voz sintética padrão. Neste arquivo de demonstração não há áudio gravado; o texto da narração é a legenda.'),
    listaFrases,
    el('p', { class: 'nota' }, 'Legenda em WebVTT: ', el('a', { href: vtt }, vtt.split('/').pop())));
  // O .reprodutor é o container (mede a largura) e a grade fica dentro dele, como no painel.
  raizReprodutor.append(el('div', { class: 'reprodutor-grade' }, midia, roteiro));

  const trilhaTexto = video.addTextTrack('captions', 'Português', 'pt-BR');
  for (const [inicio, fim, texto] of frases) trilhaTexto.addCue(new VTTCue(inicio, fim, texto));
  trilhaTexto.mode = 'showing';

  let situacao = 'carregando';
  const anunciar = (texto) => { anuncio.textContent = texto; };
  const controlesAtivos = () => [play.botao, mudo.botao, legenda.botao, telaCheia.botao, botaoVelocidade, progresso, volume];
  function mostrar(estadoNovo, mensagem) {
    situacao = estadoNovo;
    raizReprodutor.dataset.estado = estadoNovo;
    const indisponivel = estadoNovo === 'indisponivel' || estadoNovo === 'erro' || estadoNovo === 'carregando';
    for (const controle of controlesAtivos()) {
      if (controle.matches('input')) controle.disabled = indisponivel;
      else if (indisponivel) controle.setAttribute('aria-disabled', 'true');
      else controle.removeAttribute('aria-disabled');
    }
    sobreposicao.replaceChildren();
    if (estadoNovo === 'carregando') {
      sobreposicao.append(el('div', { class: 'barra-carregamento', role: 'progressbar', 'aria-label': 'Carregando o vídeo' }, el('span')), el('p', {}, 'Carregando o vídeo…'));
    } else if (estadoNovo === 'erro') {
      const tentar = el('button', { type: 'button', class: 'botao secundario compacto' }, 'Tentar de novo');
      tentar.addEventListener('click', async () => {
        mostrar('carregando');
        anunciar('Carregando o vídeo de novo.');
        await espera(700);
        mostrar('pronto');
        anunciar('Vídeo pronto.');
        play.botao.focus();
      });
      sobreposicao.append(el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'), el('div', { class: 'faixa-texto' }, el('p', {}, el('strong', {}, 'Erro:'), ' não foi possível carregar o vídeo (simulação). Nada foi perdido.'), tentar)));
    } else if (estadoNovo === 'indisponivel') {
      sobreposicao.append(el('div', { class: 'faixa faixa-compacta faixa-info' }, criarIcone('i-info'), el('p', {}, el('strong', {}, 'Vídeo indisponível:'), ` ${mensagem ?? 'o arquivo ainda não existe.'}`)));
    }
    if (mensagem && estadoNovo !== 'indisponivel') anunciar(mensagem);
  }

  function alternarReproducao() {
    if (situacao !== 'pronto' && situacao !== 'reproduzindo' && situacao !== 'pausado') return;
    if (video.paused) video.play().catch(() => mostrar('erro', 'Não foi possível reproduzir.'));
    else video.pause();
  }
  function buscar(segundos) {
    if (!['pronto', 'reproduzindo', 'pausado'].includes(situacao)) return;
    video.currentTime = Math.min(Math.max(0, segundos), video.duration || 16);
    anunciar(`Posição ${tempoDe(video.currentTime)} de ${tempoDe(video.duration || 16)}.`);
  }
  function definirVolume(valor) {
    const ajustado = Math.min(100, Math.max(0, Math.round(valor / 10) * 10));
    video.volume = ajustado / 100;
    video.muted = ajustado === 0;
    volume.value = String(ajustado);
    volume.setAttribute('aria-valuetext', `${ajustado}%`);
    sincronizarSom();
    anunciar(ajustado ? `Volume ${ajustado}%.` : 'Sem som.');
  }
  function sincronizarSom() {
    const semSom = video.muted || video.volume === 0;
    mudo.botao.setAttribute('aria-pressed', String(semSom));
    mudo.botao.setAttribute('aria-label', semSom ? 'Ligar o som' : 'Tirar o som');
    mudo.envoltorio.querySelector('.dica').textContent = semSom ? 'Ligar o som' : 'Tirar o som';
    mudo.botao.querySelector('use').setAttribute('href', semSom ? '#i-mudo' : '#i-volume');
  }
  function alternarSom() {
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) definirVolume(50);
    sincronizarSom();
    anunciar(video.muted ? 'Som desligado.' : 'Som ligado.');
  }
  function alternarLegenda() {
    const ligada = trilhaTexto.mode !== 'showing';
    trilhaTexto.mode = ligada ? 'showing' : 'hidden';
    legenda.botao.setAttribute('aria-pressed', String(ligada));
    anunciar(ligada ? 'Legenda ligada.' : 'Legenda desligada.');
  }
  function alternarTelaCheia() {
    if (!document.fullscreenEnabled) {
      anunciar('Tela cheia indisponível neste navegador.');
      return;
    }
    if (document.fullscreenElement === midia) document.exitFullscreen();
    else midia.requestFullscreen().catch(() => anunciar('O navegador recusou a tela cheia.'));
  }
  function definirVelocidade(valor) {
    video.playbackRate = valor;
    const rotulo = `${String(valor).replace('.', ',')}×`;
    botaoVelocidade.textContent = rotulo;
    botaoVelocidade.setAttribute('aria-label', `Velocidade: ${rotulo}`);
    for (const item of menuVelocidade.querySelectorAll('[data-velocidade]')) item.setAttribute('aria-checked', String(Number(item.dataset.velocidade) === valor));
    anunciar(`Velocidade ${rotulo}.`);
  }

  function sincronizarTempo() {
    const duracao = video.duration || 16;
    progresso.max = String(duracao);
    progresso.value = String(video.currentTime);
    progresso.setAttribute('aria-valuetext', `${tempoDe(video.currentTime)} de ${tempoDe(duracao)}`);
    progresso.style.setProperty('--preenchido', `${(video.currentTime / duracao) * 100}%`);
    tempo.textContent = `${tempoDe(video.currentTime)} / ${tempoDe(duracao)}`;
    const atual = frases.findIndex(([inicio, fim]) => video.currentTime >= inicio && video.currentTime < fim);
    for (const [indice, item] of [...listaFrases.children].entries()) {
      if (indice === atual) item.setAttribute('aria-current', 'true');
      else item.removeAttribute('aria-current');
    }
  }

  play.botao.addEventListener('click', alternarReproducao);
  mudo.botao.addEventListener('click', () => { if (situacao !== 'indisponivel') alternarSom(); });
  legenda.botao.addEventListener('click', () => { if (situacao !== 'indisponivel') alternarLegenda(); });
  telaCheia.botao.addEventListener('click', () => { if (situacao !== 'indisponivel') alternarTelaCheia(); });
  progresso.addEventListener('input', () => { video.currentTime = Number(progresso.value); });
  volume.addEventListener('input', () => definirVolume(Number(volume.value)));
  menuVelocidade.addEventListener('click', (evento) => {
    const item = evento.target.closest('[data-velocidade]');
    if (item) definirVelocidade(Number(item.dataset.velocidade));
  });
  palco.addEventListener('click', alternarReproducao);
  listaFrases.addEventListener('click', (evento) => {
    const frase = evento.target.closest('[data-indice]');
    if (frase) buscar(frases[Number(frase.dataset.indice)][0]);
  });
  video.addEventListener('loadedmetadata', () => {
    if (situacao === 'carregando' && estado === 'normal') mostrar('pronto', 'Vídeo pronto.');
    sincronizarTempo();
  });
  video.addEventListener('timeupdate', sincronizarTempo);
  video.addEventListener('play', () => {
    mostrar('reproduzindo');
    play.botao.setAttribute('aria-label', 'Pausar');
    play.envoltorio.querySelector('.dica').textContent = 'Pausar';
    play.botao.querySelector('use').setAttribute('href', '#i-pausa');
    anunciar('Reproduzindo.');
  });
  video.addEventListener('pause', () => {
    if (situacao === 'reproduzindo') mostrar('pausado');
    play.botao.setAttribute('aria-label', 'Reproduzir');
    play.envoltorio.querySelector('.dica').textContent = 'Reproduzir';
    play.botao.querySelector('use').setAttribute('href', '#i-play');
    anunciar(video.ended ? 'Fim do vídeo.' : 'Pausado.');
  });
  video.addEventListener('error', () => mostrar('erro', 'Erro ao carregar o vídeo.'));
  document.addEventListener('fullscreenchange', () => {
    const cheia = document.fullscreenElement === midia;
    telaCheia.botao.setAttribute('aria-label', cheia ? 'Sair da tela cheia' : 'Tela cheia');
    telaCheia.envoltorio.querySelector('.dica').textContent = cheia ? 'Sair da tela cheia' : 'Tela cheia';
    telaCheia.botao.querySelector('use').setAttribute('href', cheia ? '#i-sair-tela-cheia' : '#i-tela-cheia');
  });

  // Teclado completo com o foco no reprodutor; os campos de volume e os itens de menu mantêm o próprio teclado.
  midia.addEventListener('keydown', (evento) => {
    if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.target.closest('[role="menu"]')) return;
    const noVolume = evento.target === volume;
    const emBotao = evento.target.matches('button');
    const tecla = evento.key.length === 1 ? evento.key.toLowerCase() : evento.key;
    const acoes = {
      ' ': () => alternarReproducao(),
      k: () => alternarReproducao(),
      ArrowLeft: () => buscar(video.currentTime - 5),
      ArrowRight: () => buscar(video.currentTime + 5),
      ArrowUp: () => definirVolume(Number(volume.value) + 10),
      ArrowDown: () => definirVolume(Number(volume.value) - 10),
      m: () => alternarSom(),
      c: () => alternarLegenda(),
      f: () => alternarTelaCheia(),
    };
    if (!acoes[tecla] || situacao === 'indisponivel') return;
    if (noVolume && tecla.startsWith('Arrow')) return;
    if (emBotao && tecla === ' ') return;
    evento.preventDefault();
    acoes[tecla]();
  });

  prepararMenuAcoes(velocidade);
  definirVolume(80);
  anuncio.textContent = '';
  video.src = src;
  if (estado === 'erro') mostrar('erro');
  else if (estado === 'indisponivel') mostrar('indisponivel', motivoIndisponivel);
  else mostrar('carregando');
  return raizReprodutor;
}

/* Exemplo do componente: formato e estado simulados. */
const destinoReprodutor = document.querySelector('[data-reprodutor-exemplo]');
function montarReprodutorExemplo() {
  const formato = document.querySelector('input[name="formato-video"]:checked').value;
  const estado = document.querySelector('input[name="estado-video"]:checked').value;
  destinoReprodutor.replaceChildren(criarReprodutor(obterVideoCalibrar(formato), { formato, estado, motivoIndisponivel: 'o vídeo desta peça ainda não foi gerado.' }));
}
for (const opcao of document.querySelectorAll('input[name="formato-video"], input[name="estado-video"]')) opcao.addEventListener('change', montarReprodutorExemplo);
montarReprodutorExemplo();

/* ===== Área de vídeo do conteúdo (MID-04): mesmos estados e textos do painel ===== */
const ETAPAS_AREA_VIDEO = ['Escrevendo o roteiro', 'Gravando a narração', 'Gerando as imagens', 'Montando o vídeo'];
const CUSTOS_AREA_VIDEO = [
  ['Roteiro (1 chamada, claude-sonnet-5-5)', 0.0134],
  ['Narração (4 chamadas, minimax/speech-2.8-turbo)', 0.0136],
  ['Imagens (4 chamadas, black-forest-labs/flux-krea-dev)', 0.1],
];
/* Os mesmos modelos do custo de exemplo acima, com a estimativa gravada no pedido. */
const MODELOS_AREA_VIDEO = 'Modelos: Claude Sonnet 5.5 no roteiro, MiniMax Speech 2.8 Turbo na voz e FLUX Krea Dev nas imagens das cenas. Estimativa: até US$ 0,5975.';
/* Tempo pedido pelo provedor, como no painel (revisao/tempo-video.ts, issue #84): segundos até
   1 minuto, depois minutos, com espaço inseparável entre o número e a unidade ("30 s" não quebra). */
const ESPACO_INSEPARAVEL = String.fromCharCode(0xa0);
function tempoAproximadoVideo(segundos) {
  const s = Math.max(1, Math.ceil(segundos));
  return s < 60 ? `cerca de ${s}${ESPACO_INSEPARAVEL}s` : `cerca de ${Math.ceil(s / 60)}${ESPACO_INSEPARAVEL}min`;
}
/* Barra da área (issue #84): os botões numa linha só e, abaixo deles, as linhas de motivo. */
function barraAreaVideo(botoes, motivos = []) {
  return el('div', { class: 'area-video-acoes' },
    el('div', { class: 'area-video-botoes' }, ...[botoes].flat()), ...motivos);
}
function custoAreaVideo() {
  const total = CUSTOS_AREA_VIDEO.reduce((soma, [, valor]) => soma + valor, 0);
  return el('div', { class: 'area-video-custo' },
    el('p', {}, 'Custo deste vídeo: ', el('strong', {}, dolar(total))),
    el('ul', { class: 'lista-custo', role: 'list' }, ...CUSTOS_AREA_VIDEO.map(([rotulo, valor]) =>
      el('li', {}, el('span', {}, rotulo), el('span', {}, dolar(valor))))));
}
/* "prefixo" separa os ids dos motivos quando a área aparece duas vezes na página (bloco e revisão). */
function criarAreaVideo(estado, { prefixo = 'area' } = {}) {
  const pronto = el('span', { class: 'estado sucesso' }, criarIcone('i-sucesso'), 'Pronto');
  const etiquetas = {
    fila: el('span', { class: 'estado neutro' }, criarIcone('i-relogio'), 'Na fila'),
    tentando: el('span', { class: 'estado neutro' }, criarIcone('i-relogio'), 'Na fila'),
    gerando: el('span', { class: 'estado neutro' }, criarIcone('i-processando', 'giro'), 'Gerando'),
    // Esperando o limite de pedidos do provedor: continua gerando, mas nada gira.
    limite: el('span', { class: 'estado neutro' }, criarIcone('i-relogio'), 'Gerando'),
    pronto,
    versao: pronto.cloneNode(true),
    revisor: pronto.cloneNode(true),
    falhou: el('span', { class: 'estado erro' }, criarIcone('i-x-circulo'), 'Falhou'),
  };
  const area = el('section', { class: 'area-video', 'aria-label': 'Vídeo curto 9:16, exemplo' },
    el('div', { class: 'area-video-cabecalho' }, el('h5', {}, 'Vídeo curto 9:16'), etiquetas[estado] ?? ''));
  const meta = el('p', { class: 'area-video-meta' }, 'Versão 2 do artigo, vídeo 1, pedido por Alex Moura hoje às 10:00.');
  const roteiroPor = el('p', { class: 'area-video-meta' }, 'Roteiro montado com frases do próprio artigo (provedor de texto falso).');
  // Modelos gravados no vídeo (issue #88), em todo estado com vídeo, como no painel; a escolha
  // fica no bloco "Modelos da geração de vídeo".
  const modelos = el('p', { class: 'area-video-meta' }, MODELOS_AREA_VIDEO);
  if (estado === 'erro-carga') {
    // Erro ao consultar o vídeo do artigo: faixa com "Tentar de novo" (o painel recarrega).
    area.append(el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
      el('div', { class: 'faixa-texto' },
        el('p', {}, el('strong', {}, 'Erro:'), ' Não foi possível carregar o vídeo.'),
        el('button', { type: 'button', class: 'botao secundario compacto area-video-tentar', 'data-area-video-ir': 'vazio' }, 'Tentar de novo'))));
  } else if (estado === 'vazio') {
    area.append(
      el('div', { class: 'area-video-vazia' }, criarIcone('i-video'),
        el('div', {},
          el('p', {}, 'Gere um vídeo vertical de 30 a 60 segundos, narrado e legendado, só com fatos da versão 2 do artigo, a aprovada.'),
          el('p', { class: 'nota' }, 'Roteiro, narração com voz sintética, uma imagem por cena e legenda gravada no vídeo e em arquivo WebVTT.'))),
      barraAreaVideo(el('button', { type: 'button', class: 'botao secundario', 'data-area-video-ir': 'fila' }, 'Gerar vídeo')));
  } else if (estado === 'fila' || estado === 'gerando' || estado === 'tentando' || estado === 'limite') {
    // "tentando": depois de uma falha temporária a peça volta para a fila, com o motivo,
    // e a nova tentativa continua da etapa em que parou (sem pagar de novo o que já foi feito).
    // "limite": o provedor limitou os pedidos (429); todas as chamadas esperam o tempo que ele
    // pediu e a mesma chamada é repetida. A etapa atual espera com o relógio e o tempo aproximado.
    const naFila = estado === 'fila' || estado === 'tentando';
    const esperando = estado === 'limite';
    const atual = estado === 'fila' ? -1 : 2;
    const texto = {
      fila: 'Na fila: a geração começa em instantes.',
      tentando: 'Na fila para tentar de novo: a geração continua de onde parou.',
      gerando: 'Etapa 3 de 4: Gerando as imagens (3 de 6).',
      limite: 'Etapa 3 de 4: Gerando as imagens (3 de 6). Aguardando o limite de pedidos do provedor.',
    }[estado];
    const valor = naFila ? null : Math.round(((2 + 3 / 6) / 4) * 100);
    const barra = valor === null
      ? el('div', { class: 'barra-carregamento', role: 'progressbar', 'aria-label': texto }, el('span'))
      : el('div', { class: 'barra-carregamento com-valor', role: 'progressbar', 'aria-label': texto, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(valor) }, el('span', { style: `--valor: ${valor}%` }));
    area.append(meta, ...(estado === 'fila' ? [] : [roteiroPor]), modelos, el('div', { class: 'area-video-andamento' },
      barra,
      el('p', { role: 'status' }, texto),
      el('ol', { class: 'etapas-video', role: 'list', 'aria-label': 'Etapas do vídeo' }, ...ETAPAS_AREA_VIDEO.map((rotulo, i) => {
        const situacao = i < atual ? 'feita' : i === atual ? 'atual' : 'pendente';
        // Na fila e na espera do limite nada gira: a etapa atual espera com o relógio.
        const icone = situacao === 'feita' ? criarIcone('i-check') : situacao === 'atual' && !naFila && !esperando ? criarIcone('i-processando', 'giro') : criarIcone('i-relogio');
        const espera = situacao === 'atual' && esperando;
        const sufixo = { feita: ': feita', atual: naFila ? ': continua daqui' : ': em andamento', pendente: ': a fazer' }[situacao];
        return el('li', { 'data-situacao': situacao, 'aria-current': situacao === 'atual' ? 'step' : null, 'data-espera': espera ? '' : null }, icone,
          el('span', {}, rotulo, espera
            // Espaço inseparável entre o número e a unidade: "30 s" nunca quebra (issue #84).
            ? el('span', { class: 'etapa-video-espera' }, `Aguardando o limite de pedidos do provedor, cerca de ${tempoAproximadoVideo(30)}.`)
            : el('span', { class: 'visualmente-oculto' }, sufixo)));
      })),
      ...(estado === 'tentando' ? [el('p', { class: 'nota' }, 'Tentando de novo: O provedor de IA falhou (REPLICATE_503).')] : []),
      el('p', { class: 'nota' }, 'Você pode sair desta tela: a geração continua e o vídeo aparece aqui quando ficar pronto.')));
  } else if (estado === 'falhou') {
    area.append(meta, modelos,
      el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
        el('p', {}, el('strong', {}, 'Falhou:'), ' Roteiro bloqueado pela conferência de fatos: a narração cita "R$ 47", que não está no artigo.')),
      barraAreaVideo(el('button', { type: 'button', class: 'botao secundario', 'data-area-video-ir': 'fila' }, 'Tentar de novo')),
      el('div', { class: 'area-video-custo' }, el('p', {}, 'Custo deste vídeo: ', el('strong', {}, dolar(0.0134)))));
  } else {
    // Pronto. "versao": o vídeo é de outra versão do artigo. "revisor": sem midia.gerar e
    // midia.exportar, os botões continuam visíveis, indisponíveis e com o motivo.
    const revisor = estado === 'revisor';
    // Issue #60: um motivo por razão, em linhas próprias abaixo dos botões (os dois downloads dividem a mesma).
    // Issue #84: duas barras, os downloads logo abaixo do vídeo e "Gerar de novo" por último, cada uma
    // com os botões numa linha só e o seu motivo embaixo, alinhado ao início.
    const idBaixar = `motivo-${prefixo}-baixar`;
    const idGerar = `motivo-${prefixo}-gerar`;
    const botao = (classe, rotulo, idMotivo, atributos = {}) => el('button', {
      type: 'button', class: classe, ...(revisor ? { 'aria-disabled': 'true', 'aria-describedby': idMotivo } : atributos),
    }, rotulo);
    // Ícone de informação no motivo de permissão, como o ap-motivo-acao do painel (PR #71).
    const motivo = (id, texto) => el('p', { class: 'motivo-acao', id }, criarIcone('i-info'), el('b', {}, 'Indisponível:'), ` ${texto}`);
    const baixar = barraAreaVideo(
      [botao('botao secundario', 'Baixar vídeo', idBaixar), botao('botao terciario', 'Baixar legenda', idBaixar)],
      revisor ? [motivo(idBaixar, 'Baixar é uma ação de editor ou administrador.')] : []);
    const gerar = barraAreaVideo(
      botao('botao terciario', 'Gerar de novo', idGerar, { 'data-area-video-ir': 'fila' }),
      revisor ? [motivo(idGerar, 'Gerar vídeo é uma ação de editor ou administrador.')] : []);
    area.append(
      estado === 'versao' ? el('p', { class: 'area-video-meta' }, 'Versão 1 do artigo, vídeo 1, pedido por Alex Moura hoje às 10:00.') : meta,
      roteiroPor,
      modelos,
      criarReprodutor(VIDEO_CALIBRAR, { formato: '9x16' }),
      el('p', { class: 'area-video-meta' }, 'Duração 0:16, gerado hoje às 10:02.'),
      ...(estado === 'versao'
        ? [el('div', { class: 'faixa faixa-compacta faixa-info', role: 'status' }, criarIcone('i-info'),
            el('p', {}, el('strong', {}, 'Informação:'), ' este vídeo usa a versão 1 do artigo. Gere de novo para usar a versão 2.'))]
        : []),
      baixar,
      gerar,
      custoAreaVideo());
  }
  return area;
}
/* Área de vídeo na revisão (issue #84): seção própria abaixo da fonte, na coluna da esquerda (no
   celular, na aba Fonte), como no painel. Começa com o vídeo pronto; o revisor vê os botões
   indisponíveis com o motivo. Só monta de novo quando o estado ou o papel mudam, para a edição do
   artigo não reiniciar o reprodutor. */
let estadoAreaVideoRevisao = 'pronto';
function montarAreaVideoRevisao() {
  const destino = vistaRevisao.querySelector('[data-rev-area-video]');
  if (!destino) return;
  const estado = papel === 'revisor' && estadoAreaVideoRevisao === 'pronto' ? 'revisor' : estadoAreaVideoRevisao;
  if (destino.dataset.estado === estado && destino.firstElementChild) return;
  destino.dataset.estado = estado;
  destino.replaceChildren(criarAreaVideo(estado, { prefixo: 'revisao' }));
}
vistaRevisao.querySelector('[data-rev-area-video]')?.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-area-video-ir]');
  if (!botao) return;
  estadoAreaVideoRevisao = botao.dataset.areaVideoIr === 'fila' ? 'fila' : 'pronto';
  montarAreaVideoRevisao();
  // Simulação: o vídeo pedido volta pronto pouco depois, como quando a geração termina no painel.
  if (estadoAreaVideoRevisao === 'fila') setTimeout(() => { estadoAreaVideoRevisao = 'pronto'; montarAreaVideoRevisao(); }, 4000);
});
const destinoAreaVideo = document.querySelector('[data-area-video-exemplo]');
function montarAreaVideo(estado = document.querySelector('input[name="estado-area-video"]:checked')?.value ?? 'vazio') {
  if (!destinoAreaVideo) return;
  destinoAreaVideo.replaceChildren(criarAreaVideo(estado));
}
for (const opcao of document.querySelectorAll('input[name="estado-area-video"]')) opcao.addEventListener('change', () => montarAreaVideo());
// Gerar (ou gerar de novo) leva a simulação para "Na fila", como no painel.
destinoAreaVideo?.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-area-video-ir]');
  if (!botao) return;
  const opcao = document.querySelector(`input[name="estado-area-video"][value="${botao.dataset.areaVideoIr}"]`);
  if (opcao) opcao.checked = true;
  montarAreaVideo();
  destinoAreaVideo.querySelector('[role="status"]')?.focus?.();
});
montarAreaVideo();

/* ===== Modelos da geração de vídeo (issue #88): mesmos textos e CSS do painel (revisao/modelos-video) ===== */
const FORMATO_DOLAR_MODELO = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 });
const dolarModelo = (valor) => FORMATO_DOLAR_MODELO.format(valor);
/* Catálogo de exemplo com os preços conferidos em 03/12/2026 (o painel recebe da API). */
const AGENTES_MODELOS_VIDEO = [
  {
    // Com o bloco do personagem cheio no teto da entrada (issue #57, parte 2): até 47.249 tokens.
    agente: 'ROTEIRO', rotulo: 'Roteiro', resumo: 'no roteiro', base: 'Uma chamada, com até 48 mil tokens de entrada e 16 mil de saída.', padrao: 'claude-sonnet-5-5',
    opcoes: [
      ['claude-sonnet-5-5', 'Claude Sonnet 5.5', 'O mesmo modelo do artigo: bom roteiro com custo baixo.', 'Anthropic', 0.254498],
      ['claude-opus-5-5', 'Claude Opus 5.5', 'O mais capaz: roteiro mais cuidadoso, pelo dobro do custo.', 'Anthropic', 0.508996],
      ['claude-haiku-5-5', 'Claude Haiku 5.5', 'O mais barato e rápido, com texto mais simples.', 'Anthropic', 0.012725],
    ],
  },
  {
    agente: 'NARRACAO', rotulo: 'Voz', resumo: 'na voz', base: 'Até 2.800 caracteres narrados (7 cenas de até 400).', padrao: 'minimax/speech-2.8-turbo',
    opcoes: [
      ['minimax/speech-2.8-turbo', 'MiniMax Speech 2.8 Turbo', 'Voz natural em português, gerada mais rápido.', 'Replicate', 0.168],
      ['minimax/speech-2.8-hd', 'MiniMax Speech 2.8 HD', 'A mesma voz com pausas e entonação mais cuidadas, para a versão final.', 'Replicate', 0.28],
    ],
  },
  {
    agente: 'IMAGENS', rotulo: 'Imagem das cenas', resumo: 'nas imagens das cenas', base: 'Até 7 imagens, uma por cena.', padrao: 'black-forest-labs/flux-1.1-pro-ultra',
    opcoes: [
      ['black-forest-labs/flux-1.1-pro-ultra', 'FLUX 1.1 Pro Ultra (raw)', 'Fotografia mais realista, com aparência natural e menos processada.', 'Replicate', 0.42],
      ['black-forest-labs/flux-1.1-pro', 'FLUX 1.1 Pro', 'Boa fotografia, com menos detalhe que o Ultra.', 'Replicate', 0.28],
      ['black-forest-labs/flux-krea-dev', 'FLUX Krea Dev', 'O mais barato, com aparência menos fotográfica.', 'Replicate', 0.175],
    ],
  },
];
const MOTIVO_APRESENTADOR_VIDEO = 'Chega com o vídeo realista com apresentador. Até lá, o vídeo é narrado, sem ninguém na tela, com a voz do personagem escolhido ou a voz padrão.';
const escolhaModelosVideo = Object.fromEntries(AGENTES_MODELOS_VIDEO.map((a) => [a.agente, a.padrao]));
function opcaoEscolhidaVideo(agente) {
  const a = AGENTES_MODELOS_VIDEO.find((item) => item.agente === agente);
  return a.opcoes.find(([id]) => id === escolhaModelosVideo[agente]);
}
function somaModelosVideo() {
  return Math.round(AGENTES_MODELOS_VIDEO.reduce((soma, a) => soma + opcaoEscolhidaVideo(a.agente)[4], 0) * 1e6) / 1e6;
}
function textoTotalModelosVideo() {
  const partes = AGENTES_MODELOS_VIDEO.map((a) => `${a.rotulo.toLowerCase()} ${dolarModelo(opcaoEscolhidaVideo(a.agente)[4])}`);
  return `Custo estimado do vídeo: até ${dolarModelo(somaModelosVideo())} (${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}).`;
}
function textoModelosUsadosVideo() {
  const partes = AGENTES_MODELOS_VIDEO.map((a) => `${opcaoEscolhidaVideo(a.agente)[1]} ${a.resumo}`);
  return `Modelos: ${partes.slice(0, -1).join(', ')} e ${partes.at(-1)}. Estimativa: até ${dolarModelo(somaModelosVideo())}.`;
}
/** Escolha de modelos (o mesmo bloco do painel): aberta no vazio e fechada em gerar de novo. */
function criarEscolhaModelosVideo({ aberto, simulado }) {
  const grupos = AGENTES_MODELOS_VIDEO.map((a) => el('fieldset', { class: 'grupo-modelo' },
    el('legend', {}, a.rotulo),
    el('p', { class: 'nota' }, a.base),
    el('div', { class: 'opcoes-modelo' }, ...a.opcoes.map(([id, nome, descricao, provedor, custo]) =>
      el('label', { class: 'opcao-logotipo opcao-modelo' },
        el('input', { type: 'radio', name: `modelo-video-${a.agente}`, value: id, checked: escolhaModelosVideo[a.agente] === id, 'data-agente-modelo': a.agente }),
        el('span', { class: 'nome-logotipo nome-modelo' }, nome, id === a.padrao && el('span', { class: 'etiqueta-neutra' }, 'Padrão')),
        el('span', { class: 'nota' }, descricao),
        el('span', { class: 'metadados custo-modelo' }, `${provedor}, até ${dolarModelo(custo)}`))))));
  return el('details', { class: 'modelos-video', open: aberto },
    el('summary', {}, criarIcone('i-baixo', 'icone-expandir'), el('span', {}, 'Modelos da geração'),
      // Sem o ponto, o leitor de tela juntaria o título e a soma numa palavra só.
      el('span', { class: 'visualmente-oculto' }, '. '),
      el('span', { class: 'modelos-video-soma', 'data-soma-modelos-video': '' }, `Custo estimado: até ${dolarModelo(somaModelosVideo())}`)),
    el('div', { class: 'modelos-video-corpo' },
      el('p', { class: 'nota' }, 'Cada etapa já vem com o modelo padrão, o mais realista nas imagens. A estimativa é o teto pelos limites da geração (até 7 cenas). Uma chamada que falha e é repetida é cobrada de novo, fora do teto. Uma narração acima de 60 segundos só é recusada depois de a voz e as imagens serem pagas: o custo fica dentro do teto, mas o vídeo se perde, e é preciso gerar um vídeo novo. O custo real aparece no vídeo pronto.'),
      simulado && el('div', { class: 'faixa faixa-compacta faixa-info', role: 'status' }, criarIcone('i-info'),
        el('p', {}, el('strong', {}, 'Informação:'), ' neste ambiente os provedores são simulados: nenhum modelo é chamado e nada é cobrado. A escolha fica gravada no vídeo do mesmo jeito.')),
      ...grupos,
      el('div', { class: 'grupo-modelo' },
        el('p', { class: 'grupo-modelo-titulo' }, 'Vídeo com apresentador'),
        el('p', { class: 'nota' }, el('strong', {}, 'Indisponível:'), ` ${MOTIVO_APRESENTADOR_VIDEO}`)),
      el('p', { class: 'modelos-video-total', 'aria-live': 'polite', 'data-total-modelos-video': '' }, textoTotalModelosVideo())));
}
function criarExemploModelosVideo(estado) {
  const area = el('section', { class: 'area-video', 'aria-label': 'Modelos da geração de vídeo, exemplo' },
    el('div', { class: 'area-video-cabecalho' }, el('h5', {}, 'Vídeo curto 9:16'),
      estado === 'fila' ? el('span', { class: 'estado neutro' }, criarIcone('i-relogio'), 'Na fila')
        : estado === 'pronto' ? el('span', { class: 'estado sucesso' }, criarIcone('i-sucesso'), 'Pronto')
          : estado === 'falhou' ? el('span', { class: 'estado erro' }, criarIcone('i-x-circulo'), 'Falhou') : ''));
  const vazia = el('div', { class: 'area-video-vazia' }, criarIcone('i-video'),
    el('div', {},
      el('p', {}, 'Gere um vídeo vertical de 30 a 60 segundos, narrado e legendado, só com fatos da versão 2 do artigo, a aprovada.'),
      el('p', { class: 'nota' }, 'Roteiro, narração com voz sintética, uma imagem por cena e legenda gravada no vídeo e em arquivo WebVTT.')));
  const gerar = barraAreaVideo(el('button', { type: 'button', class: 'botao secundario', 'data-modelos-video-ir': 'fila' }, 'Gerar vídeo'));
  if (estado === 'revisor') {
    // O revisor não vê a escolha; "Gerar vídeo" fica visível, indisponível e com o motivo (issue #60).
    area.append(vazia, barraAreaVideo(
      el('button', { type: 'button', class: 'botao secundario', 'aria-disabled': 'true', 'aria-describedby': 'motivo-modelos-gerar' }, 'Gerar vídeo'),
      [el('p', { class: 'motivo-acao', id: 'motivo-modelos-gerar' }, criarIcone('i-info'), el('b', {}, 'Indisponível:'), ' Gerar vídeo é uma ação de editor ou administrador.')]));
  } else if (estado === 'carregando') {
    area.append(vazia, el('p', { class: 'nota', role: 'status' }, 'Carregando os modelos da geração.'), gerar);
  } else if (estado === 'erro') {
    area.append(vazia,
      el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
        el('div', { class: 'faixa-texto' },
          el('p', {}, el('strong', {}, 'Erro:'), ' Não foi possível carregar os modelos. "Gerar vídeo" usa os padrões do servidor.'),
          // "Carregar de novo", e não "Tentar de novo": no vídeo que falhou, "Tentar de novo" é o pedido pago.
          el('button', { type: 'button', class: 'botao secundario compacto area-video-tentar', 'aria-label': 'Carregar os modelos de novo', 'data-modelos-video-ir': 'vazio' }, 'Carregar de novo'))),
      gerar);
  } else if (estado === 'fila') {
    area.append(
      el('p', { class: 'area-video-meta' }, 'Versão 2 do artigo, vídeo 1, pedido por Alex Moura hoje às 10:00.'),
      el('p', { class: 'area-video-meta' }, textoModelosUsadosVideo()),
      el('div', { class: 'area-video-andamento' }, el('p', { role: 'status', tabindex: '-1' }, 'Na fila: a geração começa em instantes.')));
  } else if (estado === 'falhou') {
    // "Tentar de novo": a escolha fechada começa com os modelos do vídeo que falhou, e o pedido sai com eles.
    area.append(
      el('p', { class: 'area-video-meta' }, 'Versão 2 do artigo, vídeo 1, pedido por Alex Moura hoje às 10:00.'),
      el('p', { class: 'area-video-meta' }, textoModelosUsadosVideo()),
      el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
        el('p', {}, el('strong', {}, 'Falhou:'), ' O provedor recusou o pedido por falta de crédito.')),
      criarEscolhaModelosVideo({ aberto: false, simulado: false }),
      barraAreaVideo(el('button', { type: 'button', class: 'botao secundario', 'data-modelos-video-ir': 'fila' }, 'Tentar de novo')));
  } else if (estado === 'pronto') {
    // "Gerar de novo": a escolha fechada começa com os modelos do vídeo pronto. Os downloads ficam
    // logo abaixo do vídeo, e a escolha, logo acima de "Gerar de novo" (issue #84).
    area.append(
      el('p', { class: 'area-video-meta' }, 'Versão 2 do artigo, vídeo 1, pedido por Alex Moura hoje às 10:00.'),
      el('p', { class: 'area-video-meta' }, textoModelosUsadosVideo()),
      el('p', { class: 'area-video-meta' }, 'Duração 0:42, gerado hoje às 10:04.'),
      barraAreaVideo([
        el('button', { type: 'button', class: 'botao secundario' }, 'Baixar vídeo'),
        el('button', { type: 'button', class: 'botao terciario' }, 'Baixar legenda')]),
      criarEscolhaModelosVideo({ aberto: false, simulado: false }),
      barraAreaVideo(el('button', { type: 'button', class: 'botao terciario', 'data-modelos-video-ir': 'fila' }, 'Gerar de novo')));
  } else {
    area.append(vazia, criarEscolhaModelosVideo({ aberto: true, simulado: estado === 'simulado' }), gerar);
  }
  return area;
}
const destinoModelosVideo = document.querySelector('[data-modelos-video-exemplo]');
function montarModelosVideo(estado = document.querySelector('input[name="estado-modelos-video"]:checked')?.value ?? 'vazio') {
  if (!destinoModelosVideo) return;
  destinoModelosVideo.replaceChildren(criarExemploModelosVideo(estado));
}
for (const opcao of document.querySelectorAll('input[name="estado-modelos-video"]')) opcao.addEventListener('change', () => montarModelosVideo());
// Trocar a opção atualiza a soma do resumo e o total por etapa (anunciado pelo aria-live).
destinoModelosVideo?.addEventListener('change', (evento) => {
  const radio = evento.target.closest('[data-agente-modelo]');
  if (!radio) return;
  escolhaModelosVideo[radio.dataset.agenteModelo] = radio.value;
  destinoModelosVideo.querySelector('[data-soma-modelos-video]').textContent = `Custo estimado: até ${dolarModelo(somaModelosVideo())}`;
  destinoModelosVideo.querySelector('[data-total-modelos-video]').textContent = textoTotalModelosVideo();
});
// Gerar leva a simulação para "Pedido feito", com os modelos gravados no vídeo, como no painel.
destinoModelosVideo?.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-modelos-video-ir]');
  if (!botao) return;
  const opcao = document.querySelector(`input[name="estado-modelos-video"][value="${botao.dataset.modelosVideoIr}"]`);
  if (opcao) opcao.checked = true;
  montarModelosVideo();
  destinoModelosVideo.querySelector('[role="status"]')?.focus?.();
});
montarModelosVideo();

/* ===== Componentes: barra de carregamento e avatar ===== */
const barraExemplo = document.querySelector('[data-progresso-exemplo]');
const textoProgresso = document.querySelector('[data-progresso-texto]');
const botaoProgresso = document.querySelector('[data-iniciar-progresso]');
botaoProgresso.addEventListener('click', async () => {
  if (estaOcupado(botaoProgresso)) return;
  marcarOcupado(botaoProgresso);
  for (let valor = 0; valor <= 100; valor += 10) {
    barraExemplo.setAttribute('aria-valuenow', String(valor));
    barraExemplo.setAttribute('aria-valuetext', `${valor}%, ${Math.floor(valor / 34)} de 3 peças`);
    barraExemplo.querySelector('span').style.setProperty('--valor', `${valor}%`);
    textoProgresso.textContent = `${valor}% · ${Math.floor(valor / 34)} de 3 peças`;
    await espera(260);
  }
  liberar(botaoProgresso);
  botaoProgresso.textContent = 'Recomeçar';
});

// Foto de demonstração: silhueta neutra desenhada aqui (sem foto de pessoa real). A segunda falha de propósito.
const FOTO_DEMONSTRACAO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#6E6E6E"/><circle cx="20" cy="15" r="7" fill="#DADADA"/><path d="M6 40c1-9 7-13 14-13s13 4 14 13z" fill="#DADADA"/></svg>')}`;
for (const [seletor, origem] of [['[data-avatar-foto]', FOTO_DEMONSTRACAO], ['[data-avatar-foto-falha]', 'data:image/png;base64,ZmFsaGE=']]) {
  const foto = document.querySelector(seletor);
  foto.addEventListener('error', () => {
    foto.hidden = true;
    foto.nextElementSibling.hidden = false;
  });
  foto.src = origem;
}

/* ===== Módulo de Mídia (Entrega 2 · prévia) ===== */
// As peças nascem da versão aprovada do artigo (Blog-First, ADR-010). Aprovação e regeneração são por peça;
// a publicação nas redes é da v2 e não aparece como ação disponível.
const CANAIS = [
  ['youtube', 'YouTube', 'Título e descrição'],
  ['instagram', 'Instagram', 'Legenda e hashtags'],
  ['tiktok', 'TikTok', 'Legenda curta'],
  ['facebook', 'Facebook', 'Post'],
  ['pinterest', 'Pinterest', 'Título e descrição do pin'],
  ['whatsapp', 'WhatsApp', 'Mensagem com link'],
];
const ESTADOS_PECA = {
  gerando: { rotulo: 'Gerando', tom: 'neutro', icone: 'i-processando' },
  pronta: { rotulo: 'Pronta para aprovar', tom: 'neutro', icone: 'i-relogio' },
  aprovada: { rotulo: 'Aprovada', tom: 'sucesso', icone: 'i-check' },
  falhou: { rotulo: 'Falhou', tom: 'erro', icone: 'i-x-circulo' },
};
const etiquetaPeca = (estado) => el('span', { class: `estado ${ESTADOS_PECA[estado].tom}` }, criarIcone(ESTADOS_PECA[estado].icone), ESTADOS_PECA[estado].rotulo);

// Texto de cada canal por versão: regenerar troca a redação (v1, v2, v3…), e a prévia por canal acompanha.
// A v1 do Pinterest tem o título longo de propósito: demonstra o aviso de texto acima do limite estimado.
const TEXTOS_CALIBRAR = {
  youtube: [
    'Como calibrar pneus em 3 passos · Onde achar a pressão certa, por que calibrar com os pneus frios e por que incluir o estepe. Guia completo no blog Oficina em Dia. #pneus #manutencao',
    'Calibragem certa em 3 passos · Pressão indicada, pneus frios e estepe junto. O passo a passo completo está no blog Oficina em Dia. #pneus',
  ],
  instagram: [
    'Pneu calibrado roda com mais segurança e gasta menos. A pressão certa está na porta do motorista ou no manual, e a conferência vale com os pneus frios. Guia completo no link da bio. #manutencao #pneus',
    'Três passos para calibrar: pressão da porta do motorista, pneus frios e estepe junto. A cada 15 dias e antes de viajar. Guia completo no link da bio. #pneus #seguranca',
  ],
  tiktok: [
    'Calibrar pneu em 3 passos: pressão do manual, pneus frios, estepe junto. Guia completo no perfil. #pneus #carro',
    'Pneu frio, pressão da porta do motorista e estepe junto. Calibragem em 3 passos. #pneus',
  ],
  facebook: [
    'Você confere a calibragem a cada 15 dias? Veja onde encontrar a pressão indicada, o que muda quando os pneus estão frios e por que o estepe entra na conta. O guia completo está no blog, com a lista para levar ao posto.',
    'Calibragem em 3 passos: pressão da porta do motorista, pneus frios e estepe junto. O guia completo está no blog.',
  ],
  pinterest: [
    'Como calibrar pneus do carro em casa ou no posto: onde achar a pressão certa, quando conferir e por que incluir o estepe · Passo a passo do blog Oficina em Dia.',
    'Como calibrar pneus: pressão certa e quando conferir · Passo a passo do blog Oficina em Dia.',
  ],
  whatsapp: [
    'Guia rápido: como calibrar os pneus em 3 passos, com a pressão certa e quando conferir.',
    'Calibrar pneus em 3 passos: pressão indicada, pneus frios e estepe junto. Vale salvar.',
  ],
};
function textoCanal(canal, pauta, versao = 1) {
  const site = siteDe(pauta.site);
  if (pauta.id === 'calibrar-pneus') return TEXTOS_CALIBRAR[canal][(versao - 1) % TEXTOS_CALIBRAR[canal].length];
  return `${pauta.titulo} · Resumo do artigo para ${CANAIS.find(([id]) => id === canal)[1]}, com link para ${site.host}. Texto de demonstração, v${versao}.`;
}
const urlArtigo = (pauta) => `https://${siteDe(pauta.site).host}/${slugDe(pauta.titulo)}`;

const pacotes = {};
function criarPacote(pauta, estadoInicial = 'gerando') {
  const aprovada = dadosAprovados(pauta) ?? { numero: 1 };
  const pecas = [
    ...CANAIS.map(([canal, nome, formato]) => ({ id: canal, tipo: 'texto', nome: `Texto · ${nome}`, formato, versao: 1, estado: estadoInicial })),
    { id: 'criativo', tipo: 'criativo', nome: 'Criativo', formato: 'Imagem em 4:5, 1:1, 2:3, 9:16 e 16:9', versao: 1, estado: estadoInicial },
    { id: 'carrossel', tipo: 'carrossel', nome: 'Carrossel', formato: '3 quadros', versao: 1, estado: estadoInicial },
    { id: 'video', tipo: 'video', proporcao: '9x16', nome: 'Vídeo 9:16', formato: 'Vertical · roteiro, narração e legenda', versao: 1, estado: estadoInicial },
    { id: 'video-16x9', tipo: 'video', proporcao: '16x9', nome: 'Vídeo 16:9', formato: 'Horizontal · mesmo roteiro, reeditado', versao: 1, estado: estadoInicial },
  ];
  pacotes[pauta.id] = { pautaId: pauta.id, versaoArtigo: aprovada.numero, criadoEm: new Date(), pecas };
  return pacotes[pauta.id];
}

// Pacotes que já existem na prévia, para a lista de Peças não começar vazia.
{
  const chuva = criarPacote(pautaPorId('pneus-chuva'), 'pronta');
  chuva.criadoEm = haMinutos(60 * 20);
  for (const id of ['youtube', 'instagram', 'facebook']) chuva.pecas.find((peca) => peca.id === id).estado = 'aprovada';
  for (const peca of chuva.pecas.filter((item) => item.tipo === 'video')) peca.indisponivel = 'o arquivo de demonstração desta página é o do artigo “Como calibrar pneus”.';
  const agasalho = criarPacote(pautaPorId('campanha-agasalho'), 'pronta');
  agasalho.criadoEm = haMinutos(60 * 6);
  agasalho.pecas.find((peca) => peca.id === 'video').estado = 'falhou';
}

let midiaAtual = null;
const podeTerMidia = (pauta) => ['aprovada', 'publicada', 'publicando'].includes(pauta?.estado);

function abrirMidia(id, { criar = false } = {}) {
  const pauta = pautaPorId(id);
  if (!podeTerMidia(pauta)) {
    mostrarToast({ tipo: 'atencao', titulo: 'Mídia indisponível', texto: 'As peças nascem da versão aprovada do artigo. Aprove a pauta primeiro.', tempo: 8000, grupo: 'midia' });
    return;
  }
  midiaAtual = id;
  if (!pacotes[id] && criar) gerarPacote(pauta);
  irParaVista('midia-artigo');
  levarAoPainel();
}

function gerarPacote(pauta) {
  const pacote = criarPacote(pauta, 'gerando');
  const falharVideo = document.querySelector('input[name="geracao-video"]:checked')?.value === 'falha';
  pacote.pecas.forEach((peca, indice) => {
    window.setTimeout(() => {
      if (peca.estado !== 'gerando') return;
      peca.estado = peca.tipo === 'video' && falharVideo ? 'falhou' : 'pronta';
      if (vistaAtual === 'midia-artigo' && midiaAtual === pauta.id) atualizarPeca(pauta.id, peca.id);
      if (vistaAtual === 'midia-pecas') renderizarPacotes();
    }, 700 + indice * 450 + (peca.tipo === 'video' ? 1400 : 0));
  });
  mostrarToast({ tipo: 'info', titulo: 'Gerando as peças', texto: `“${pauta.titulo}”: textos dos canais, criativo, carrossel e vídeos 9:16 e 16:9, a partir da v${pacote.versaoArtigo} aprovada.`, grupo: 'midia' });
}

function resumoPacote(pacote) {
  const contar = (estado) => pacote.pecas.filter((peca) => peca.estado === estado).length;
  return { total: pacote.pecas.length, gerando: contar('gerando'), pronta: contar('pronta'), aprovada: contar('aprovada'), falhou: contar('falhou') };
}

function textoResumoPacote(pacote) {
  const r = resumoPacote(pacote);
  return [`${r.total} peças`, r.aprovada && `${r.aprovada} aprovadas`, r.pronta && `${r.pronta} para aprovar`, r.gerando && `${r.gerando} gerando`, r.falhou && `${r.falhou} ${r.falhou === 1 ? 'falhou' : 'falharam'}`].filter(Boolean).join(' · ');
}

function renderizarPacotes() {
  const lista = document.querySelector('[data-lista-pacotes]');
  const comPacote = Object.values(pacotes).sort((a, b) => b.criadoEm - a.criadoEm);
  const semPacote = pautas.filter((pauta) => podeTerMidia(pauta) && !pacotes[pauta.id]).slice(0, 4);
  lista.replaceChildren(
    ...comPacote.map((pacote) => {
      const pauta = pautaPorId(pacote.pautaId);
      const r = resumoPacote(pacote);
      return el('li', { class: 'pacote' },
        el('div', { class: 'pacote-texto' },
          el('a', { class: 'link-pauta', href: '#vista-midia-artigo', 'data-abrir-midia': pauta.id }, pauta.titulo),
          el('p', { class: 'metadados' }, `${siteDe(pauta.site).curto} · artigo v${pacote.versaoArtigo} · criado ${relativo(pacote.criadoEm)}`),
          el('p', { class: r.falhou ? 'proxima-acao falha' : r.pronta ? 'proxima-acao' : 'proxima-acao concluida' },
            criarIcone(r.falhou ? 'i-x-circulo' : r.pronta ? 'i-direita' : 'i-check'), el('b', {}, r.falhou ? 'Falhou:' : r.pronta ? 'Próxima ação:' : 'Concluída:'),
            ` ${r.falhou ? 'uma peça não foi gerada; tente de novo no pacote.' : r.pronta ? `aprovar ${r.pronta} ${r.pronta === 1 ? 'peça' : 'peças'}.` : textoResumoPacote(pacote)}`)),
        el('p', { class: 'metadados' }, textoResumoPacote(pacote)));
    }),
    ...semPacote.map((pauta) => el('li', { class: 'pacote' },
      el('div', { class: 'pacote-texto' },
        el('span', { class: 'titulo-sem-pacote' }, pauta.titulo),
        el('p', { class: 'metadados' }, `${siteDe(pauta.site).curto} · ${ESTADOS[pauta.estado].rotulo.toLowerCase()} · sem pacote de mídia`)),
      pode('criar')
        ? el('button', { type: 'button', class: 'botao secundario compacto', 'data-abrir-midia-criar': pauta.id, 'aria-label': `Criar mídia: ${pauta.titulo}` }, 'Criar mídia')
        : el('span', { class: 'nota' }, 'Criada por editor ou administrador'))));
}

document.querySelector('[data-lista-pacotes]').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-abrir-midia-criar]');
  if (botao) abrirMidia(botao.dataset.abrirMidiaCriar, { criar: true });
});

function corpoPeca(pauta, peca) {
  if (peca.estado === 'gerando') {
    return el('div', { class: 'peca-gerando', role: 'status' }, el('div', { class: 'barra-carregamento', 'aria-hidden': 'true' }, el('span')), el('p', { class: 'nota' }, `Gerando ${peca.nome.toLowerCase()}…`));
  }
  if (peca.estado === 'falhou') {
    return el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
      el('p', {}, el('strong', {}, 'Erro:'), ` a geração ${peca.tipo === 'video' ? 'do vídeo' : 'desta peça'} falhou (simulação). As outras peças continuam; nada foi perdido.`));
  }
  if (peca.tipo === 'texto') {
    const texto = textoCanal(peca.id, pauta, peca.versao);
    return el('div', {}, el('p', { class: 'texto-peca' }, peca.id === 'whatsapp' ? `${texto} ${urlArtigo(pauta)}` : texto),
      el('p', { class: 'metadados' }, `${texto.length} caracteres`));
  }
  if (peca.tipo === 'criativo' || peca.tipo === 'carrossel') {
    const formatos = peca.tipo === 'criativo'
      ? [['Instagram Feed', '4 / 5'], ['Facebook Feed', '1 / 1'], ['Pinterest', '2 / 3'], ['Stories e status', '9 / 16'], ['YouTube, miniatura', '16 / 9']]
      : obterQuadrosCanal(pauta, peca.versao).map(([titulo], indice) => [`Quadro ${indice + 1}: ${titulo}`, '4 / 5']);
    return el('ul', { class: 'formatos-criativo', role: 'list', 'aria-label': peca.tipo === 'criativo' ? 'Formatos do criativo' : 'Quadros do carrossel' },
      ...formatos.map(([rotulo, proporcao]) =>
        el('li', {}, el('span', { class: 'quadro-criativo', style: `aspect-ratio: ${proporcao}`, 'aria-hidden': 'true' }, el('span', {}, pauta.titulo)), el('span', { class: 'metadados' }, `${rotulo} · ${proporcao.replace(' / ', ':')}`))));
  }
  const video = obterVideoCalibrar(peca.proporcao);
  const uso = el('p', { class: 'nota uso-formato' }, peca.proporcao === '16x9'
    ? 'Quando usar: YouTube (vídeo horizontal), Facebook Feed e link compartilhado. Reeditado para a horizontal, sem esticar nem faixas.'
    : 'Quando usar: TikTok, Reels, Shorts, Stories e status. Tela cheia no celular, com área segura para legenda e botões.');
  if (pauta.id === 'calibrar-pneus') return el('div', { class: 'corpo-video' }, uso, criarReprodutor(video, { formato: peca.proporcao }));
  return el('div', { class: 'corpo-video' }, uso, criarReprodutor(video, { formato: peca.proporcao, estado: 'indisponivel', motivoIndisponivel: peca.indisponivel ?? 'o arquivo de demonstração desta página é o do artigo “Como calibrar pneus”.' }));
}

function itemPeca(pauta, peca) {
  const acoes = [];
  if (pode('criar') || pode('aprovar')) {
    if (peca.estado === 'pronta') acoes.push(el('button', { type: 'button', class: 'botao secundario compacto', 'data-peca-acao': 'aprovar', 'aria-label': `Aprovar ${peca.nome}` }, criarIcone('i-check'), 'Aprovar peça'));
    if (peca.estado === 'falhou') acoes.push(el('button', { type: 'button', class: 'botao secundario compacto', 'data-peca-acao': 'tentar', 'aria-label': `Tentar de novo: ${peca.nome}` }, criarIcone('i-atualizar'), 'Tentar de novo'));
    if (peca.estado === 'pronta' || peca.estado === 'aprovada') acoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-peca-acao': 'regenerar', 'aria-label': `Regenerar ${peca.nome}` }, 'Regenerar'));
  }
  const icone = peca.tipo === 'texto' ? 'i-texto-canal' : peca.tipo === 'video' ? 'i-video' : 'i-imagem';
  return el('li', { class: `peca peca-${peca.tipo}`, 'data-peca': peca.id, 'aria-labelledby': `peca-${peca.id}-titulo` },
    el('div', { class: 'peca-cabecalho' },
      criarIcone(icone),
      el('h4', { id: `peca-${peca.id}-titulo` }, peca.nome, el('span', { class: 'metadados' }, ` · ${peca.formato} · v${peca.versao}`)),
      etiquetaPeca(peca.estado)),
    corpoPeca(pauta, peca),
    acoes.length ? el('div', { class: 'acoes-peca' }, ...acoes) : null);
}

function atualizarPeca(pautaId, pecaId) {
  const pauta = pautaPorId(pautaId);
  const peca = pacotes[pautaId].pecas.find((item) => item.id === pecaId);
  const atual = document.querySelector(`[data-lista-pecas] [data-peca="${pecaId}"]`);
  const tinhaFoco = atual?.contains(document.activeElement);
  const novo = itemPeca(pauta, peca);
  if (atual) atual.replaceWith(novo);
  if (tinhaFoco) (novo.querySelector('[data-peca-acao]') ?? novo.querySelector('h4')).focus?.();
  document.querySelector('[data-midia-resumo]').textContent = textoResumoPacote(pacotes[pautaId]);
  // A prévia por canal lê a mesma peça e versão: se ela (ou o texto do destino) mudou, a prévia é refeita.
  if (pecaNaPrevia(pecaId)) renderizarPreviaCanal(pauta, pacotes[pautaId]);
  else atualizarOpcoesPeca(pacotes[pautaId]);
}

/* Prévia por canal: o mesmo artigo em cada destino, lendo a peça e a versão exibidas no pacote.
   Composições próprias do Apollo (sem logos nem cópia de interface). Medidas, áreas seguras e limites são
   exemplos desta simulação, marcados como "Referência visual estimada", não regras oficiais das plataformas.
   legenda: sobreposta (vertical), abaixo (feed), acima (Facebook), titulo (YouTube), pin, na-arte (stories e status),
   mensagem (WhatsApp, com prévia do link). corte: caracteres antes do "ver mais". area: margens cobertas pelos
   elementos da plataforma, em fração da altura (base, topo) e da largura (lateral). */
const DESTINOS_PREVIA = [
  ['tiktok', 'TikTok', 'TikTok', { proporcao: '9 / 16', texto: 'tiktok', pecas: ['criativo', 'video', 'carrossel'], legenda: 'sobreposta', corte: 70,
    capa: 'Capa: quadro escolhido do vídeo; nas fotos, o primeiro quadro.', hashtags: 'Dentro da legenda, depois do texto.', area: { base: 0.26, topo: 0.08, lateral: 0.16 } }],
  ['instagram-reels', 'Instagram', 'Instagram · Reels', { proporcao: '9 / 16', texto: 'instagram', pecas: ['video'], legenda: 'sobreposta', corte: 60,
    capa: 'Capa 9:16; no perfil aparece recortada ao centro.', hashtags: 'No fim da legenda, escondidas pelo “ver mais”.', area: { base: 0.22, topo: 0.08, lateral: 0.14 } }],
  ['instagram-feed', 'Instagram', 'Instagram · Feed', { proporcao: '4 / 5', texto: 'instagram', pecas: ['carrossel', 'criativo'], legenda: 'abaixo', corte: 125,
    capa: 'Capa: o primeiro quadro do carrossel ou a imagem.', hashtags: 'No fim da legenda, depois do “ver mais”.' }],
  ['instagram-stories', 'Instagram', 'Instagram · Stories', { proporcao: '9 / 16', texto: null, pecas: ['criativo', 'video'], legenda: 'na-arte',
    capa: 'Sem capa: abre no primeiro quadro.', hashtags: 'Não usa; o texto fica na arte.', area: { base: 0.14, topo: 0.12, lateral: 0.06 } }],
  ['youtube-shorts', 'YouTube', 'YouTube · Shorts', { proporcao: '9 / 16', texto: 'youtube', pecas: ['video'], legenda: 'sobreposta', corte: 50,
    capa: 'Capa: quadro do vídeo.', hashtags: 'Acima do título, as três primeiras.', area: { base: 0.24, topo: 0.08, lateral: 0.14 } }],
  ['youtube-video', 'YouTube', 'YouTube · vídeo horizontal', { proporcao: '16 / 9', texto: 'youtube', pecas: ['video-16x9'], legenda: 'titulo', corte: 100,
    capa: 'Miniatura 16:9 com o título da pauta; o cartaz do vídeo horizontal.', hashtags: 'Na descrição; as três primeiras sobem para cima do título.' }],
  ['whatsapp-conversa', 'WhatsApp', 'WhatsApp · conversa', { proporcao: '1.91 / 1', texto: 'whatsapp', pecas: ['whatsapp', 'criativo', 'video'], legenda: 'mensagem',
    capa: 'Prévia do link: imagem 1,91:1, título e domínio do artigo.', hashtags: 'Não usa.' }],
  ['whatsapp-grupo', 'WhatsApp', 'WhatsApp · grupo', { proporcao: '1.91 / 1', texto: 'whatsapp', pecas: ['whatsapp', 'criativo', 'video'], legenda: 'mensagem', grupo: true,
    capa: 'Prévia do link igual à conversa; o nome de quem enviou aparece no balão.', hashtags: 'Não usa.' }],
  ['whatsapp-status', 'WhatsApp', 'WhatsApp · status', { proporcao: '9 / 16', texto: 'whatsapp', pecas: ['criativo', 'video'], legenda: 'na-arte',
    capa: 'Sem capa: abre no primeiro quadro.', hashtags: 'Não usa.', area: { base: 0.12, topo: 0.1, lateral: 0.06 } }],
  ['facebook-feed', 'Facebook', 'Facebook · Feed', { proporcao: '1 / 1', texto: 'facebook', pecas: ['criativo', 'carrossel', 'video-16x9', 'facebook'], legenda: 'acima', corte: 180,
    capa: 'Imagem 1:1; no vídeo, o cartaz 16:9; no texto com link, a prévia do link.', hashtags: 'Raras; ficam no texto.' }],
  ['facebook-reels', 'Facebook', 'Facebook · Reels', { proporcao: '9 / 16', texto: 'facebook', pecas: ['video'], legenda: 'sobreposta', corte: 60,
    capa: 'Capa: quadro do vídeo.', hashtags: 'No fim da legenda.', area: { base: 0.24, topo: 0.08, lateral: 0.14 } }],
  ['facebook-stories', 'Facebook', 'Facebook · Stories', { proporcao: '9 / 16', texto: null, pecas: ['criativo', 'video'], legenda: 'na-arte',
    capa: 'Sem capa: abre no primeiro quadro.', hashtags: 'Não usa.', area: { base: 0.14, topo: 0.12, lateral: 0.06 } }],
  ['pinterest', 'Pinterest', 'Pinterest · Pin', { proporcao: '2 / 3', texto: 'pinterest', pecas: ['criativo'], legenda: 'pin', limiteTitulo: 100,
    capa: 'O pin é a própria imagem 2:3.', hashtags: 'Não usa; o título e a descrição fazem a busca.' }],
];
const destinoPrevia = (id) => DESTINOS_PREVIA.find(([chave]) => chave === id) ?? DESTINOS_PREVIA[0];
// Rodapé do criativo vertical (endereço do guia), em fração da altura medida do topo. A v1 fica baixa demais para o
// TikTok: demonstra o aviso de conteúdo coberto pelos elementos da plataforma; a v2 sobe para dentro da área segura.
const RODAPE_CRIATIVO = { 1: [0.8, 0.86], 2: [0.62, 0.68] };

const previaCanais = document.querySelector('[data-previa-canais]');
const seletorCanal = previaCanais.querySelector('[data-canal-previa]');
const seletorPeca = previaCanais.querySelector('[data-peca-previa]');
const mostrarAreaSegura = previaCanais.querySelector('[data-area-segura]');
const palcoCanal = previaCanais.querySelector('[data-palco-canal]');
const fichaCanal = previaCanais.querySelector('[data-ficha-canal]');
let quadroCanal = 0;
let legendaAberta = false;
{
  const grupos = new Map();
  for (const [id, plataforma, nome] of DESTINOS_PREVIA) {
    if (!grupos.has(plataforma)) grupos.set(plataforma, el('optgroup', { label: plataforma }));
    grupos.get(plataforma).append(el('option', { value: id }, nome));
  }
  seletorCanal.replaceChildren(...grupos.values());
}

function obterQuadrosCanal(pauta, versao = 1) {
  if (pauta.id === 'calibrar-pneus') return versao % 2 ? [
    ['Calibrar pneus', 'O guia em três passos'],
    ['Pressão e temperatura', 'Confira a pressão indicada no manual e calibre com os pneus frios.'],
    ['Lembre do estepe', 'Faça a conferência antes de viajar. Leia o guia completo.'],
  ] : [
    ['3 passos para calibrar', 'Pressão certa, pneus frios e estepe junto'],
    ['Onde achar a pressão', 'Na porta do motorista ou no manual do carro.'],
    ['A cada 15 dias', 'E sempre antes de viajar. O guia completo está no blog.'],
  ];
  const origem = dadosAprovados(pauta)?.dados;
  return [
    [pauta.titulo, origem?.resumo || 'Resumo do artigo aprovado'],
    ['Da pauta ao conteúdo', origem?.meta || pauta.titulo],
    ['Leia no blog', siteDe(pauta.site).host],
  ];
}

const pecaDoPacote = (pacote, id) => pacote?.pecas.find((peca) => peca.id === id);
const pecaPronta = (peca) => peca && (peca.estado === 'pronta' || peca.estado === 'aprovada');
const rotuloPecaPrevia = (peca) => `${peca.nome} · v${peca.versao}${pecaPronta(peca) ? '' : ` · ${ESTADOS_PECA[peca.estado].rotulo.toLowerCase()}`}`;

// Peça compatível: só as do pacote que servem para o destino, com nome, versão e estado.
function atualizarOpcoesPeca(pacote) {
  if (!pacote) return;
  const [, , , config] = destinoPrevia(seletorCanal.value);
  const compativeis = config.pecas.map((id) => pecaDoPacote(pacote, id)).filter(Boolean);
  const anterior = seletorPeca.value;
  seletorPeca.replaceChildren(...compativeis.map((peca) => el('option', { value: peca.id }, rotuloPecaPrevia(peca))));
  seletorPeca.value = compativeis.some((peca) => peca.id === anterior) ? anterior : compativeis[0]?.id ?? '';
  previaCanais.querySelector('[data-ajuda-peca-previa]').textContent =
    `${compativeis.length} ${compativeis.length === 1 ? 'peça serve' : 'peças servem'} para este destino. As demais do pacote ficam fora da lista.`;
}

function pecaNaPrevia(pecaId) {
  if (previaCanais.hidden) return false;
  const [, , , config] = destinoPrevia(seletorCanal.value);
  return pecaId === seletorPeca.value || pecaId === config.texto;
}

function montarArteCanal(pauta, peca, proporcao, config) {
  if (peca.tipo === 'carrossel') return montarCarrossel(pauta, peca, proporcao);
  const [titulo, texto] = obterQuadrosCanal(pauta, peca.versao)[0];
  const rodape = RODAPE_CRIATIVO[peca.versao % 2 ? 1 : 2];
  const vertical = proporcao === '9 / 16';
  return el('div', { class: 'arte-canal', style: `aspect-ratio: ${proporcao}` },
    el('div', { class: 'arte-canal-texto' },
      el('p', { class: 'arte-canal-editoria' }, siteDe(pauta.site).curto),
      el('strong', {}, titulo), el('p', {}, config.legenda === 'na-arte' && pecaDoPacote(pacotes[pauta.id], config.texto)
        ? textoCanal(config.texto, pauta, pecaDoPacote(pacotes[pauta.id], config.texto).versao) : texto)),
    el('p', { class: 'arte-canal-rodape', 'data-rodape-arte': '', style: vertical ? `top: ${rodape[0] * 100}%` : null }, `${siteDe(pauta.site).host}/guia`));
}

// Carrossel navegável por botões, setas do teclado (com o foco no carrossel) e deslize no toque.
function montarCarrossel(pauta, peca, proporcao) {
  const quadros = obterQuadrosCanal(pauta, peca.versao);
  quadroCanal = Math.min(quadroCanal, quadros.length - 1);
  const [titulo, texto] = quadros[quadroCanal];
  return el('div', { class: 'carrossel-canal', role: 'group', 'aria-roledescription': 'carrossel', 'aria-label': `Carrossel ${peca.nome} v${peca.versao}. Setas esquerda e direita mudam o quadro.`, tabindex: '0', 'data-carrossel': '' },
    el('div', { class: 'arte-canal', style: `aspect-ratio: ${proporcao}`, role: 'group', 'aria-roledescription': 'quadro', 'aria-label': `${quadroCanal + 1} de ${quadros.length}` },
      el('div', { class: 'arte-canal-texto' }, el('p', { class: 'arte-canal-editoria' }, siteDe(pauta.site).curto), el('strong', {}, titulo), el('p', {}, texto))),
    el('div', { class: 'paginacao-carrossel' },
      el('button', { type: 'button', class: 'botao secundario compacto so-icone', 'data-passo-carrossel': '-1', 'aria-label': 'Quadro anterior', 'aria-disabled': quadroCanal === 0 ? 'true' : null }, criarIcone('i-esquerda')),
      el('span', { class: 'pontos-carrossel', 'aria-hidden': 'true' }, quadros.map((_, indice) => el('span', { class: indice === quadroCanal ? 'atual' : '' }))),
      el('span', { class: 'metadados', 'aria-live': 'polite' }, `Quadro ${quadroCanal + 1} de ${quadros.length}`),
      el('button', { type: 'button', class: 'botao secundario compacto so-icone', 'data-passo-carrossel': '1', 'aria-label': 'Próximo quadro', 'aria-disabled': quadroCanal === quadros.length - 1 ? 'true' : null }, criarIcone('i-direita'))));
}

function montarVideoPrevia(pauta, peca) {
  if (pauta.id !== 'calibrar-pneus') return el('p', { class: 'nota' }, 'O vídeo de demonstração está no pacote “Como calibrar pneus”.');
  return criarReprodutor(obterVideoCalibrar(peca.proporcao), { formato: peca.proporcao });
}

// Legenda com o corte do destino: o "ver mais" abre o texto todo; hashtags ficam destacadas.
function montarLegenda(texto, corte, rotulo) {
  const hashtags = texto.match(/#[\p{L}\d_]+/gu) ?? [];
  const semHashtags = texto.replace(/\s*#[\p{L}\d_]+/gu, '').trim();
  const cortar = corte && texto.length > corte && !legendaAberta;
  const visivel = cortar ? `${texto.slice(0, corte).replace(/\s+\S*$/, '')}…` : semHashtags;
  return el('div', { class: 'legenda-canal' },
    el('p', {}, rotulo && el('strong', {}, `${rotulo} `), visivel,
      !cortar && hashtags.length ? [' ', ...hashtags.map((tag) => el('span', { class: 'hashtag' }, tag, ' '))] : null),
    corte && texto.length > corte ? el('button', { type: 'button', class: 'link-acao', 'data-ver-mais': '', 'aria-expanded': String(legendaAberta) }, legendaAberta ? 'ver menos' : 'ver mais') : null);
}

function renderizarPreviaCanal(pauta, pacote) {
  previaCanais.hidden = !pacote;
  if (!pacote) {
    palcoCanal.replaceChildren();
    fichaCanal.replaceChildren();
    return;
  }
  atualizarOpcoesPeca(pacote);
  const [, plataforma, nome, config] = destinoPrevia(seletorCanal.value);
  const peca = pecaDoPacote(pacote, seletorPeca.value);
  const pecaTexto = config.texto ? pecaDoPacote(pacote, config.texto) : null;
  const site = siteDe(pauta.site);
  const texto = pecaTexto ? textoCanal(pecaTexto.id, pauta, pecaTexto.versao) : '';
  const comArea = Boolean(config.area) && peca?.tipo !== 'texto';
  previaCanais.querySelector('[data-opcao-area-segura]').hidden = !comArea;
  const avisos = [];

  // Peça ainda gerando ou com falha: a prévia diz isso e volta sozinha quando a regeneração termina.
  let midia;
  if (!peca) midia = el('p', { class: 'nota' }, 'Nenhuma peça do pacote serve para este destino.');
  else if (peca.estado === 'gerando') midia = el('div', { class: 'peca-gerando', role: 'status' }, el('div', { class: 'barra-carregamento', 'aria-hidden': 'true' }, el('span')), el('p', { class: 'nota' }, `Gerando ${peca.nome.toLowerCase()} v${peca.versao}… a prévia se atualiza quando terminar.`));
  else if (peca.estado === 'falhou') midia = el('div', { class: 'faixa faixa-compacta faixa-erro' }, criarIcone('i-erro'), el('p', {}, el('strong', {}, 'Falhou:'), ` ${peca.nome} não foi gerada. Use “Tentar de novo” na peça, abaixo.`));
  else if (peca.tipo === 'video') midia = montarVideoPrevia(pauta, peca);
  else if (peca.tipo === 'texto') midia = null;
  else midia = montarArteCanal(pauta, peca, config.legenda === 'mensagem' ? '1.91 / 1' : config.proporcao, config);

  // Aviso de área segura: o rodapé do criativo vertical cai sob os elementos da plataforma (cálculo da simulação).
  if (comArea && peca?.tipo === 'criativo' && pecaPronta(peca)) {
    const [, fim] = RODAPE_CRIATIVO[peca.versao % 2 ? 1 : 2];
    if (fim > 1 - config.area.base) avisos.push(['area', `O endereço do guia (rodapé do criativo v${peca.versao}) fica entre ${Math.round(RODAPE_CRIATIVO[peca.versao % 2 ? 1 : 2][0] * 100)}% e ${Math.round(fim * 100)}% da altura, sob a legenda e os botões, que cobrem os últimos ${Math.round(config.area.base * 100)}% (área segura estimada). Regenere o criativo para subir o rodapé.`]);
  }
  // Aviso de texto longo: título do pin acima do limite estimado.
  let tituloPin = '';
  let descricaoPin = '';
  if (config.legenda === 'pin' && texto) {
    [tituloPin, descricaoPin = ''] = texto.split(' · ');
    if (tituloPin.length > config.limiteTitulo) avisos.push(['texto', `Título com ${tituloPin.length} caracteres; o limite estimado é ${config.limiteTitulo}. O excedente é cortado no pin. Regenere o texto do Pinterest para encurtar.`]);
  }

  const cabecalho = el('header', { class: 'cabecalho-canal' },
    el('span', { class: 'avatar avatar-32', 'aria-hidden': 'true' }, el('span', { class: 'avatar-iniciais' }, site.curto.slice(0, 2).toUpperCase())),
    el('div', {}, el('strong', {}, config.grupo ? `Grupo · Comunidade ${site.curto}` : site.curto),
      el('p', { class: 'metadados' }, `${nome} · simulação Apollo`)));

  let corpo;
  if (config.legenda === 'mensagem') {
    const mensagem = textoCanal('whatsapp', pauta, pecaDoPacote(pacote, 'whatsapp')?.versao ?? 1);
    const previaLink = el('div', { class: 'previa-link' },
      el('div', { class: 'previa-link-imagem', 'aria-hidden': 'true' }, el('span', {}, pauta.titulo)),
      el('div', { class: 'previa-link-texto' }, el('strong', {}, pauta.titulo), el('span', { class: 'metadados' }, site.host)));
    corpo = el('div', { class: 'conversa-canal' },
      el('div', { class: 'balao-canal' },
        config.grupo && el('p', { class: 'remetente-canal' }, `${site.curto} · editor`),
        peca?.tipo === 'texto' ? previaLink : midia,
        el('p', {}, mensagem, ' ', el('span', { class: 'link-canal' }, urlArtigo(pauta))),
        el('p', { class: 'metadados hora-canal' }, '09:41')));
  } else if (config.legenda === 'titulo') {
    corpo = el('div', { class: 'publicacao-canal' }, el('div', { class: 'palco-canal-midia' }, midia),
      el('p', { class: 'titulo-video-canal' }, texto.split(' · ')[0]),
      el('p', { class: 'metadados' }, `${site.curto} · 0:16 · miniatura: cartaz 16:9`),
      montarLegenda(texto.split(' · ').slice(1).join(' · '), config.corte, ''));
  } else if (config.legenda === 'pin') {
    corpo = el('div', { class: 'publicacao-canal' }, el('div', { class: 'palco-canal-midia' }, midia),
      el('p', { class: `titulo-pin${tituloPin.length > config.limiteTitulo ? ' excedido' : ''}` }, tituloPin.slice(0, config.limiteTitulo), tituloPin.length > config.limiteTitulo ? el('mark', { class: 'texto-excedido' }, tituloPin.slice(config.limiteTitulo)) : null),
      el('p', { class: 'nota' }, descricaoPin));
  } else {
    const sobreposta = config.legenda === 'sobreposta';
    const camadas = comArea ? el('div', { class: 'camadas-plataforma', 'aria-hidden': 'true', style: `--area-base: ${config.area.base * 100}%; --area-topo: ${config.area.topo * 100}%; --area-lateral: ${config.area.lateral * 100}%` },
      el('span', { class: 'faixa-topo-plataforma' }, `${plataforma} · elementos da plataforma`),
      sobreposta && el('span', { class: 'coluna-acoes-plataforma' }, el('span'), el('span'), el('span')),
      el('span', { class: 'faixa-base-plataforma' }, sobreposta ? '' : 'Responder')) : null;
    const palco = el('div', { class: `palco-canal-midia${config.proporcao === '9 / 16' ? ' vertical' : ''}` }, midia, camadas,
      sobreposta && texto && peca?.tipo !== 'video' ? el('div', { class: 'legenda-sobreposta' }, montarLegenda(texto, config.corte, site.curto)) : null);
    corpo = el('div', { class: 'publicacao-canal' },
      config.legenda === 'acima' && texto ? montarLegenda(texto, config.corte, '') : null,
      peca?.tipo === 'texto' ? el('div', { class: 'previa-link' }, el('div', { class: 'previa-link-imagem', 'aria-hidden': 'true' }, el('span', {}, pauta.titulo)), el('div', { class: 'previa-link-texto' }, el('strong', {}, pauta.titulo), el('span', { class: 'metadados' }, site.host))) : palco,
      config.legenda === 'abaixo' && texto ? montarLegenda(texto, config.corte, site.curto) : null,
      sobreposta && texto && peca?.tipo === 'video' ? el('div', { class: 'legenda-abaixo-video' }, el('p', { class: 'metadados' }, 'Legenda sobre o vídeo, na base da tela (aqui abaixo, para não cobrir os controles do reprodutor):'), montarLegenda(texto, config.corte, site.curto)) : null);
  }

  palcoCanal.classList.toggle('mostrar-area-segura', comArea && mostrarAreaSegura.checked);
  palcoCanal.replaceChildren(
    el('article', { class: `moldura-canal moldura-${config.legenda}`, 'aria-label': `Simulação de ${nome} com ${peca ? rotuloPecaPrevia(peca) : 'nenhuma peça'}` }, cabecalho, corpo),
    ...avisos.map(([tipo, textoAviso]) => el('div', { class: 'faixa faixa-compacta faixa-atencao', 'data-aviso-canal': tipo, role: 'status' }, criarIcone('i-atencao'),
      el('p', {}, el('strong', {}, tipo === 'area' ? 'Fora da área segura (estimada):' : 'Texto acima do limite (estimado):'), ` ${textoAviso}`))));

  const linhas = [
    ['Peça exibida', peca ? `${peca.nome}, v${peca.versao} (${ESTADOS_PECA[peca.estado].rotulo.toLowerCase()})` : '—'],
    ['Texto', pecaTexto ? `${pecaTexto.nome}, v${pecaTexto.versao} · ${texto.length} caracteres` : 'Sem texto; o que importa vai na arte'],
    ['Enquadramento', config.legenda === 'mensagem' ? 'Balão de conversa; imagem do link em 1,91:1' : `${config.proporcao.replace(' / ', ':')}${config.area ? `; área segura estimada: ${Math.round(config.area.topo * 100)}% no topo, ${Math.round(config.area.base * 100)}% na base${config.area.lateral ? ` e ${Math.round(config.area.lateral * 100)}% à direita` : ''}` : ''}`],
    ['Legenda', { sobreposta: 'Sobre a imagem, na base, ao lado da coluna de ações', abaixo: 'Abaixo da imagem, com o nome do perfil', acima: 'Acima da imagem', titulo: 'Título abaixo da miniatura; descrição recolhida', pin: 'Título e descrição abaixo do pin', 'na-arte': 'Não há legenda: o texto vai na arte', mensagem: 'Texto da mensagem com o link e a prévia do link' }[config.legenda]],
    ['Corte do texto', config.corte ? `“ver mais” depois de ${config.corte} caracteres${texto.length > config.corte ? ' (este texto é cortado)' : ' (este texto cabe)'}` : config.limiteTitulo ? `Título até ${config.limiteTitulo} caracteres` : 'Sem corte'],
    ['Capa ou miniatura', config.capa],
    ['Hashtags', config.hashtags],
  ];
  fichaCanal.replaceChildren(el('dl', { class: 'ficha-simulacao' }, linhas.map(([termo, valor]) => el('div', {}, el('dt', {}, termo), el('dd', {}, valor)))),
    el('p', { class: 'nota' }, 'Referência visual estimada: medidas, áreas seguras e limites são exemplos desta simulação e podem mudar no aplicativo. Não substituem a conferência na plataforma.'));
}

// Trocar de destino começa pela primeira peça compatível (no Instagram Feed, o carrossel).
seletorCanal.addEventListener('change', () => {
  quadroCanal = 0;
  legendaAberta = false;
  seletorPeca.replaceChildren();
  renderizarPreviaCanal(pautaPorId(midiaAtual), pacotes[midiaAtual]);
});
seletorPeca.addEventListener('change', () => {
  quadroCanal = 0;
  renderizarPreviaCanal(pautaPorId(midiaAtual), pacotes[midiaAtual]);
});
mostrarAreaSegura.addEventListener('change', () => palcoCanal.classList.toggle('mostrar-area-segura', mostrarAreaSegura.checked));

function passarQuadro(passo) {
  const peca = pecaDoPacote(pacotes[midiaAtual], seletorPeca.value);
  const total = obterQuadrosCanal(pautaPorId(midiaAtual), peca?.versao).length;
  const proximo = Math.max(0, Math.min(total - 1, quadroCanal + passo));
  if (proximo === quadroCanal) return false;
  quadroCanal = proximo;
  renderizarPreviaCanal(pautaPorId(midiaAtual), pacotes[midiaAtual]);
  return true;
}
palcoCanal.addEventListener('click', (evento) => {
  if (evento.target.closest('[data-ver-mais]')) {
    legendaAberta = !legendaAberta;
    renderizarPreviaCanal(pautaPorId(midiaAtual), pacotes[midiaAtual]);
    palcoCanal.querySelector('[data-ver-mais]')?.focus({ preventScroll: true });
    return;
  }
  const botao = evento.target.closest('[data-passo-carrossel]');
  if (!botao || botao.getAttribute('aria-disabled') === 'true') return;
  const passo = botao.dataset.passoCarrossel;
  passarQuadro(Number(passo));
  const mesmo = palcoCanal.querySelector(`[data-passo-carrossel="${passo}"]`);
  (mesmo?.getAttribute('aria-disabled') === 'true' ? palcoCanal.querySelector('[data-carrossel]') : mesmo)?.focus({ preventScroll: true });
});
palcoCanal.addEventListener('keydown', (evento) => {
  const carrossel = evento.target.closest('[data-carrossel]');
  if (!carrossel || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(evento.key)) return;
  evento.preventDefault();
  const passo = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[evento.key];
  if (passarQuadro(passo)) palcoCanal.querySelector('[data-carrossel]').focus({ preventScroll: true });
});
// Toque: deslizar 40 px ou mais para os lados troca o quadro.
let inicioToque = null;
palcoCanal.addEventListener('pointerdown', (evento) => {
  if (evento.target.closest('[data-carrossel] .arte-canal')) inicioToque = { x: evento.clientX, y: evento.clientY };
});
palcoCanal.addEventListener('pointerup', (evento) => {
  if (!inicioToque) return;
  const dx = evento.clientX - inicioToque.x;
  const dy = evento.clientY - inicioToque.y;
  inicioToque = null;
  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) passarQuadro(dx < 0 ? 1 : -1);
});
palcoCanal.addEventListener('pointercancel', () => { inicioToque = null; });

function renderizarMidiaArtigo() {
  const pauta = pautaPorId(midiaAtual);
  if (!pauta) return;
  const vista = document.querySelector('#vista-midia-artigo');
  vista.querySelector('[data-midia-titulo]').textContent = `Peças de “${pauta.titulo}”`;
  const pacote = pacotes[pauta.id];
  const site = siteDe(pauta.site);
  vista.querySelector('[data-midia-ficha]').replaceChildren(
    el('div', {}, el('dt', {}, 'Origem'), el('dd', {}, `Artigo v${pacote?.versaoArtigo ?? dadosAprovados(pauta)?.numero ?? 1} aprovado`)),
    el('div', {}, el('dt', {}, 'Site'), el('dd', { title: pauta.site }, el('span', { class: 'nome-site' }, site.curto), el('span', { class: 'host-site' }, ` · ${site.host}`))),
    el('div', {}, el('dt', {}, 'Publicação nas redes'), el('dd', {}, 'v2, fora desta entrega')));
  const lista = vista.querySelector('[data-lista-pecas]');
  renderizarPreviaCanal(pauta, pacote);
  if (!pacote) {
    vista.querySelector('[data-midia-resumo]').textContent = '';
    lista.replaceChildren(el('li', { class: 'estado-vazio' }, criarIcone('i-vazio'), el('div', { class: 'estado-vazio-texto' },
      el('p', {}, el('strong', {}, 'Nenhuma peça para este artigo.')),
      el('p', { class: 'nota' }, 'O pacote nasce da versão aprovada: textos por canal, criativo, carrossel e vídeos 9:16 e 16:9.'),
      pode('criar') ? el('button', { type: 'button', class: 'botao primario', 'data-gerar-pacote': '' }, 'Criar mídia') : el('p', { class: 'nota' }, 'Peça a um editor para criar a mídia.'))));
    return;
  }
  vista.querySelector('[data-midia-resumo]').textContent = textoResumoPacote(pacote);
  lista.replaceChildren(...pacote.pecas.map((peca) => itemPeca(pauta, peca)));
}

document.querySelector('#vista-midia-artigo').addEventListener('click', async (evento) => {
  if (evento.target.closest('[data-gerar-pacote]')) {
    gerarPacote(pautaPorId(midiaAtual));
    renderizarMidiaArtigo();
    document.querySelector('#titulo-midia-artigo').focus();
    return;
  }
  const botao = evento.target.closest('[data-peca-acao]');
  if (!botao || estaOcupado(botao)) return;
  const pautaId = midiaAtual;
  const peca = pacotes[pautaId].pecas.find((item) => item.id === botao.closest('[data-peca]').dataset.peca);
  if (botao.dataset.pecaAcao === 'aprovar') {
    marcarOcupado(botao);
    await espera(500);
    peca.estado = 'aprovada';
    atualizarPeca(pautaId, peca.id);
    mostrarToast({ tipo: 'sucesso', titulo: 'Peça aprovada', texto: `${peca.nome} v${peca.versao}. As outras peças continuam como estavam.`, grupo: 'peca' });
  } else {
    peca.estado = 'gerando';
    if (botao.dataset.pecaAcao === 'regenerar') peca.versao += 1;
    atualizarPeca(pautaId, peca.id);
    document.querySelector(`[data-peca="${peca.id}"] h4`).setAttribute('tabindex', '-1');
    document.querySelector(`[data-peca="${peca.id}"] h4`).focus();
    await espera(peca.tipo === 'video' ? 1800 : 1000);
    peca.estado = 'pronta';
    if (vistaAtual === 'midia-artigo' && midiaAtual === pautaId) atualizarPeca(pautaId, peca.id);
  }
});

/* ===== Início: dashboard por papel, com dados de demonstração coerentes com a fila ===== */
// Histórico diário gerado de forma determinística (180 dias por site), para o período e o período anterior.
function aleatorioDe(semente) {
  let estado = [...semente].reduce((soma, letra) => Math.imul(soma ^ letra.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => {
    estado = (estado + 0x6D2B79F5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DIAS_HISTORICO = 180;
const HISTORICO = Object.fromEntries(SITES.map((site) => {
  const sorteio = aleatorioDe(site.host);
  const dias = Array.from({ length: DIAS_HISTORICO }, () => {
    const publicadas = (sorteio() < site.ritmo ? 1 : 0) + (sorteio() < site.ritmo * 0.12 ? 1 : 0);
    const aprovadas = publicadas + (sorteio() < 0.08 ? 1 : 0);
    const rejeitadas = sorteio() < 0.07 ? 1 : 0;
    const geradas = aprovadas + rejeitadas + (sorteio() < 0.15 ? 1 : 0);
    const criadas = geradas + (sorteio() < 0.05 ? 1 : 0);
    const custo = geradas * (0.03 + sorteio() * 0.012) + (sorteio() < 0.2 ? 0.004 : 0);
    return { publicadas, aprovadas, rejeitadas, geradas, criadas, custo, horas: 6 + sorteio() * 30 };
  });
  return [site.nome, dias];
}));

const parametrosInicio = { periodo: '30', de: '', ate: '', site: '', comparar: true };
let estadoInicio = 'dados';
const blocosComErro = new Set();
const formularioInicio = document.querySelector('[data-parametros-inicio]');
const filtroSiteInicio = document.querySelector('#filtro-site-inicio');
const dataIso = (data) => data.toISOString().slice(0, 10);
const diaCurto = (data) => data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const porcentagem = (valor) => `${Math.round(valor * 100)}%`;
const numeroBr = (valor, casas = 0) => valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

// Janela do período em dias atrás (0 = hoje). Personalizado: até 180 dias, sem datas futuras.
function janelaInicio() {
  if (parametrosInicio.periodo !== 'personalizado') {
    const dias = Number(parametrosInicio.periodo);
    return { inicio: dias - 1, fim: 0, dias };
  }
  const hoje = new Date(AGORA);
  const paraDiasAtras = (iso) => Math.round((Date.parse(dataIso(hoje)) - Date.parse(iso)) / 86400000);
  const inicio = paraDiasAtras(parametrosInicio.de);
  const fim = paraDiasAtras(parametrosInicio.ate);
  return { inicio, fim, dias: inicio - fim + 1 };
}

function validarPeriodo() {
  const erro = document.querySelector('#erro-periodo');
  const campos = [document.querySelector('#periodo-inicio'), document.querySelector('#periodo-fim')];
  for (const campo of campos) campo.removeAttribute('aria-invalid');
  erro.hidden = true;
  if (parametrosInicio.periodo !== 'personalizado') return true;
  const { inicio, fim, dias } = janelaInicio();
  const mensagem = !parametrosInicio.de || !parametrosInicio.ate ? 'Erro: informe as duas datas.'
    : fim < 0 ? 'Erro: a data final não pode estar no futuro.'
      : dias < 1 ? 'Erro: a data inicial precisa vir antes da final.'
        : inicio >= DIAS_HISTORICO / 2 ? 'Erro: nesta prévia, o período personalizado vai até 90 dias atrás.' : '';
  if (!mensagem) return true;
  erro.querySelector('span').textContent = mensagem;
  erro.hidden = false;
  for (const campo of campos) campo.setAttribute('aria-invalid', 'true');
  return false;
}

// Recorte por papel e site: o administrador vê todos ou o site filtrado; editor e revisor, só os sites vinculados
// (os dois primeiros, como no perfil de demonstração).
function sitesDoRecorte() {
  if (papel !== 'admin') return SITES.slice(0, 2);
  return parametrosInicio.site ? SITES.filter((site) => site.nome === parametrosInicio.site) : SITES;
}

function somaPeriodo(inicio, fim, sites = sitesDoRecorte()) {
  const total = { publicadas: 0, aprovadas: 0, rejeitadas: 0, geradas: 0, criadas: 0, custo: 0, horas: 0, diasComPublicacao: 0 };
  for (const site of sites) {
    for (let dia = fim; dia <= inicio; dia++) {
      const registro = HISTORICO[site.nome][dia];
      for (const chave of ['publicadas', 'aprovadas', 'rejeitadas', 'geradas', 'criadas', 'custo']) total[chave] += registro[chave];
      if (registro.publicadas) { total.horas += registro.horas * registro.publicadas; total.diasComPublicacao += registro.publicadas; }
    }
  }
  return total;
}

function serieDiaria(inicio, fim, chave) {
  const serie = [];
  for (let dia = inicio; dia >= fim; dia--) {
    const data = new Date(AGORA - dia * 86400000);
    serie.push({ data, valor: sitesDoRecorte().reduce((soma, site) => soma + HISTORICO[site.nome][dia][chave], 0) });
  }
  return serie;
}

function variacao(atual, anterior) {
  if (!parametrosInicio.comparar || !anterior) return '';
  const delta = (atual - anterior) / anterior;
  if (Math.abs(delta) < 0.01) return ' · igual ao período anterior';
  return ` · ${delta > 0 ? 'mais' : 'menos'} ${porcentagem(Math.abs(delta))} que o período anterior`;
}

function lerParametrosInicio() {
  const parametros = new URLSearchParams(window.location.search);
  const periodo = parametros.get('periodo');
  if (['7', '30', '90', 'personalizado'].includes(periodo)) parametrosInicio.periodo = periodo;
  parametrosInicio.de = parametros.get('de') ?? '';
  parametrosInicio.ate = parametros.get('ate') ?? '';
  const site = parametros.get('site-inicio');
  if (site && siteDe(site)) parametrosInicio.site = site;
  parametrosInicio.comparar = parametros.get('comparar') !== '0';
  for (const opcao of formularioInicio.querySelectorAll('input[name="periodo"]')) opcao.checked = opcao.value === parametrosInicio.periodo;
  document.querySelector('#periodo-inicio').value = parametrosInicio.de;
  document.querySelector('#periodo-fim').value = parametrosInicio.ate;
  formularioInicio.querySelector('[data-comparar]').checked = parametrosInicio.comparar;
  filtroSiteInicio.selecao.definir(parametrosInicio.site);
}

function gravarParametrosInicio() {
  try {
    const url = new URL(window.location.href);
    const valores = { periodo: parametrosInicio.periodo === '30' ? '' : parametrosInicio.periodo, de: parametrosInicio.periodo === 'personalizado' ? parametrosInicio.de : '', ate: parametrosInicio.periodo === 'personalizado' ? parametrosInicio.ate : '', 'site-inicio': parametrosInicio.site, comparar: parametrosInicio.comparar ? '' : '0' };
    for (const [chave, valor] of Object.entries(valores)) {
      if (valor) url.searchParams.set(chave, valor);
      else url.searchParams.delete(chave);
    }
    window.history.replaceState(window.history.state, '', url);
  } catch { /* sem sincronização neste contexto */ }
}

formularioInicio.addEventListener('submit', (evento) => evento.preventDefault());
formularioInicio.addEventListener('change', (evento) => {
  if (evento.target.name === 'periodo') {
    parametrosInicio.periodo = evento.target.value;
    if (parametrosInicio.periodo === 'personalizado' && !parametrosInicio.de) {
      parametrosInicio.de = dataIso(new Date(AGORA - 13 * 86400000));
      parametrosInicio.ate = dataIso(new Date(AGORA));
      document.querySelector('#periodo-inicio').value = parametrosInicio.de;
      document.querySelector('#periodo-fim').value = parametrosInicio.ate;
    }
  } else if (evento.target.id === 'periodo-inicio') parametrosInicio.de = evento.target.value;
  else if (evento.target.id === 'periodo-fim') parametrosInicio.ate = evento.target.value;
  else if (evento.target.matches('[data-comparar]')) parametrosInicio.comparar = evento.target.checked;
  gravarParametrosInicio();
  renderizarInicio();
});
filtroSiteInicio.addEventListener('selecao', (evento) => {
  parametrosInicio.site = evento.detail.valor;
  gravarParametrosInicio();
  renderizarInicio();
});

for (const opcao of document.querySelectorAll('input[name="estado-inicio"]')) {
  opcao.addEventListener('change', () => {
    estadoInicio = opcao.value;
    blocosComErro.clear();
    if (estadoInicio === 'erro-bloco') blocosComErro.add('custo');
    renderizarInicio();
  });
}

// Gráfico de barras em SVG (na aplicação, ECharts): título, período, unidade, resumo, linha de meta e tabela alternativa.
function graficoBarras({ id, titulo, unidade, serie, meta, formatar = (valor) => String(valor), resumo }) {
  const largura = 600;
  const altura = 170;
  const esquerda = 34;
  const base = 146;
  const maximo = Math.max(1, meta ?? 0, ...serie.map((ponto) => ponto.valor));
  const escala = (valor) => base - (valor / maximo) * (base - 12);
  const passo = (largura - esquerda) / serie.length;
  const barra = Math.max(1, passo - (serie.length > 45 ? 1 : 2));
  const svg = [`<svg viewBox="0 0 ${largura} ${altura}" role="img" aria-labelledby="${id}-titulo ${id}-resumo" focusable="false">`,
    `<line class="eixo" x1="${esquerda}" x2="${largura}" y1="${base}" y2="${base}"/>`,
    `<text class="rotulo-eixo" x="${esquerda - 6}" y="${base + 4}" text-anchor="end">0</text>`,
    `<text class="rotulo-eixo" x="${esquerda - 6}" y="${escala(maximo) + 4}" text-anchor="end">${formatar(maximo)}</text>`,
    `<line class="grade-grafico" x1="${esquerda}" x2="${largura}" y1="${escala(maximo)}" y2="${escala(maximo)}"/>`];
  serie.forEach((ponto, indice) => {
    const y = escala(ponto.valor);
    svg.push(`<rect class="barra-dado" x="${(esquerda + indice * passo).toFixed(1)}" y="${y.toFixed(1)}" width="${barra.toFixed(1)}" height="${(base - y).toFixed(1)}"><title>${diaCurto(ponto.data)}: ${formatar(ponto.valor)} ${unidade}</title></rect>`);
  });
  // A meta é uma linha tracejada; o rótulo fica na legenda, fora da área das barras, para não colidir com elas.
  if (meta) svg.push(`<line class="linha-meta" x1="${esquerda}" x2="${largura}" y1="${escala(meta)}" y2="${escala(meta)}"/>`);
  for (const indice of [0, Math.floor(serie.length / 2), serie.length - 1]) {
    svg.push(`<text class="rotulo-eixo" x="${(esquerda + indice * passo + barra / 2).toFixed(1)}" y="${altura - 4}" text-anchor="middle">${diaCurto(serie[indice].data)}</text>`);
  }
  svg.push('</svg>');
  const legenda = meta ? el('ul', { class: 'legenda-grafico', role: 'list' },
    el('li', {}, el('span', { class: 'amostra-barra', 'aria-hidden': 'true' }), `${unidade} no dia`),
    el('li', {}, el('span', { class: 'amostra-meta', 'aria-hidden': 'true' }), `meta: ${formatar(meta)} por dia`)) : null;
  return figuraGrafico({ id, titulo, unidade, svg: svg.join(''), resumo, legenda, linhas: serie.map((ponto) => [diaCurto(ponto.data), formatar(ponto.valor)]), cabecalho: ['Dia', unidade] });
}

function graficoLinha({ id, titulo, unidade, serie, formatar, resumo }) {
  const largura = 600;
  const altura = 170;
  const esquerda = 58;
  const base = 146;
  const maximo = Math.max(0.001, ...serie.map((ponto) => ponto.valor));
  const escala = (valor) => base - (valor / maximo) * (base - 12);
  const passo = (largura - esquerda - 4) / Math.max(1, serie.length - 1);
  const pontos = serie.map((ponto, indice) => `${(esquerda + indice * passo).toFixed(1)},${escala(ponto.valor).toFixed(1)}`).join(' ');
  const ultimo = serie.at(-1);
  const svg = `<svg viewBox="0 0 ${largura} ${altura}" role="img" aria-labelledby="${id}-titulo ${id}-resumo" focusable="false">
    <line class="eixo" x1="${esquerda}" x2="${largura}" y1="${base}" y2="${base}"/>
    <line class="grade-grafico" x1="${esquerda}" x2="${largura}" y1="${escala(maximo)}" y2="${escala(maximo)}"/>
    <text class="rotulo-eixo" x="${esquerda - 6}" y="${base + 4}" text-anchor="end">${formatar(0)}</text>
    <text class="rotulo-eixo" x="${esquerda - 6}" y="${escala(maximo) + 4}" text-anchor="end">${formatar(maximo)}</text>
    <polyline class="linha-dado" points="${pontos}"/>
    <circle class="ponto-dado" cx="${(esquerda + (serie.length - 1) * passo).toFixed(1)}" cy="${escala(ultimo.valor).toFixed(1)}" r="4"><title>${diaCurto(ultimo.data)}: ${formatar(ultimo.valor)}</title></circle>
    <text class="rotulo-eixo" x="${esquerda}" y="${altura - 4}">${diaCurto(serie[0].data)}</text>
    <text class="rotulo-eixo" x="${largura}" y="${altura - 4}" text-anchor="end">${diaCurto(ultimo.data)}</text>
  </svg>`;
  return figuraGrafico({ id, titulo, unidade, svg, resumo, linhas: serie.map((ponto) => [diaCurto(ponto.data), formatar(ponto.valor)]), cabecalho: ['Dia', unidade] });
}

function figuraGrafico({ id, titulo, unidade, svg, resumo, legenda, linhas, cabecalho }) {
  const periodo = textoPeriodo();
  const area = el('div', { class: 'grafico-area' });
  area.append(document.createRange().createContextualFragment(svg));
  return el('figure', { class: 'grafico' },
    el('figcaption', {}, el('span', { class: 'grafico-titulo', id: `${id}-titulo` }, titulo), el('span', { class: 'metadados' }, `${periodo} · ${unidade} · dados de demonstração`)),
    legenda,
    area,
    el('p', { class: 'grafico-resumo', id: `${id}-resumo` }, resumo),
    el('details', { class: 'tabela-alternativa' },
      el('summary', {}, criarIcone('i-baixo', 'icone-expandir'), 'Ver os valores em tabela'),
      observarRolagemTabela(el('div', { class: 'rolagem-tabela' }, el('table', { class: 'tabela-dados' },
        el('caption', { class: 'visualmente-oculto' }, `${titulo}, ${periodo}`),
        el('thead', {}, el('tr', {}, ...cabecalho.map((texto) => el('th', { scope: 'col' }, texto)))),
        el('tbody', {}, ...linhas.map(([rotulo, valor]) => el('tr', {}, el('th', { scope: 'row' }, rotulo), el('td', { class: 'numero' }, valor)))))))));
}

// Barras horizontais como tabela: o valor está no texto, e a barra só reforça a comparação.
function tabelaBarras({ titulo, linhas, cabecalho }) {
  const maximo = Math.max(1, ...linhas.map((linha) => linha.valor));
  return el('table', { class: 'tabela-dados tabela-barras' },
    el('caption', { class: 'visualmente-oculto' }, titulo),
    el('thead', {}, el('tr', {}, ...cabecalho.map((texto) => el('th', { scope: 'col' }, texto)))),
    el('tbody', {}, ...linhas.map((linha) => el('tr', {},
      el('th', { scope: 'row' }, linha.rotulo),
      el('td', { class: 'numero' }, linha.texto ?? String(linha.valor)),
      el('td', { 'aria-hidden': 'true', class: 'celula-barra' }, el('span', { class: 'barra-horizontal', style: `--valor: ${(linha.valor / maximo) * 100}%` }))))));
}

function textoPeriodo() {
  if (parametrosInicio.periodo !== 'personalizado') return `últimos ${parametrosInicio.periodo} dias`;
  const formatarData = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR');
  return `${formatarData(parametrosInicio.de)} a ${formatarData(parametrosInicio.ate)}`;
}

function estadoBloco(nome, conteudo) {
  if (estadoInicio === 'carregando') return el('div', { role: 'status' }, el('span', { class: 'visualmente-oculto' }, 'Carregando…'), el('div', { class: 'esqueleto esqueleto-lista', 'aria-hidden': 'true' }, el('span'), el('span'), el('span')));
  if (blocosComErro.has(nome)) {
    return el('div', { class: 'faixa faixa-erro', role: 'alert' }, criarIcone('i-erro'), el('div', { class: 'faixa-texto' },
      el('p', { class: 'faixa-titulo' }, 'Erro: este bloco não carregou'),
      el('p', {}, 'Os outros blocos continuam valendo. Tente de novo; nada foi alterado.'),
      el('button', { type: 'button', class: 'botao secundario compacto', 'data-recarregar-bloco': nome }, 'Tentar de novo')));
  }
  return conteudo();
}

function semDados(texto) {
  return el('div', { class: 'estado-vazio' }, criarIcone('i-vazio'), el('div', { class: 'estado-vazio-texto' }, el('p', {}, el('strong', {}, 'Sem dados no período.')), el('p', { class: 'nota' }, texto)));
}

function pendenciasAgora() {
  const itens = [];
  for (const pauta of pautas) {
    const proxima = proximaAcao(pauta);
    const espera = Date.now() - pauta.atualizadaEm.getTime();
    if (proxima.tipo === 'acao-humana' && pode('editar')) itens.push({ pauta, proxima, ordem: 0, espera });
    else if (proxima.tipo === 'falha' && proxima.acao) itens.push({ pauta, proxima, ordem: 1, espera });
    else if (revisavel(pauta) && pode('aprovar')) itens.push({ pauta, proxima, ordem: 2, espera });
    else if (pauta.estado === 'aprovada' && proxima.acao && pode('publicar')) itens.push({ pauta, proxima, ordem: 3, espera });
  }
  return itens.sort((a, b) => a.ordem - b.ordem || b.espera - a.espera);
}

function linkPauta(pauta) {
  return revisavel(pauta)
    ? el('a', { class: 'link-pauta', href: '#vista-revisao', 'data-abrir-revisao': pauta.id }, pauta.titulo)
    : el('a', { class: 'link-pauta', href: `#pauta-${pauta.id}`, 'data-abrir-detalhe': pauta.id }, pauta.titulo);
}

// Gráficos circulares (na aplicação, ECharts). Anel: uma razão com base explícita. Rosca: composição de um retrato
// atual, no máximo 5 fatias. Sem pizza para valores próximos nem para séries no tempo (essas usam barras ou linha).
function desenharProporcoes(raio, larguraTraco, fatias) {
  const figura = document.createElementNS(SVG, 'svg');
  figura.setAttribute('viewBox', '0 0 104 104');
  figura.setAttribute('aria-hidden', 'true');
  figura.classList.add('grafico-circular');
  let acumulado = 0;
  for (const [classe, proporcao] of fatias) {
    const fatia = document.createElementNS(SVG, 'circle');
    for (const [nome, valor] of [['cx', '52'], ['cy', '52'], ['r', String(raio)], ['fill', 'none'], ['stroke-width', String(larguraTraco)], ['pathLength', '100'],
      ['stroke-dasharray', `${proporcao} ${100 - proporcao}`], ['stroke-dashoffset', String(-acumulado)], ['transform', 'rotate(-90 52 52)']]) fatia.setAttribute(nome, valor);
    fatia.classList.add(classe);
    figura.append(fatia);
    acumulado += proporcao;
  }
  return figura;
}

// Anel: valor ÷ base. Acima de 100%, o anel fica completo e o rótulo mostra o percentual real (ex.: 120%).
function anelIndicador({ id, rotulo, valor, base, textoValor, textoBase, legendaObtido, legendaFalta, semDadosTexto }) {
  if (!base) return el('div', { class: 'anel-indicador anel-vazio' }, el('p', {}, el('strong', {}, rotulo)), semDados(semDadosTexto));
  const razao = valor / base;
  const obtido = Math.min(100, 100 * razao);
  const superou = razao > 1;
  return el('figure', { class: 'anel-indicador', 'aria-labelledby': `${id}-rotulo`, 'aria-describedby': `${id}-resumo` },
    el('div', { class: 'anel-grafico', 'aria-hidden': 'true' },
      desenharProporcoes(43, 10, [['fatia-obtido', obtido], ['fatia-trilho', 100 - obtido]]),
      el('span', { class: 'anel-valor' }, porcentagem(razao))),
    el('figcaption', {},
      el('strong', { id: `${id}-rotulo` }, rotulo),
      el('p', { class: 'anel-absoluto' }, textoValor),
      el('p', { class: 'metadados', id: `${id}-resumo` }, `${porcentagem(razao)} · base: ${textoBase}${superou ? ` · meta superada em ${valor - base}` : ''}.`),
      el('ul', { class: 'legenda-grafico', role: 'list' },
        el('li', {}, el('span', { class: 'amostra-fatia fatia-obtido', 'aria-hidden': 'true' }), legendaObtido),
        el('li', {}, el('span', { class: 'amostra-fatia fatia-trilho', 'aria-hidden': 'true' }), superou ? 'nada falta: anel completo' : legendaFalta)),
      el('details', { class: 'tabela-alternativa' },
        el('summary', {}, criarIcone('i-baixo', 'icone-expandir'), 'Ver em tabela'),
        el('table', { class: 'tabela-dados' }, el('caption', { class: 'visualmente-oculto' }, rotulo),
          el('tbody', {},
            el('tr', {}, el('th', { scope: 'row' }, 'Valor'), el('td', { class: 'numero' }, String(valor))),
            el('tr', {}, el('th', { scope: 'row' }, 'Base'), el('td', { class: 'numero' }, String(base))),
            el('tr', {}, el('th', { scope: 'row' }, 'Percentual'), el('td', { class: 'numero' }, porcentagem(razao))))))));
}

// Rosca "Agora": situação atual das pautas do recorte (site e papel), sem depender do período. Os estados são
// ordenados pela quantidade; com mais de 5, os menores se juntam em "Outros".
function roscaAgora(pautasDoRecorte) {
  if (!pautasDoRecorte.length) return semDados('Nenhuma pauta no site selecionado agora.');
  const total = pautasDoRecorte.length;
  const contagem = Object.keys(ESTADOS).map((chave) => ({ chave, rotulo: ESTADOS[chave].rotulo, quantidade: pautasDoRecorte.filter((pauta) => pauta.estado === chave).length }))
    .filter((linha) => linha.quantidade).sort((a, b) => b.quantidade - a.quantidade);
  const linhas = contagem.length > 5
    ? [...contagem.slice(0, 4), { chave: 'outros', rotulo: `Outros (${contagem.slice(4).map((linha) => linha.rotulo.toLowerCase()).join(', ')})`, quantidade: contagem.slice(4).reduce((soma, linha) => soma + linha.quantidade, 0) }]
    : contagem;
  linhas.forEach((linha, indice) => { linha.classe = `fatia-${indice + 1}`; });
  return el('figure', { class: 'rosca-agora', 'aria-labelledby': 'rosca-agora-titulo' },
    el('figcaption', { id: 'rosca-agora-titulo' }, el('strong', {}, `Situação das pautas agora`), el('span', { class: 'metadados' }, ` · ${total} ${total === 1 ? 'pauta' : 'pautas'} · ${linhas.length} ${linhas.length === 1 ? 'fatia' : 'fatias'}`)),
    el('div', { class: 'rosca-corpo' },
      el('div', { class: 'anel-grafico rosca-grafico', 'aria-hidden': 'true' }, desenharProporcoes(38, 20, linhas.map(({ classe, quantidade }) => [classe, 100 * quantidade / total])), el('span', { class: 'anel-valor' }, String(total))),
      tabelaSimples(['Estado', 'Pautas', 'Parcela'], linhas.map(({ rotulo, classe, quantidade }) => [
        el('span', { class: 'rotulo-fatia' }, el('span', { class: `amostra-fatia ${classe}`, 'aria-hidden': 'true' }), rotulo),
        String(quantidade), porcentagem(quantidade / total),
      ]), 'Situação das pautas agora, legenda e valores')));
}

const CONTEUDO_BLOCOS = {
  agora() {
    const itens = estadoInicio === 'sem-pendencias' ? [] : pendenciasAgora();
    if (!itens.length) {
      return el('div', { class: 'estado-vazio estado-positivo' }, criarIcone('i-sucesso'), el('div', { class: 'estado-vazio-texto' },
        el('p', {}, el('strong', {}, 'Nada esperando por você.')),
        el('p', { class: 'nota' }, 'As pautas em andamento seguem sozinhas. Quando algo precisar de você, aparece aqui primeiro.')));
    }
    const visiveis = itens.slice(0, 5);
    const lista = el('ul', { class: 'lista-agora', role: 'list' }, ...visiveis.map(({ pauta, proxima, ordem }) => {
      const texto = ordem === 2 && proxima.tipo !== 'acao-humana'
        ? el('span', { class: 'proxima-acao' }, criarIcone('i-relogio'), el('b', {}, 'Revisão pendente'), ` há ${relativo(pauta.atualizadaEm).replace(/^há /, '')}.`)
        : linhaProxima(pauta, { comAcao: false });
      const rotuloAcao = proxima.acao?.rotulo ?? (ordem === 2 ? 'Abrir revisão' : 'Ver etapas');
      const acao = el('button', { type: 'button', class: 'botao secundario compacto', 'data-acao-agora': pauta.id, 'aria-label': `${rotuloAcao}: ${pauta.titulo}` }, rotuloAcao);
      return el('li', { class: `item-agora agora-${['acao-humana', 'falha', 'revisao', 'publicar'][ordem]}` },
        el('div', { class: 'item-agora-texto' }, linkPauta(pauta), texto, el('span', { class: 'metadados' }, siteDe(pauta.site).curto)),
        acao);
    }));
    const resto = itens.length - visiveis.length;
    return el('div', {}, lista, resto > 0 ? el('p', { class: 'nota' }, `Mais ${resto} na fila. `, el('a', { href: '#vista-fila', 'data-ir-vista': 'fila' }, 'Ver na fila, por prioridade')) : null);
  },
  'revisao-fila'() {
    const lista = pautas.filter(revisavel).sort((a, b) => prioridadeDe(a) - prioridadeDe(b) || a.atualizadaEm - b.atualizadaEm);
    if (!lista.length) return el('p', { class: 'nota' }, 'Nenhuma pauta aguarda revisão.');
    return tabelaSimples(['Pauta', 'Prioridade', 'Esperando'], lista.slice(0, 8).map((pauta) => {
      const proxima = proximaAcao(pauta);
      return [linkPauta(pauta), proxima.tipo === 'acao-humana' ? el('span', { class: 'proxima-acao acao-humana' }, criarIcone('i-atencao'), 'Pendência a resolver') : 'Pronta para ler', relativo(pauta.atualizadaEm).replace(/^há /, '')];
    }), 'Fila de revisão por prioridade');
  },
  producao() {
    const { inicio, fim, dias } = janelaInicio();
    const serie = serieDiaria(inicio, fim, 'publicadas');
    const atual = somaPeriodo(inicio, fim);
    if (estadoInicio === 'vazio' || !atual.publicadas) return semDados('Nenhuma publicação no período. Quando houver, as barras mostram cada dia contra a meta.');
    const anterior = somaPeriodo(inicio + dias, fim + dias);
    const sites = sitesDoRecorte().length;
    const meta = sites * dias;
    const diasNaMeta = serie.filter((ponto) => ponto.valor >= sites).length;
    return el('div', { class: 'producao-com-indicador' },
      anelIndicador({ id: 'anel-meta', rotulo: 'Meta de publicações no período', valor: atual.publicadas, base: meta,
        textoValor: `${atual.publicadas} de ${meta} publicações`, textoBase: `meta de ${meta} (${sites} ${sites === 1 ? 'site' : 'sites'} × ${dias} dias × 1 por dia)`,
        legendaObtido: 'publicadas no período', legendaFalta: `faltam ${Math.max(0, meta - atual.publicadas)} para a meta`, semDadosTexto: 'Sem meta no período.' }),
      graficoBarras({ id: 'grafico-producao', titulo: 'Publicações por dia', unidade: 'publicações', serie, meta: sites,
      resumo: `${atual.publicadas} publicações de ${meta} da meta (${porcentagem(atual.publicadas / meta)}); ${diasNaMeta} de ${dias} dias bateram a meta${variacao(atual.publicadas, anterior.publicadas)}.` }));
  },
  minhas() {
    const minhas = pautas.filter((pauta) => pauta.autor === 'Alex Moura');
    if (estadoInicio === 'vazio' || !minhas.length) return semDados('Você ainda não criou pautas.');
    const contagem = Object.keys(ESTADOS).map((chave) => ({ rotulo: etiquetaEstado(chave), valor: minhas.filter((pauta) => pauta.estado === chave).length })).filter((linha) => linha.valor);
    const proximas = minhas.filter((pauta) => proximaAcao(pauta).acao).sort((a, b) => prioridadeDe(a) - prioridadeDe(b)).slice(0, 3);
    return el('div', { class: 'conteudo-minhas' },
      tabelaBarras({ titulo: 'Minhas pautas por estado', cabecalho: ['Estado', 'Pautas', 'Comparação'], linhas: contagem }),
      el('h5', {}, 'Próximas ações'),
      el('ul', { class: 'lista-simples', role: 'list' }, ...proximas.map((pauta) => el('li', {}, linkPauta(pauta), linhaProxima(pauta)))),
      el('button', { type: 'button', class: 'botao secundario', 'data-abrir-nova-pauta': '' }, criarIcone('i-mais'), 'Nova pauta'));
  },
  'por-site'() {
    const { inicio, fim } = janelaInicio();
    return tabelaSimples(['Site', 'Publicados no período', 'Em revisão', 'Bloqueados', 'Falhas', 'Última publicação'], sitesDoRecorte().map((site) => {
      const doSite = pautas.filter((pauta) => pauta.site === site.nome);
      const soma = estadoInicio === 'vazio' ? { publicadas: 0 } : somaPeriodo(inicio, fim, [site]);
      const publicadas = doSite.filter((pauta) => pauta.estado === 'publicada').sort((a, b) => b.atualizadaEm - a.atualizadaEm);
      const ultimoDia = HISTORICO[site.nome].findIndex((registro) => registro.publicadas);
      const ultima = publicadas[0] ? relativo(publicadas[0].atualizadaEm) : ultimoDia >= 0 ? (ultimoDia <= 1 ? 'ontem' : `há ${ultimoDia} dias`) : 'nenhuma';
      const tipos = doSite.map((pauta) => proximaAcao(pauta).tipo);
      return [el('span', { class: 'nome-site-tabela', title: site.nome }, site.curto, site.conectado ? null : el('span', { class: 'metadados' }, ' · exporta, sem WordPress pareado')),
        String(soma.publicadas), String(doSite.filter(revisavel).length), String(tipos.filter((tipo) => tipo === 'acao-humana').length), String(tipos.filter((tipo) => tipo === 'falha').length), ultima];
    }), 'Visão por site no período', true);
  },
  custo() {
    const { inicio, fim, dias } = janelaInicio();
    const atual = somaPeriodo(inicio, fim);
    if (estadoInicio === 'vazio' || !atual.geradas) return semDados('Nenhuma geração no período.');
    const anterior = somaPeriodo(inicio + dias, fim + dias);
    let acumulado = 0;
    const serie = serieDiaria(inicio, fim, 'custo').map((ponto) => ({ data: ponto.data, valor: (acumulado += ponto.valor) }));
    const porSite = sitesDoRecorte().map((site) => ({ rotulo: site.curto, valor: somaPeriodo(inicio, fim, [site]).custo }));
    return el('div', { class: 'conteudo-custo' },
      el('dl', { class: 'indicadores' },
        el('div', {}, el('dt', {}, 'Total no período'), el('dd', {}, dolar(atual.custo)), el('dd', { class: 'metadados' }, variacao(atual.custo, anterior.custo).replace(/^ · /, '') || ' ')),
        el('div', {}, el('dt', {}, 'Médio por artigo publicado'), el('dd', {}, atual.publicadas ? dolar(atual.custo / atual.publicadas) : '—'), el('dd', { class: 'metadados' }, 'inclui gerações rejeitadas e regeradas'))),
      graficoLinha({ id: 'grafico-custo', titulo: 'Custo acumulado', unidade: 'US$', serie, formatar: (valor) => dolar(valor).replace('US$ ', 'US$ '),
        resumo: `Chega a ${dolar(atual.custo)} no fim do período, em ${atual.geradas} gerações.` }),
      tabelaBarras({ titulo: 'Custo por site', cabecalho: ['Site', 'Custo', 'Comparação'], linhas: porSite.map((linha) => ({ ...linha, texto: dolar(linha.valor) })) }),
      el('p', { class: 'nota' }, 'Valores de demonstração. Na aplicação, vêm das gerações registradas em cada pauta.'));
  },
  saude() {
    const integracoes = [
      ...SITES.map((site) => site.conectado
        ? { nome: `WordPress · ${site.curto}`, estado: 'sucesso', rotulo: 'Conectado', detalhe: 'Última resposta há 4 min.' }
        : { nome: `WordPress · ${site.curto}`, estado: 'atencao', rotulo: 'Sem pareamento', detalhe: 'O plugin ainda não foi pareado; a publicação vira exportação.', acao: el('button', { type: 'button', class: 'botao secundario compacto', 'data-ir-vista': 'sites' }, 'Parear o site') }),
      { nome: 'Provider de texto', estado: 'sucesso', rotulo: 'Operando', detalhe: 'Tempo médio de geração: 38 s.' },
      { nome: 'Provider de imagem', estado: 'erro', rotulo: 'Com falhas', detalhe: '1 falha nas últimas 24 h: o serviço não respondeu.', acao: el('button', { type: 'button', class: 'botao secundario compacto', 'data-abrir-detalhe': 'cambio-automatico', 'aria-label': 'Ver erro: falha do provider de imagem' }, 'Ver erro') },
      { nome: 'Fila de processamento', estado: 'sucesso', rotulo: 'Normal', detalhe: `${pautas.filter((pauta) => ['geracao', 'validacao'].includes(pauta.estado)).length} trabalhos em andamento; nenhum parado.` },
    ];
    const icones = { sucesso: 'i-check', atencao: 'i-atencao', erro: 'i-x-circulo' };
    return el('ul', { class: 'lista-saude', role: 'list' }, ...integracoes.map((item) => el('li', {},
      el('div', {}, el('strong', {}, item.nome), el('p', { class: 'metadados' }, item.detalhe)),
      el('span', { class: `estado ${item.estado}` }, criarIcone(icones[item.estado]), item.rotulo),
      item.acao ?? null)));
  },
  funil() {
    const { inicio, fim, dias } = janelaInicio();
    const atual = somaPeriodo(inicio, fim);
    if (estadoInicio === 'vazio' || !atual.criadas) return semDados('Nenhuma pauta criada no período.');
    const anterior = somaPeriodo(inicio + dias, fim + dias);
    const linhas = [['Pautas criadas', atual.criadas], ['Geradas', atual.geradas], ['Aprovadas', atual.aprovadas], ['Publicadas', atual.publicadas]]
      .map(([rotulo, valor]) => ({ rotulo, valor, texto: `${valor} · ${porcentagem(valor / atual.criadas)}` }));
    const revisadas = atual.aprovadas + atual.rejeitadas;
    return el('div', { class: 'conteudo-funil' },
      anelIndicador({ id: 'anel-aprovacao', rotulo: 'Taxa de aprovação no período', valor: atual.aprovadas, base: revisadas,
        textoValor: `${atual.aprovadas} aprovadas de ${revisadas} decisões`, textoBase: `${revisadas} pautas com decisão final (${atual.aprovadas} ${atual.aprovadas === 1 ? 'aprovada' : 'aprovadas'} + ${atual.rejeitadas} ${atual.rejeitadas === 1 ? 'rejeitada' : 'rejeitadas'})`,
        legendaObtido: 'aprovadas', legendaFalta: 'rejeitadas', semDadosTexto: 'Nenhuma pauta teve decisão final (aprovada ou rejeitada) no período.' }),
      tabelaBarras({ titulo: 'Da pauta à publicação no período', cabecalho: ['Etapa', 'Pautas e % das criadas', 'Comparação'], linhas }),
      el('dl', { class: 'indicadores' },
        el('div', {}, el('dt', {}, 'Tempo médio até publicar'), el('dd', {}, `${numeroBr(atual.horas / Math.max(1, atual.diasComPublicacao), 1)} h`), el('dd', { class: 'metadados' }, variacao(atual.horas / Math.max(1, atual.diasComPublicacao), anterior.horas / Math.max(1, anterior.diasComPublicacao)).replace(/^ · /, '') || ' ')),
        el('div', {}, el('dt', {}, 'Rejeição na revisão'), el('dd', {}, porcentagem(atual.rejeitadas / Math.max(1, revisadas))))));
  },
  estados() {
    if (estadoInicio === 'vazio') return semDados('Nenhuma pauta no recorte.');
    const doRecorte = pautas.filter((pauta) => sitesDoRecorte().some((site) => site.nome === pauta.site));
    const sites = sitesDoRecorte();
    return el('div', {}, el('p', { class: 'metadados' }, `${sites.length === SITES.length ? 'Todos os sites' : sites.map((site) => site.curto).join(', ')} · dados de demonstração`), roscaAgora(doRecorte));
  },
  atividade() {
    const eventos = Object.values(revisoes).flatMap((rv) => rv.historico.map((item) => ({ ...item, pauta: pautaPorId(rv.pautaId) })))
      .sort((a, b) => b.em - a.em).slice(0, 6);
    if (!eventos.length) return el('p', { class: 'nota' }, 'Nenhuma atividade recente.');
    return el('ol', { class: 'lista-atividade', role: 'list' }, ...eventos.map((evento) => el('li', {},
      el('span', { class: 'avatar avatar-24', 'aria-hidden': 'true' }, el('span', { class: 'avatar-iniciais' }, evento.quem === 'Apollo' ? 'Ap' : evento.quem.split(' ').map((parte) => parte[0]).filter((_, indice, partes) => indice === 0 || indice === partes.length - 1).join(''))),
      el('div', {}, el('p', {}, el('strong', {}, evento.quem), ` · ${evento.texto} · `, linkPauta(evento.pauta)), el('p', { class: 'metadados' }, relativo(evento.em))))));
  },
  midia() {
    const lista = Object.values(pacotes);
    const aguardando = lista.reduce((soma, pacote) => soma + resumoPacote(pacote).pronta, 0);
    const falhas = lista.reduce((soma, pacote) => soma + resumoPacote(pacote).falhou, 0);
    return el('div', {},
      el('p', {}, `${lista.length} ${lista.length === 1 ? 'pacote' : 'pacotes'} · ${aguardando} ${aguardando === 1 ? 'peça aguarda' : 'peças aguardam'} aprovação${falhas ? ` · ${falhas} ${falhas === 1 ? 'falhou' : 'falharam'}` : ''}.`),
      el('p', { class: 'nota' }, 'Sem métricas de redes: publicação automática e métricas são da v2.'),
      el('a', { href: '#vista-midia-pecas', 'data-ir-vista': 'midia-pecas' }, 'Ver as peças'));
  },
};

function tabelaSimples(cabecalho, linhas, titulo, empilhavel = false) {
  return observarRolagemTabela(el('div', { class: 'rolagem-tabela' }, el('table', { class: `tabela-dados tabela-inicio${empilhavel ? ' tabela-empilhavel' : ''}` },
    el('caption', { class: 'visualmente-oculto' }, `${titulo}, dados de demonstração`),
    el('thead', {}, el('tr', {}, ...cabecalho.map((texto) => el('th', { scope: 'col' }, texto)))),
    el('tbody', {}, ...linhas.map((linha) => el('tr', {}, ...linha.map((valor, indice) => (indice === 0
      ? el('th', { scope: 'row' }, valor)
      : el('td', { 'data-rotulo': cabecalho[indice], class: /^\d+$/.test(String(valor)) ? 'numero' : '' }, valor)))))))));
}

const ESCOPO_BLOCOS = { agora: 'agora', 'revisao-fila': 'agora', producao: 'periodo', minhas: 'agora', 'por-site': 'periodo',
  custo: 'periodo', saude: 'agora', funil: 'periodo', estados: 'agora', atividade: 'agora', midia: 'agora' };

function renderizarInicio() {
  const vista = document.querySelector('#vista-inicio');
  const sites = sitesDoRecorte();
  vista.querySelector('[data-inicio-saudacao]').textContent = `${ROTULOS_PAPEL[papel]} · ${papel === 'admin' ? `${SITES.length} sites` : 'sites vinculados'}`;
  vista.querySelector('[data-inicio-orientacao]').textContent = {
    admin: 'O que precisa de você primeiro; depois, produção, custo e saúde dos sites no período.',
    editor: 'O que precisa de você primeiro; depois, a produção contra a meta e as suas pautas.',
    revisor: 'O que precisa de você primeiro; depois, a fila de revisão por prioridade.',
  }[papel];
  const periodoValido = validarPeriodo();
  vista.querySelector('[data-periodo-personalizado]').hidden = parametrosInicio.periodo !== 'personalizado';
  vista.querySelector('[data-periodo]').hidden = false;
  vista.querySelector('[data-inicio-periodo]').textContent = periodoValido
    ? `Período: ${textoPeriodo()} · ${sites.length === SITES.length ? 'todos os sites' : sites[0].curto}${parametrosInicio.comparar ? ' · comparando com o período anterior' : ''}`
    : 'Corrija o período para atualizar os blocos; os valores anteriores continuam na tela.';
  for (const bloco of vista.querySelectorAll('[data-bloco]')) {
    const papeis = bloco.dataset.papelBloco?.split(' ');
    bloco.hidden = Boolean(papeis) && !papeis.includes(papel);
    // Escopo visível: o que é do período (muda com 7, 30, 90 dias ou personalizado) e o que é retrato atual.
    const escopo = ESCOPO_BLOCOS[bloco.dataset.bloco];
    let marcador = bloco.querySelector(':scope > .escopo-bloco');
    if (!marcador) {
      marcador = el('p', { class: 'escopo-bloco' });
      bloco.querySelector('h4').after(marcador);
    }
    marcador.className = `escopo-bloco escopo-${escopo}`;
    marcador.replaceChildren(criarIcone(escopo === 'periodo' ? 'i-relogio' : 'i-etapas'),
      escopo === 'periodo' ? `Período · ${textoPeriodo()}` : 'Agora · retrato atual, não depende do período');
    if (bloco.hidden || (!periodoValido && bloco.dataset.bloco !== 'agora')) continue;
    bloco.setAttribute('aria-busy', String(estadoInicio === 'carregando'));
    bloco.querySelector('[data-corpo-bloco]').replaceChildren(estadoBloco(bloco.dataset.bloco, CONTEUDO_BLOCOS[bloco.dataset.bloco]));
  }
}

document.querySelector('#vista-inicio').addEventListener('click', async (evento) => {
  const recarregar = evento.target.closest('[data-recarregar-bloco]');
  if (recarregar) {
    const nome = recarregar.dataset.recarregarBloco;
    const corpo = recarregar.closest('[data-corpo-bloco]');
    corpo.replaceChildren(el('div', { role: 'status' }, el('span', { class: 'visualmente-oculto' }, 'Carregando…'), el('div', { class: 'barra-carregamento', 'aria-hidden': 'true' }, el('span'))));
    await espera(800);
    blocosComErro.delete(nome);
    corpo.replaceChildren(estadoBloco(nome, CONTEUDO_BLOCOS[nome]));
    corpo.closest('[data-bloco]').querySelector('h4').setAttribute('tabindex', '-1');
    corpo.closest('[data-bloco]').querySelector('h4').focus();
    return;
  }
  const acao = evento.target.closest('[data-acao-agora]');
  if (!acao) return;
  const pauta = pautaPorId(acao.dataset.acaoAgora);
  if (proximaAcao(pauta).acao) executarAcaoPauta(pauta.id, acao);
  else if (revisavel(pauta)) abrirRevisao(pauta.id);
  else abrirDetalhe(pauta.id, acao);
});

/* ===== Início ===== */
lerFiltrosDaUrl();
lerParametrosInicio();
renderizarNovaPauta();
aplicarPapel();
renderizarRevisao();
irParaVista('inicio', { focar: false });
renderizarReferencia();
renderizarFamiliaAtencao();
medirTopo();

/* Ano do rodapé sempre atual. */
for (const elemento of document.querySelectorAll('[data-ano-atual]')) elemento.textContent = String(new Date().getFullYear());

/* ===== Resolver achados da validação (issue #58) e barra de ações com motivo (issue #60) ===== */
// Mesmos rótulos e descrições do painel (bibliotecas/contratos, resolucao.ts).
const ROTULOS_SOLUCAO = {
  INFORMAR_DADO: 'Informar o dado',
  TIRAR_DADO: 'Tirar o dado',
  REMOVER_FRASE: 'Remover a frase',
  INSERIR_PALAVRA_CHAVE: 'Inserir a palavra-chave',
  TROCAR_PALAVRA_CHAVE: 'Trocar a palavra-chave',
  ADICIONAR_FONTE: 'Adicionar fonte',
  AJUSTAR: 'Ajustar',
  GERAR_TEXTO_ALTERNATIVO: 'Gerar texto alternativo',
  USAR_SLUG_SUGERIDO: 'Usar o slug sugerido',
  AMPLIAR: 'Ampliar',
};
const DESCRICOES_SOLUCAO = {
  INFORMAR_DADO: 'Você digita o valor conferido. Ele entra no lugar do trecho e fica registrado quem conferiu.',
  TIRAR_DADO: 'A IA reescreve só esta frase sem o dado. O Apollo recusa número, preço, medida ou ano novos; confira o texto.',
  REMOVER_FRASE: 'A frase sai do texto. Nada é reescrito.',
  INSERIR_PALAVRA_CHAVE: 'A IA reescreve a abertura do artigo com a palavra-chave. O Apollo recusa número, preço, medida ou ano novos; confira o texto.',
  TROCAR_PALAVRA_CHAVE: 'Escolha outra palavra-chave entre as que já aparecem no texto.',
  ADICIONAR_FONTE: 'Informe a URL de uma página pública ou cole o texto da fonte. A validação roda de novo contra ela.',
  AJUSTAR: 'A IA ajusta o tamanho do campo com o que já está no artigo. O Apollo recusa número, preço, medida ou ano novos; confira o texto.',
  GERAR_TEXTO_ALTERNATIVO: 'A IA descreve a imagem a partir do título e do prompt visual.',
  USAR_SLUG_SUGERIDO: 'O Apollo monta o slug a partir do título, sem repetir os do site.',
  AMPLIAR: 'A IA desenvolve o que o artigo já diz. O Apollo recusa número, preço, medida ou ano novos; confira o texto.',
};
// Soluções em que a IA escreve: a prévia é montada na fila e a tela mostra o andamento.
const SOLUCOES_COM_IA = ['TIRAR_DADO', 'INSERIR_PALAVRA_CHAVE', 'AJUSTAR', 'GERAR_TEXTO_ALTERNATIVO', 'AMPLIAR'];
const MENSAGEM_FALHA_IA = 'A IA não respondeu. Nada foi alterado; tente de novo.';
// Nome curto de cada achado em "Resolve:" (bibliotecas/contratos, ROTULOS_ACHADO).
const ROTULOS_ACHADO_DEMO = {
  CONFERENCIA_PENDENTE: 'marcador de conferência pendente',
  DADO_SEM_FONTE: 'dado fora da fonte',
  SEO_CHAVE_AUSENTE: 'palavra-chave fora do texto',
  ARTIGO_SEM_FONTE: 'artigo sem fonte',
  SEO_META_TAMANHO: 'meta descrição fora do tamanho',
  IMAGEM_SEM_ALT: 'imagem sem texto alternativo',
  SLUG_DUPLICADO: 'slug repetido no site',
  ARTIGO_CURTO: 'artigo curto',
};
// "Resolve:" agrupa os rótulos iguais, na ordem em que aparecem, com a contagem: "dado fora da
// fonte (2 trechos)" no lugar de repetir o rótulo a cada achado (S6 da revisão 5). Cada achado
// repetido tem um trecho próprio. O número e "trechos" ficam juntos por espaço não separável.
// Mesma regra do painel (agruparRotulos, resolver-achado.ts).
function agruparRotulos(rotulos) {
  const contagem = new Map();
  for (const rotulo of rotulos) contagem.set(rotulo, (contagem.get(rotulo) ?? 0) + 1);
  return [...contagem].map(([rotulo, n]) => (n > 1 ? `${rotulo} (${n}\u00a0trechos)` : rotulo));
}
// "Ampliar": as frases que entram vêm inteiras na prévia, com rolagem (M1 da revisão 2).
// Frases do mesmo parágrafo juntas por espaço; parágrafos em linhas próprias (S2 da revisão 3, como o servidor monta a prévia).
const FRASES_AMPLIADAS = [
  [
    'O manual do proprietário traz o plano de revisões do modelo, com o que deve ser conferido em cada etapa.',
    'Vale levar o manual à oficina e pedir que o orçamento siga a mesma lista, item por item.',
    'Quando a oficina sugerir um serviço fora do plano, pergunte o motivo e peça para ver a peça desgastada.',
    'Guardar as notas de cada revisão ajuda na hora de vender o carro e comprova que a manutenção foi feita em dia.',
  ],
  [
    'Antes de deixar o carro, anote o que você percebeu no uso: ruídos, vibrações, luzes no painel ou mudanças na direção.',
    'Esses detalhes orientam o mecânico e evitam que um problema pequeno fique sem atenção até a próxima visita.',
  ],
  [
    'Ao retirar o carro, confira se os itens do orçamento foram feitos e se as peças trocadas foram devolvidas.',
    'Uma conversa curta com o responsável pela revisão costuma esclarecer o que precisa de atenção nos próximos meses.',
    'Se algo não ficou claro, peça a explicação por escrito, junto com a nota do serviço.',
    'Com o tempo, esse histórico mostra quais itens se desgastam mais no seu uso e ajuda a planejar os gastos.',
  ],
].map((paragrafo) => paragrafo.join(' ')).join('\n');
const FRASE_MARCADOR = 'A revisão de 20 mil km costuma sair por [CONFERIR: preço médio da revisão] nas concessionárias.';
// Dois dados fora da fonte na mesma frase: "Remover a frase" resolve os dois (S6 da revisão 5).
const FRASE_FLUIDO = 'Muitos fabricantes recomendam trocar o fluido de freio a cada 2 anos ou 40 mil km, o que vier primeiro.';
const ABERTURA = 'Quem compra o primeiro carro costuma ouvir que “a revisão é a cada 10 mil quilômetros”.';

function achadosResolverIniciais() {
  return [
    { id: 'marcador', codigo: 'CONFERENCIA_PENDENTE', nivel: 'BLOQUEIO', texto: 'Resolva o marcador antes de aprovar.', frase: FRASE_MARCADOR, trecho: '[CONFERIR: preço médio da revisão]', solucoes: ['INFORMAR_DADO', 'TIRAR_DADO', 'REMOVER_FRASE'] },
    { id: 'slug', codigo: 'SLUG_DUPLICADO', nivel: 'BLOQUEIO', texto: 'Já existe conteúdo com este slug no site.', solucoes: ['USAR_SLUG_SUGERIDO'], automatico: true },
    { id: 'curto', codigo: 'ARTIGO_CURTO', nivel: 'BLOQUEIO', texto: 'Artigo com 180 palavras (mínimo 300).', solucoes: ['AMPLIAR'], automatico: true },
    { id: 'dado', codigo: 'DADO_SEM_FONTE', nivel: 'AVISO', texto: '“2 anos” não está na fonte.', frase: FRASE_FLUIDO, trecho: '2 anos', solucoes: ['INFORMAR_DADO', 'TIRAR_DADO', 'REMOVER_FRASE'] },
    { id: 'dado-km', codigo: 'DADO_SEM_FONTE', nivel: 'AVISO', texto: '“40 mil km” não está na fonte.', frase: FRASE_FLUIDO, trecho: '40 mil km', solucoes: ['INFORMAR_DADO', 'TIRAR_DADO', 'REMOVER_FRASE'] },
    { id: 'chave', codigo: 'SEO_CHAVE_AUSENTE', nivel: 'AVISO', texto: 'A palavra-chave “manutenção preventiva” não aparece no artigo.', solucoes: ['INSERIR_PALAVRA_CHAVE', 'TROCAR_PALAVRA_CHAVE'] },
    { id: 'fonte', codigo: 'ARTIGO_SEM_FONTE', nivel: 'AVISO', texto: 'Artigo escrito sem fonte. Confira cada afirmação.', solucoes: ['ADICIONAR_FONTE'] },
    { id: 'meta', codigo: 'SEO_META_TAMANHO', nivel: 'AVISO', texto: 'Meta descrição com 38 caracteres (ideal entre 70 e 160).', solucoes: ['AJUSTAR'], automatico: true },
    { id: 'alt', codigo: 'IMAGEM_SEM_ALT', nivel: 'AVISO', texto: 'Imagem sem texto alternativo.', solucoes: ['GERAR_TEXTO_ALTERNATIVO'], automatico: true },
  ];
}

let achadosResolver = achadosResolverIniciais();
let versaoResolver = 2;
let resolucao = null;
const blocoResolver = document.querySelector('[data-resolver-demo]');
const dialogoResolver = document.querySelector('#dialogo-resolver');
const corpoResolver = dialogoResolver.querySelector('[data-resolver-corpo]');
const acoesResolver = dialogoResolver.querySelector('[data-resolver-acoes]');
// O que pede confirmação ao fechar (Cancelar, Esc, X ou fundo): o valor, a URL ou o texto da fonte digitados na
// escolha, como o painel (alterado, em resolver-achado.ts). Trocar a solução ou a sugestão não conta.
Object.defineProperty(dialogoResolver, 'alterado', {
  get: () => resolucao?.etapa === 'escolha' && [resolucao.valor, resolucao.url, resolucao.texto].some((v) => v?.trim()),
  set: () => {},
});
// O que se digita fica guardado ao trocar de solução, como no painel.
dialogoResolver.addEventListener('input', (evento) => {
  if (!resolucao) return;
  if (evento.target.id === 'resolver-valor') resolucao.valor = evento.target.value;
  else if (evento.target.id === 'resolver-fonte') resolucao[resolucao.tipoFonte === 'texto' ? 'texto' : 'url'] = evento.target.value;
});

function prefixoAchado(achado) {
  return achado.nivel === 'BLOQUEIO' ? 'Bloqueado:' : 'Atenção:';
}

function renderizarResolverDemo() {
  const lista = blocoResolver.querySelector('[data-resolver-lista]');
  const ordenados = [...achadosResolver].sort((a, b) => (a.nivel === 'BLOQUEIO' ? 0 : 1) - (b.nivel === 'BLOQUEIO' ? 0 : 1));
  lista.replaceChildren(...ordenados.map((achado) => el('li', { 'data-nivel': achado.nivel },
    criarIcone(achado.nivel === 'BLOQUEIO' ? 'i-proibido' : 'i-atencao'),
    el('div', { class: 'resolver-item' },
      el('span', { id: `achado-resolver-${achado.id}` }, el('b', {}, prefixoAchado(achado)), ` ${achado.texto}`),
      el('button', { type: 'button', class: 'botao secundario compacto', 'data-resolver-achado': achado.id, 'aria-describedby': `achado-resolver-${achado.id}` }, 'Resolver')))));
  if (!achadosResolver.length) lista.append(el('li', { 'data-nivel': 'OK' }, criarIcone('i-sucesso'), el('span', {}, 'Nenhuma pendência nesta versão.')));
  const bloqueia = achadosResolver.some((a) => a.nivel === 'BLOQUEIO');
  const estado = bloqueia ? ['Bloqueia a aprovação', 'acao-humana', 'i-proibido']
    : achadosResolver.length ? ['Com avisos', 'atencao', 'i-atencao'] : ['Concluída sem pendências', 'sucesso', 'i-check'];
  blocoResolver.querySelector('[data-resolver-resultado]').replaceChildren(el('span', { class: `estado ${estado[1]}` }, criarIcone(estado[2]), estado[0]));
  blocoResolver.querySelector('#titulo-resolver-demo').firstChild.textContent = `Validação da v${versaoResolver} `;
  // "Resolver todos" só aparece quando há achado que não depende de dado humano.
  const automaticos = achadosResolver.filter((a) => a.automatico).length;
  const todos = blocoResolver.querySelector('[data-resolver-todos]');
  todos.hidden = !automaticos;
  todos.textContent = `Resolver todos (${automaticos})`;
}

/** Prévia simulada de cada solução: antes e depois, o que resolve, custo e aviso. */
function previaResolver(achado, tipo, dados) {
  const ia = (custo, alteracoes) => ({ alteracoes, custo, aviso: null });
  switch (tipo) {
    case 'INFORMAR_DADO':
      return { alteracoes: [{ rotulo: 'Artigo', antes: achado.frase, depois: achado.frase.replace(achado.trecho, dados.valor) }], custo: 0, aviso: null, nota: 'O valor fica registrado como conferido por você.' };
    case 'TIRAR_DADO':
      if (achado.id === 'dado') return { alteracoes: [], custo: 0.0009, aviso: 'A proposta acrescentaria “24 meses”, que não está no texto nem na fonte. Nenhum dado novo entra sem vir do editor ou da fonte. Use “Informar o dado” ou “Remover a frase”.' };
      if (achado.id === 'dado-km') return ia(0.0009, [{ rotulo: 'Artigo', antes: achado.frase, depois: 'Muitos fabricantes recomendam trocar o fluido de freio a cada 2 anos.' }]);
      return ia(0.0009, [{ rotulo: 'Artigo', antes: achado.frase, depois: 'O valor da revisão de 20 mil km varia entre as concessionárias.' }]);
    case 'REMOVER_FRASE':
      // Como no servidor, que valida de novo: sem a frase, somem todos os achados dela.
      return { alteracoes: [{ rotulo: 'Artigo', antes: achado.frase, depois: '' }], custo: 0, aviso: null, resolve: achadosResolver.filter((a) => a.frase === achado.frase) };
    case 'INSERIR_PALAVRA_CHAVE':
      return ia(0.0011, [{ rotulo: 'Artigo', antes: ABERTURA, depois: 'Na manutenção preventiva, quem compra o primeiro carro costuma ouvir que “a revisão é a cada 10 mil quilômetros”.' }]);
    case 'TROCAR_PALAVRA_CHAVE':
      return { alteracoes: [{ rotulo: 'Palavra-chave', antes: 'manutenção preventiva', depois: dados.palavra }], custo: 0, aviso: null };
    case 'ADICIONAR_FONTE':
      return { alteracoes: [{ rotulo: 'Fonte para conferência', antes: 'Nenhuma', depois: dados.url ? hostDe(dados.url) : `Texto colado com ${dados.texto.length} caracteres` }], custo: 0, aviso: null, nota: 'A conferência das afirmações continua pedida no painel Checagem.' };
    case 'AJUSTAR':
      return ia(0.0008, [{ rotulo: 'Meta descrição', antes: 'Cada revisão confere itens diferentes.', depois: 'Cada revisão programada confere itens diferentes. Veja o que entra aos 10 mil, 20 mil e 40 mil km e converse com a oficina sem surpresa.' }]);
    case 'GERAR_TEXTO_ALTERNATIVO':
      return ia(0.0006, [{ rotulo: 'Texto alternativo da imagem', antes: '', depois: 'Painel de carro com o hodômetro marcando 20 mil quilômetros' }]);
    case 'USAR_SLUG_SUGERIDO':
      return { alteracoes: [{ rotulo: 'Slug', antes: 'revisao-preventiva', depois: 'revisao-preventiva-o-que-muda-aos-10-mil-20-mil-e-40-mil-km' }], custo: 0, aviso: null };
    case 'AMPLIAR':
      return ia(0.0021, [
        { rotulo: 'Artigo', antes: '', depois: FRASES_AMPLIADAS },
        { rotulo: 'Tamanho do artigo', antes: '180 palavras', depois: '386 palavras' },
      ]);
    default:
      return { alteracoes: [], custo: 0, aviso: null };
  }
}

function previaTodos() {
  const automaticos = achadosResolver.filter((a) => a.automatico);
  const partes = automaticos.map((a) => previaResolver(a, a.solucoes[0], {}));
  const ficam = achadosResolver.filter((a) => !a.automatico).length;
  return {
    alteracoes: partes.flatMap((p) => p.alteracoes),
    custo: partes.some((p) => p.custo) ? 0.0014 : 0,
    aviso: null,
    nota: ficam ? `Ficam com você ${ficam === 1 ? 'um achado que depende' : `${ficam} achados que dependem`} de dado, escolha ou fonte.` : '',
    resolve: automaticos,
  };
}

// A caixa que rola de fato (o texto passa da altura dela) vira região com nome e recebe foco
// pelo Tab, para rolar pelo teclado; a que não rola fica fora do Tab. A medida vem da rolagem
// real, não do tamanho do texto, e refaz a cada mudança de tamanho (mesma regra do painel,
// RolagemFocavel em previa-alteracoes.ts). Além da caixa, acompanha o primeiro filho (del, ins
// ou o vazio, em bloco): com a caixa presa na altura máxima, trocar o texto muda só o filho (S2
// da revisão 4). Aqui o filho nunca é trocado: cada prévia monta caixas novas. Só uma prévia fica
// na tela, então cada montagem do diálogo e o fechamento dele param de observar as caixas
// anteriores (disconnect), como o painel faz ao destruir a caixa (S1 da revisão 5).
const nomesRolagem = new WeakMap();
const observadorRolagem = typeof ResizeObserver === 'function'
  ? new ResizeObserver((entradas) => { for (const { target } of entradas) marcarRolagem(target.closest('.resolver-texto')); })
  : null;

function marcarRolagem(caixa) {
  // Um pixel de folga: o arredondamento da altura não conta como rolagem.
  if (caixa.scrollHeight > caixa.clientHeight + 1) {
    caixa.tabIndex = 0;
    caixa.setAttribute('role', 'region');
    caixa.setAttribute('aria-label', nomesRolagem.get(caixa));
  } else {
    for (const nome of ['tabindex', 'role', 'aria-label']) caixa.removeAttribute(nome);
  }
}

// Mesma regra na horizontal para as tabelas (.rolagem-tabela, revisão 1 do PR #121): o bloco que
// rola de fato (a tabela passa da largura dele) vira região com o nome da legenda da tabela e
// recebe foco pelo Tab, para rolar pelo teclado; o que não rola (a matriz de botões empilhada no
// celular, por exemplo) fica fora do Tab e sem nome que prometa rolagem. Refaz a cada mudança de
// tamanho do bloco ou da tabela dentro dele. O bloco que sai da página deixa de ser observado.
function observadorTabelas() {
  if (typeof ResizeObserver !== 'function') return null;
  observadorTabelas.instancia ??= new ResizeObserver((entradas) => {
    for (const { target } of entradas) {
      const bloco = target.closest('.rolagem-tabela');
      if (!bloco) continue;
      if (bloco.isConnected) marcarRolagemTabela(bloco);
      else for (const alvo of [bloco, bloco.firstElementChild]) if (alvo) observadorTabelas.instancia.unobserve(alvo);
    }
  });
  return observadorTabelas.instancia;
}

// Rola de fato: a tabela passa da largura do bloco (um pixel de folga, o arredondamento da largura
// não conta) e o overflow-x do bloco é auto ou scroll.
function rolaNaHorizontal(bloco) {
  return bloco.scrollWidth > bloco.clientWidth + 1 && /^(auto|scroll)$/.test(getComputedStyle(bloco).overflowX);
}

const blocosAguardandoFoco = new WeakSet();

function marcarRolagemTabela(bloco, ignorarFoco = false) {
  if (rolaNaHorizontal(bloco)) {
    const legenda = bloco.querySelector('caption')?.textContent.trim();
    bloco.tabIndex = 0;
    bloco.setAttribute('role', 'region');
    bloco.setAttribute('aria-label', `${legenda || 'Tabela'}, com rolagem horizontal`);
  } else if (!ignorarFoco && document.activeElement === bloco) {
    // Tirar o tabindex do bloco focado faria o foco sumir: espera o foco sair, remarca uma vez e só
    // então tira, se continuar sem rolar.
    if (blocosAguardandoFoco.has(bloco)) return;
    blocosAguardandoFoco.add(bloco);
    bloco.addEventListener(
      'focusout',
      () => {
        blocosAguardandoFoco.delete(bloco);
        marcarRolagemTabela(bloco, true);
      },
      { once: true },
    );
  } else {
    for (const nome of ['tabindex', 'role', 'aria-label']) bloco.removeAttribute(nome);
  }
}

function observarRolagemTabela(bloco) {
  const observador = observadorTabelas();
  if (!observador) return bloco;
  observador.observe(bloco);
  if (bloco.firstElementChild) observador.observe(bloco.firstElementChild);
  return bloco;
}

document.querySelectorAll('.rolagem-tabela').forEach(observarRolagemTabela);

/**
 * Antes ou depois inteiro, sem corte: o texto longo rola dentro da caixa. Só o texto fica
 * dentro do del ou do ins; o "vazio" fica solto, sem riscado e sem ser lido como texto
 * excluído ou inserido (como no painel).
 */
function textoAlteracao(etiqueta, texto, vazio, nome) {
  const caixa = el('div', { class: 'resolver-texto' },
    texto ? el(etiqueta, {}, texto) : el('span', { class: 'resolver-vazio' }, vazio));
  nomesRolagem.set(caixa, nome);
  observadorRolagem?.observe(caixa);
  observadorRolagem?.observe(caixa.firstElementChild);
  return caixa;
}

function renderizarDialogoResolver() {
  // O corpo inteiro é montado de novo: as caixas da prévia anterior saem da tela.
  observadorRolagem?.disconnect();
  const { achado, etapa } = resolucao;
  dialogoResolver.querySelector('#titulo-resolver').textContent = achado ? 'Resolver o achado' : 'Resolver todos';
  dialogoResolver.querySelector('#descricao-resolver').textContent = etapa === 'escolha'
    ? 'Escolha a solução e veja a prévia. Nada muda até você confirmar.'
    : etapa === 'previa'
      ? 'Confira o antes e o depois. Confirmar cria uma versão nova e valida de novo.'
      : 'A prévia é montada no servidor. Nada muda até você confirmar.';
  const conteudo = [];
  if (achado) {
    conteudo.push(el('p', { class: 'resolver-achado' }, el('b', {}, prefixoAchado(achado)), ` ${achado.texto}`));
    if (achado.frase) conteudo.push(el('p', { class: 'resolver-trecho' }, el('span', { class: 'rotulo-campo' }, 'Trecho'), el('q', {}, achado.frase)));
  }
  const acoes = [];
  if (etapa === 'escolha') {
    const grupo = el('fieldset', { class: 'grupo-campos' }, el('legend', {}, 'Solução'));
    const opcoes = el('div', { class: 'resolver-opcoes' });
    for (const tipo of achado.solucoes) {
      opcoes.append(el('label', { class: 'opcao-logotipo resolver-opcao' },
        el('input', { type: 'radio', name: 'solucao-resolver', value: tipo, checked: resolucao.tipo === tipo }),
        el('span', { class: 'nome-logotipo' }, ROTULOS_SOLUCAO[tipo]),
        el('span', { class: 'ajuda' }, DESCRICOES_SOLUCAO[tipo])));
    }
    grupo.append(opcoes);
    conteudo.push(grupo);
    // Campo de quem depende do editor: o valor, a fonte ou a palavra-chave escolhida.
    if (resolucao.tipo === 'INFORMAR_DADO') {
      conteudo.push(el('div', { class: 'campo campo-largo' },
        el('label', { for: 'resolver-valor' }, 'Valor conferido'),
        el('input', { type: 'text', id: 'resolver-valor', maxlength: '500', value: resolucao.valor ?? '', 'aria-describedby': 'ajuda-resolver-valor erro-resolver' }),
        el('p', { class: 'ajuda', id: 'ajuda-resolver-valor' }, `Substitui “${achado.trecho}” na frase. Fica registrado que você conferiu.`)));
    } else if (resolucao.tipo === 'ADICIONAR_FONTE') {
      conteudo.push(el('fieldset', { class: 'segmentado segmentado-compacto' },
        el('legend', { class: 'visualmente-oculto' }, 'Tipo de fonte'),
        el('label', {}, el('input', { type: 'radio', name: 'resolver-tipo-fonte', value: 'url', checked: resolucao.tipoFonte !== 'texto' }), el('span', {}, 'URL')),
        el('label', {}, el('input', { type: 'radio', name: 'resolver-tipo-fonte', value: 'texto', checked: resolucao.tipoFonte === 'texto' }), el('span', {}, 'Texto colado'))));
      conteudo.push(resolucao.tipoFonte === 'texto'
        ? el('div', { class: 'campo campo-largo' },
            el('label', { for: 'resolver-fonte' }, 'Texto da fonte'),
            el('textarea', { id: 'resolver-fonte', rows: '4', 'aria-describedby': 'ajuda-resolver-fonte erro-resolver' }, resolucao.texto ?? ''),
            el('p', { class: 'ajuda', id: 'ajuda-resolver-fonte' }, 'Pelo menos 200 caracteres. O texto vale como fonte só deste conteúdo.'))
        : el('div', { class: 'campo campo-largo' },
            el('label', { for: 'resolver-fonte' }, 'URL da fonte'),
            el('input', { type: 'url', id: 'resolver-fonte', inputmode: 'url', maxlength: '2000', value: resolucao.url ?? '', 'aria-describedby': 'ajuda-resolver-fonte erro-resolver' }),
            el('p', { class: 'ajuda', id: 'ajuda-resolver-fonte' }, 'Página pública, com o endereço completo começando por http:// ou https://. O Apollo lê a página na prévia.')));
    } else if (resolucao.tipo === 'TROCAR_PALAVRA_CHAVE') {
      const sugestoes = el('fieldset', { class: 'grupo-campos' }, el('legend', {}, 'Sugestões tiradas do texto'));
      for (const palavra of ['revisão preventiva', 'plano de manutenção']) {
        sugestoes.append(el('label', { class: 'opcao' }, el('input', { type: 'radio', name: 'resolver-palavra', value: palavra, checked: resolucao.palavra === palavra }), palavra));
      }
      conteudo.push(sugestoes);
    }
    conteudo.push(el('p', { class: 'erro-campo', id: 'erro-resolver', hidden: !resolucao.erro }, criarIcone('i-erro'), el('span', {}, resolucao.erro ?? '')));
    acoes.push(el('button', { type: 'button', class: 'botao secundario', 'data-resolver-cancelar': '' }, 'Cancelar'),
      el('button', { type: 'submit', class: 'botao primario' }, 'Ver a prévia'));
  } else if (etapa === 'montando') {
    // A IA escreve no servidor (fila); a tela consulta o andamento. Fechar não perde a prévia.
    conteudo.push(el('div', { class: 'resolver-andamento', role: 'status' },
      criarIcone('i-carregando', 'giro'),
      el('p', {}, el('strong', {}, 'Montando a prévia.'), ' A IA está escrevendo a proposta; pode levar até um minuto e meio. Se fechar, a mesma prévia volta quando você pedir de novo.')));
    acoes.push(el('button', { type: 'button', class: 'botao terciario', 'data-resolver-voltar': '' }, achado ? 'Voltar' : 'Cancelar'));
  } else if (etapa === 'erro') {
    // Erro da prévia (02_DESIGN §9): o motivo e "Tentar de novo", sem o texto de carregando.
    conteudo.push(el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'), el('p', {}, el('strong', {}, 'Erro:'), ` ${resolucao.erroPrevia}`)));
    acoes.push(el('button', { type: 'button', class: 'botao terciario', 'data-resolver-voltar': '' }, achado ? 'Voltar' : 'Cancelar'),
      el('button', { type: 'submit', class: 'botao primario' }, 'Tentar de novo'));
  } else {
    const previa = resolucao.previa;
    if (previa.aviso) {
      conteudo.push(el('div', { class: 'faixa faixa-compacta faixa-atencao', role: 'status' }, criarIcone('i-atencao'), el('p', {}, el('strong', {}, 'Atenção:'), ` ${previa.aviso}`)));
    } else {
      conteudo.push(el('dl', { class: 'resolver-previa' }, ...previa.alteracoes.map((alteracao) => el('div', { class: 'resolver-alteracao' },
        el('dt', {}, alteracao.rotulo),
        el('dd', {}, el('span', { class: 'resolver-rotulo' }, 'Antes'), textoAlteracao('del', alteracao.antes, 'vazio', `${alteracao.rotulo}, antes`)),
        el('dd', {}, el('span', { class: 'resolver-rotulo' }, 'Depois'), textoAlteracao('ins', alteracao.depois, 'a frase sai do texto', `${alteracao.rotulo}, depois`))))));
      const resolve = previa.resolve ?? [achado];
      conteudo.push(el('p', { class: 'resolver-resolve' }, criarIcone('i-sucesso'), el('span', {}, el('strong', {}, 'Resolve:'), ` ${agruparRotulos(resolve.map((a) => ROTULOS_ACHADO_DEMO[a.codigo])).join(', ')}.`)));
    }
    if (previa.nota) conteudo.push(el('p', { class: 'nota' }, previa.nota));
    if (previa.custo) conteudo.push(el('p', { class: 'nota' }, `Prévia feita pela IA. Custo de ${dolar(previa.custo)} registrado no conteúdo.`));
    acoes.push(el('button', { type: 'button', class: 'botao terciario', 'data-resolver-voltar': '' }, achado ? 'Voltar' : 'Cancelar'));
    if (!previa.aviso) acoes.push(el('button', { type: 'submit', class: 'botao primario' }, 'Confirmar'));
  }
  corpoResolver.replaceChildren(...conteudo);
  acoesResolver.replaceChildren(...acoes);
}

function abrirResolver(achado, origem) {
  resolucao = achado
    ? { achado, etapa: 'escolha', tipo: achado.solucoes[0], palavra: 'revisão preventiva' }
    : { achado: null, etapa: 'montando' };
  renderizarDialogoResolver();
  abrirDialogo(dialogoResolver, origem);
  focaveisDe(corpoResolver)[0]?.focus();
  if (!achado) void montarPreviaResolver(previaTodos());
}

/** Prévia com IA: "Montando a prévia" até chegar; a falha mostra o erro e "Tentar de novo". */
async function montarPreviaResolver(previa) {
  const pedido = resolucao;
  pedido.etapa = 'montando';
  renderizarDialogoResolver();
  // O botão que pediu a prévia sai da tela: o foco fica no diálogo, em Voltar ou Cancelar.
  acoesResolver.querySelector('[data-resolver-voltar]')?.focus();
  await espera(900);
  if (resolucao !== pedido || !dialogoResolver.open) return;
  const falha = blocoResolver.querySelector('[name="resolver-ia"]:checked')?.value === 'falha';
  if (falha) {
    pedido.etapa = 'erro';
    pedido.erroPrevia = MENSAGEM_FALHA_IA;
  } else {
    pedido.etapa = 'previa';
    pedido.previa = previa;
  }
  renderizarDialogoResolver();
  // Erro: "Tentar de novo"; prévia: "Confirmar", ou Voltar quando não há o que confirmar.
  (acoesResolver.querySelector('[type="submit"]') ?? acoesResolver.querySelector('button'))?.focus();
}

function verPreviaResolver() {
  const { achado, tipo } = resolucao;
  const campo = corpoResolver.querySelector('#resolver-fonte, #resolver-valor');
  let erro = null;
  if (tipo === 'INFORMAR_DADO') {
    resolucao.valor = campo.value.trim();
    if (!resolucao.valor) erro = 'Informe o valor conferido.';
  } else if (tipo === 'ADICIONAR_FONTE' && resolucao.tipoFonte === 'texto') {
    resolucao.texto = campo.value.trim();
    if (resolucao.texto.length < 200) erro = 'O texto da fonte precisa ter pelo menos 200 caracteres.';
  } else if (tipo === 'ADICIONAR_FONTE') {
    resolucao.url = campo.value.trim();
    if (!urlValida(resolucao.url)) erro = 'Use o endereço completo de uma página pública, começando por http:// ou https://.';
  }
  resolucao.erro = erro;
  if (erro) {
    renderizarDialogoResolver();
    const comErro = corpoResolver.querySelector('#resolver-fonte, #resolver-valor');
    comErro.setAttribute('aria-invalid', 'true');
    comErro.focus();
    return;
  }
  const previa = previaResolver(achado, tipo, { valor: resolucao.valor, url: tipo === 'ADICIONAR_FONTE' && resolucao.tipoFonte !== 'texto' ? resolucao.url : null, texto: resolucao.texto ?? '', palavra: resolucao.palavra });
  if (SOLUCOES_COM_IA.includes(tipo)) {
    void montarPreviaResolver(previa);
    return;
  }
  resolucao.previa = previa;
  resolucao.etapa = 'previa';
  renderizarDialogoResolver();
  focaveisDe(corpoResolver)[0]?.focus();
}

async function confirmarResolver() {
  const botao = acoesResolver.querySelector('[type="submit"]');
  marcarOcupado(botao);
  await espera(600);
  liberar(botao);
  const resolvidos = resolucao.previa.resolve ?? [resolucao.achado];
  achadosResolver = achadosResolver.filter((a) => !resolvidos.includes(a));
  versaoResolver++;
  const rotulo = resolucao.achado ? ROTULOS_SOLUCAO[resolucao.tipo] : 'Resolver todos';
  // Como no painel: a versão nova tem a origem "resolução" no histórico de versões, e a chamada de IA da prévia entra
  // no custo de IA com o rótulo "Resolver".
  const custo = resolucao.previa.custo;
  blocoResolver.querySelector('[data-resolver-historico]').textContent = `v${versaoResolver}, resolução: criada por ${rotulo}, com a validação feita de novo.`
    + (custo ? ` Custo de IA: Resolver, modelo de texto, ${dolar(custo)}.` : '');
  dialogoResolver.close('confirmado');
  renderizarResolverDemo();
  mostrarToast({ tipo: 'sucesso', titulo: 'Achado resolvido', texto: `A v${versaoResolver} foi criada e validada de novo.` });
  blocoResolver.querySelector('#titulo-resolver-demo').setAttribute('tabindex', '-1');
  blocoResolver.querySelector('#titulo-resolver-demo').focus();
}

blocoResolver.addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-resolver-achado]');
  if (botao) abrirResolver(achadosResolver.find((a) => a.id === botao.dataset.resolverAchado), botao);
  else if (evento.target.closest('[data-resolver-todos]')) abrirResolver(null, evento.target.closest('[data-resolver-todos]'));
  else if (evento.target.closest('[data-resolver-reiniciar]')) {
    achadosResolver = achadosResolverIniciais();
    versaoResolver = 2;
    blocoResolver.querySelector('[data-resolver-historico]').textContent = '';
    renderizarResolverDemo();
  }
});
// Fechado o diálogo, nenhuma caixa da prévia continua observada.
dialogoResolver.addEventListener('close', () => observadorRolagem?.disconnect());
dialogoResolver.addEventListener('change', (evento) => {
  if (evento.target.name === 'solucao-resolver') resolucao.tipo = evento.target.value;
  else if (evento.target.name === 'resolver-tipo-fonte') resolucao.tipoFonte = evento.target.value;
  else if (evento.target.name === 'resolver-palavra') { resolucao.palavra = evento.target.value; return; }
  else return;
  resolucao.erro = null;
  renderizarDialogoResolver();
  corpoResolver.querySelector(`input[value="${evento.target.value}"]`)?.focus();
});
dialogoResolver.addEventListener('click', (evento) => {
  if (evento.target.closest('[data-resolver-cancelar]')) pedirFechamento(dialogoResolver);
  else if (evento.target.closest('[data-resolver-voltar]')) {
    if (!resolucao.achado) { pedirFechamento(dialogoResolver); return; }
    resolucao.etapa = 'escolha';
    renderizarDialogoResolver();
    focaveisDe(corpoResolver)[0]?.focus();
  }
});
dialogoResolver.querySelector('form').addEventListener('submit', (evento) => {
  evento.preventDefault();
  if (estaOcupado(dialogoResolver)) return;
  if (resolucao.etapa === 'escolha') verPreviaResolver();
  else if (resolucao.etapa === 'erro') {
    // "Tentar de novo": pede a prévia de novo (no painel, uma prévia nova no servidor).
    if (resolucao.achado) verPreviaResolver();
    else void montarPreviaResolver(previaTodos());
  } else if (resolucao.etapa === 'previa') void confirmarResolver();
});
renderizarResolverDemo();

// Barra de ações: com bloqueio, o motivo vai para a linha própria e os botões não se mexem.
const barraMotivo = document.querySelector('.barra-motivo-demo');
function renderizarBarraMotivo(bloqueado) {
  const aprovar = barraMotivo.querySelector('[data-barra-motivo-aprovar]');
  const texto = barraMotivo.querySelector('[data-barra-motivo-texto]');
  aprovar.classList.toggle('primario', !bloqueado);
  aprovar.classList.toggle('secundario', bloqueado);
  if (bloqueado) {
    aprovar.setAttribute('aria-disabled', 'true');
    aprovar.setAttribute('aria-describedby', 'motivo-barra-demo');
  } else {
    aprovar.removeAttribute('aria-disabled');
    aprovar.removeAttribute('aria-describedby');
  }
  texto.classList.toggle('bloqueio', bloqueado);
  texto.replaceChildren(...(bloqueado ? [criarIcone('i-atencao'), el('b', {}, 'Bloqueado: '), 'resolva os itens da validação.'] : []));
}
document.querySelector('[data-barra-motivo-estado]').addEventListener('change', (evento) => renderizarBarraMotivo(evento.target.value === 'bloqueado'));
// O botão de teclado abre o diálogo "Atalhos de teclado" (data-abrir-dialogo), como no painel.
renderizarBarraMotivo(false);
