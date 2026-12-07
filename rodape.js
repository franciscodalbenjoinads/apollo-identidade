/*
 * Rodapé do painel (issue #59). Mesmo comportamento do componente da aplicação
 * (aplicacoes/web/src/app/componentes/rodape) e do editor em Administração › Aparência
 * (paginas/administracao/aparencia/editor-rodape). As regras de validação são as do contrato
 * (bibliotecas/contratos/src/lib/rodape.ts). Demonstração: o rodapé fica salvo só neste
 * navegador. Usa el, criarIcone, mostrarToast e podeTema de identidade.js.
 */
(function () {
  const CHAVE = 'apollo.identidade.rodape';
  const ITENS = ['desenvolvido-por', 'versao', 'documentacao', 'suporte', 'termos', 'privacidade', 'direitos'];
  const ITENS_ENTRADA = ['desenvolvido-por', 'termos', 'privacidade', 'direitos'];
  const NOMES = {
    'desenvolvido-por': 'Desenvolvido por JoinADS',
    versao: 'Versão do Apollo',
    documentacao: 'Documentação',
    suporte: 'Ajuda e suporte',
    termos: 'Termos de uso',
    privacidade: 'Política de privacidade',
    direitos: 'Direitos autorais',
  };
  const ROTULOS_TEXTO = {
    'desenvolvido-por': 'Texto antes do logotipo',
    versao: 'Texto antes do número',
    documentacao: 'Texto do link',
    suporte: 'Título do contato',
    termos: 'Texto do link',
    privacidade: 'Texto do link',
    direitos: 'Titular, depois de © e do ano',
  };
  const COM_LINK = ['desenvolvido-por', 'documentacao', 'termos', 'privacidade'];
  const PADRAO = Object.freeze({
    itens: [
      { id: 'desenvolvido-por', visivel: true, texto: 'Desenvolvido por', link: 'https://joinads.me' },
      { id: 'versao', visivel: true, texto: 'Versão' },
      { id: 'documentacao', visivel: true, texto: 'Documentação', link: '' },
      { id: 'suporte', visivel: true, texto: 'Ajuda e suporte', email: '', whatsapp: '' },
      { id: 'termos', visivel: true, texto: 'Termos de uso', link: '' },
      { id: 'privacidade', visivel: true, texto: 'Política de privacidade', link: '' },
      { id: 'direitos', visivel: true, texto: 'JoinADS' },
    ],
  });
  /**
   * Versão de demonstração (página estática, sem build). No painel, vem da API: o número é o
   * version do package.json da raiz, lido no build da API, e o commit curto vem de APOLLO_VERSAO.
   */
  const VERSAO = { numero: '0.1.0', commit: 'd941b6c' };
  const LIMITE_TEXTO = 60;
  const LIMITE_LINK = 300;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const TELEFONE = /^\+?[0-9][0-9-]{5,19}$/;
  const CONTROLE = /\p{Cc}/u;

  const copiar = (valor) => JSON.parse(JSON.stringify(valor));
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const apenasDigitos = (valor) => valor.replace(/\D/g, '');

  /* ===== Validação: as mesmas regras do contrato ===== */
  function motivoLink(valor) {
    const link = valor.trim();
    if (!link) return null;
    if (link.length > LIMITE_LINK) return `Use até ${LIMITE_LINK} caracteres.`;
    if (/\s/.test(link) || CONTROLE.test(link)) return 'O link não pode ter espaços.';
    let url;
    try { url = new URL(link); } catch (erro) { return 'Informe o link completo, começando por https://, mailto: ou tel:.'; }
    if (url.protocol === 'https:') {
      if (url.username || url.password) return 'O link não pode ter usuário nem senha.';
      if (!url.hostname.includes('.')) return 'Informe um endereço https:// com domínio completo.';
      return null;
    }
    // mailto: e tel: só com o endereço ou o número: parâmetros (?cc=, ?body=) e âncora são recusados.
    if ((url.protocol === 'mailto:' || url.protocol === 'tel:') && (url.search || url.hash)) return 'O link mailto: ou tel: não pode ter parâmetros (? ou #).';
    if (url.protocol === 'mailto:') {
      let endereco = '';
      try { endereco = decodeURIComponent(url.pathname); } catch (erro) { endereco = ''; }
      return EMAIL.test(endereco) ? null : 'Informe um e-mail válido depois de mailto:.';
    }
    if (url.protocol === 'tel:') return TELEFONE.test(url.pathname) ? null : 'Informe um telefone válido depois de tel:, só com números.';
    return 'Use só links https://, mailto: ou tel:.';
  }
  function motivoEmail(valor) {
    const email = valor.trim();
    if (!email) return null;
    return email.length <= 254 && EMAIL.test(email) ? null : 'Informe um e-mail válido, como suporte@empresa.com.br.';
  }
  function motivoWhatsapp(valor) {
    if (!valor.trim()) return null;
    return /^[0-9]{10,15}$/.test(apenasDigitos(valor)) ? null : 'Informe o número com o código do país e o DDD, como +55 11 91234 5678.';
  }
  function motivoTexto(valor) {
    const texto = valor.trim();
    if (!texto) return 'Informe o texto.';
    if (texto.length > LIMITE_TEXTO) return `Use até ${LIMITE_TEXTO} caracteres.`;
    if (CONTROLE.test(texto)) return 'O texto não pode ter quebras de linha.';
    return null;
  }
  const MOTIVOS = { texto: motivoTexto, link: motivoLink, email: motivoEmail, whatsapp: motivoWhatsapp };
  const camposDe = (item) => ['texto', ...(COM_LINK.includes(item.id) ? ['link'] : []), ...(item.id === 'suporte' ? ['email', 'whatsapp'] : [])];
  const itemValido = (item) => camposDe(item).every((campo) => !MOTIVOS[campo](item[campo] ?? ''));

  /** Item com os valores gravados: textos sem espaços nas pontas e WhatsApp só com números. */
  function normalizar(item) {
    const lido = { ...item };
    for (const campo of camposDe(item)) lido[campo] = campo === 'whatsapp' ? apenasDigitos(item[campo]) : item[campo].trim();
    return lido;
  }

  function lerConfiguracao(valor) {
    const itens = valor?.itens;
    if (!Array.isArray(itens) || itens.length !== ITENS.length) return copiar(PADRAO);
    const ids = new Set(itens.map((item) => item?.id));
    if (ids.size !== ITENS.length || ITENS.some((id) => !ids.has(id))) return copiar(PADRAO);
    if (!itens.every((item) => typeof item.visivel === 'boolean' && camposDe(item).every((campo) => typeof item[campo] === 'string') && itemValido(item))) return copiar(PADRAO);
    return { itens: itens.map(normalizar) };
  }

  const temDado = (item) => (['documentacao', 'termos', 'privacidade'].includes(item.id) ? item.link !== ''
    : item.id === 'suporte' ? item.email !== '' || item.whatsapp !== '' : true);
  const visiveis = (itens, lugar) => itens.filter((item) => item.visivel && temDado(item) && (lugar === 'painel' || ITENS_ENTRADA.includes(item.id)));
  const externo = (link) => /^https:/i.test(link);
  function formatarWhatsapp(numeros) {
    const br = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(numeros);
    return br ? `+55 ${br[1]} ${br[2]} ${br[3]}` : `+${numeros}`;
  }

  /* ===== Rodapé: o mesmo HTML do componente ap-rodape ===== */
  function link(href, ...filhos) {
    const novaAba = externo(href);
    return el('a', { class: 'rodape-painel-link', href, target: novaAba ? '_blank' : null, rel: novaAba ? 'noopener noreferrer' : null },
      ...filhos, novaAba ? el('span', { class: 'rodape-painel-oculto' }, ' (abre em nova aba)') : null);
  }
  /* Logotipo original para fundo escuro; no tema claro, a faixa recebe o fundo do tema escuro
     (decisão provisória até a JoinADS enviar a versão para fundo claro, 02_DESIGN §19). */
  function logosJoinads() {
    return [
      el('span', { class: 'rodape-painel-faixa-logo' },
        el('img', { class: 'rodape-painel-logo-joinads', src: 'marca/joinads-logo-branco.png', alt: 'JoinADS', width: '264', height: '57' })),
    ];
  }
  function conteudoItem(item, versao) {
    switch (item.id) {
      case 'desenvolvido-por': {
        if (!item.link) return [el('span', { class: 'rodape-painel-joinads' }, el('span', {}, item.texto), ...logosJoinads())];
        const a = link(item.link, el('span', {}, item.texto), ...logosJoinads());
        a.classList.add('rodape-painel-joinads');
        return [a];
      }
      case 'versao':
        return [el('span', { class: 'rodape-painel-versao' },
          el('img', { class: 'rodape-painel-apollo rodape-painel-logo-escuro', src: 'marca/apollo-logo-escuro.svg', alt: 'Apollo', width: '109', height: '30' }),
          el('img', { class: 'rodape-painel-apollo rodape-painel-logo-claro', src: 'marca/apollo-logo-claro.svg', alt: 'Apollo', width: '109', height: '30' }),
          el('span', {}, `${item.texto} ${versao.numero}`, versao.commit ? el('span', { class: 'rodape-painel-commit' }, ` (${versao.commit})`) : null))];
      case 'suporte':
        return [
          el('span', { class: 'rodape-painel-rotulo' }, `${item.texto}:`),
          item.email ? link(`mailto:${item.email}`, item.email) : null,
          item.whatsapp ? link(`https://wa.me/${item.whatsapp}`, `WhatsApp ${formatarWhatsapp(item.whatsapp)}`) : null,
        ];
      case 'direitos':
        // Ano calculado na exibição (02_DESIGN §5.2).
        return [el('span', {}, `© ${new Date().getFullYear()} ${item.texto}`)];
      default:
        return [link(item.link, item.texto)];
    }
  }
  function desenharRodape(alvo, itens, { curto = false, versao = null } = {}) {
    const exibidos = visiveis(itens, curto ? 'entrada' : 'painel').filter((item) => item.id !== 'versao' || versao);
    if (!exibidos.length) {
      alvo.replaceChildren();
      return;
    }
    alvo.replaceChildren(el('footer', { class: curto ? 'rodape-painel rodape-painel-curto' : 'rodape-painel' },
      el('ul', { class: 'rodape-painel-itens', role: 'list' },
        exibidos.map((item) => el('li', { class: 'rodape-painel-item', 'data-item': item.id }, ...conteudoItem(item, versao))))));
  }

  /* ===== Estado: ativo (salvo neste navegador) e rascunho do editor ===== */
  function lerGuardado() {
    try { return lerConfiguracao(JSON.parse(localStorage.getItem(CHAVE) ?? 'null')); } catch (erro) { return copiar(PADRAO); }
  }
  let ativo = lerGuardado();
  let rascunho = copiar(ativo);

  const editor = document.querySelector('[data-editor-rodape]');
  const lista = editor?.querySelector('[data-lista-rodape]');
  const podeEditar = () => (typeof podeTema === 'function' ? podeTema('editar') : true);

  function desenharPainel() {
    const painel = document.querySelector('[data-rodape-painel]');
    const entrada = document.querySelector('[data-rodape-entrada]');
    if (painel) desenharRodape(painel, ativo.itens, { versao: VERSAO });
    if (entrada) desenharRodape(entrada, ativo.itens, { curto: true });
  }

  function situacao(item) {
    if (!item.visivel) return 'Oculto';
    if (!temDado(normalizar(item))) return item.id === 'suporte' ? 'Oculto até preencher o e-mail ou o WhatsApp' : 'Oculto até preencher o link';
    return 'Aparece no rodapé';
  }

  function campo(item, nome, rotulo, ajuda) {
    const id = `rodape-${item.id}-${nome}`;
    const entrada = el('input', { id, type: nome === 'email' ? 'email' : 'text', value: item[nome], autocomplete: 'off', 'data-campo': nome, 'data-item-campo': item.id });
    const erro = el('p', { class: 'erro-campo', id: `${id}-erro`, hidden: true }, criarIcone('i-erro'), el('span'));
    const textoAjuda = ajuda ? el('p', { class: 'ajuda', id: `${id}-ajuda` }, ajuda) : null;
    entrada.setAttribute('aria-describedby', [ajuda ? `${id}-ajuda` : '', `${id}-erro`].filter(Boolean).join(' '));
    return el('div', { class: 'campo campo-largo' }, el('label', { for: id }, rotulo), entrada, textoAjuda, erro);
  }

  function mostrarErro(entrada) {
    const item = rascunho.itens.find((i) => i.id === entrada.dataset.itemCampo);
    const motivo = MOTIVOS[entrada.dataset.campo](item[entrada.dataset.campo]);
    const erro = editor.querySelector(`#${entrada.id}-erro`);
    erro.hidden = !motivo;
    erro.querySelector('span').textContent = motivo ?? '';
    if (motivo) entrada.setAttribute('aria-invalid', 'true');
    else entrada.removeAttribute('aria-invalid');
  }

  function botaoMover(item, delta, desabilitado) {
    const nome = `${delta < 0 ? 'Subir' : 'Descer'} ${NOMES[item.id]}`;
    return el('span', { class: 'com-dica' },
      el('button', { type: 'button', class: 'botao terciario compacto so-icone', 'aria-label': nome, 'data-mover': `${item.id}:${delta}`, disabled: desabilitado },
        criarIcone(delta < 0 ? 'i-asc' : 'i-desc')),
      el('span', { class: 'dica', 'aria-hidden': 'true' }, nome));
  }

  function desenharLista() {
    const total = rascunho.itens.length;
    lista.replaceChildren(...rascunho.itens.map((item, indice) => el('li', { class: 'item-editor', 'data-item': item.id },
      el('div', { class: 'cabecalho-item' },
        el('label', { class: 'opcao mostrar-item' },
          el('span', { class: 'caixa' }, el('input', { type: 'checkbox', checked: item.visivel, 'data-visivel': item.id }), criarIcone('i-check')),
          el('span', { class: 'nome-item' }, el('span', { class: 'visualmente-oculto' }, 'Mostrar '), NOMES[item.id])),
        el('span', { class: 'nota situacao-item', 'data-situacao': item.id }, situacao(item)),
        el('span', { class: 'mover-item' }, botaoMover(item, -1, indice === 0), botaoMover(item, 1, indice === total - 1))),
      el('div', { class: 'campos-item' },
        campo(item, 'texto', ROTULOS_TEXTO[item.id]),
        COM_LINK.includes(item.id) ? campo(item, 'link', 'Link', 'Começa por https://, mailto: ou tel:.') : null,
        item.id === 'suporte' ? campo(item, 'email', 'E-mail de suporte') : null,
        item.id === 'suporte' ? campo(item, 'whatsapp', 'WhatsApp de suporte', 'Com o código do país e o DDD.') : null))));
    for (const entrada of lista.querySelectorAll('input[data-campo]')) mostrarErro(entrada);
  }

  function atualizarEstado() {
    const editar = podeEditar();
    editor.querySelector('[data-itens-rodape]').disabled = !editar;
    editor.querySelector('[data-motivo-edicao-rodape]').hidden = editar;
    const valido = rascunho.itens.every(itemValido);
    const normalizado = { itens: rascunho.itens.map(normalizar) };
    const alterado = !valido || !igual(normalizado, ativo);
    const ehPadrao = valido && igual(normalizado, PADRAO);
    const motivos = [];
    if (!editar) motivos.push(['Salvar rodapé', 'falta a permissão tema.editar.'], ['Voltar ao padrão', 'falta a permissão tema.editar.'], ['Descartar alterações', 'falta a permissão tema.editar.']);
    else {
      if (!alterado) motivos.push(['Salvar rodapé', 'nenhuma alteração para salvar.']);
      else if (!valido) motivos.push(['Salvar rodapé', 'corrija os campos marcados.']);
      if (ehPadrao) motivos.push(['Voltar ao padrão', 'o rascunho já é o rodapé padrão.']);
      if (!alterado) motivos.push(['Descartar alterações', 'nenhuma alteração para descartar.']);
    }
    const indisponivel = (seletor, nome) => editor.querySelector(seletor).setAttribute('aria-disabled', String(motivos.some(([acao]) => acao === nome)));
    indisponivel('[data-salvar-rodape]', 'Salvar rodapé');
    indisponivel('[data-padrao-rodape]', 'Voltar ao padrão');
    indisponivel('[data-descartar-rodape]', 'Descartar alterações');
    // Ícone de informação em todo motivo, inclusive a falta de permissão, como o ap-motivo-acao do painel (PR #71).
    editor.querySelector('[data-motivos-rodape]').replaceChildren(...motivos.map(([acao, motivo]) =>
      el('li', {}, criarIcone('i-info'), el('span', {}, el('strong', {}, `${acao}: `), motivo))));
    editor.querySelector('[data-situacao-rodape]').textContent = `Ativo: ${igual(ativo, PADRAO) ? 'rodapé padrão' : 'rodapé personalizado'}. ${alterado ? 'Rascunho com alterações não salvas.' : 'Rascunho sem alterações.'}`;
    for (const item of rascunho.itens) editor.querySelector(`[data-situacao="${item.id}"]`).textContent = situacao(item);
    // Prévia: só os itens com dados válidos, como no painel.
    const previa = rascunho.itens.filter(itemValido).map(normalizar);
    for (const alvo of editor.querySelectorAll('[data-previa-rodape]')) {
      const curto = alvo.dataset.previaRodape === 'entrada';
      desenharRodape(alvo, previa, { curto, versao: curto ? null : VERSAO });
    }
  }

  function anunciar(texto) {
    editor.querySelector('[data-anuncio-rodape]').textContent = texto;
  }
  function mostrarErroEnvio(texto) {
    const faixa = editor.querySelector('[data-erro-rodape]');
    faixa.hidden = !texto;
    faixa.querySelector('p').textContent = texto ?? '';
  }

  function iniciarEditor() {
    if (!editor || !lista) return;
    desenharLista();
    atualizarEstado();

    lista.addEventListener('input', (evento) => {
      const entrada = evento.target.closest('input[data-campo]');
      if (!entrada) return;
      const item = rascunho.itens.find((i) => i.id === entrada.dataset.itemCampo);
      item[entrada.dataset.campo] = entrada.value;
      mostrarErro(entrada);
      atualizarEstado();
    });
    lista.addEventListener('change', (evento) => {
      const caixa = evento.target.closest('input[data-visivel]');
      if (!caixa) return;
      rascunho.itens.find((i) => i.id === caixa.dataset.visivel).visivel = caixa.checked;
      atualizarEstado();
    });
    lista.addEventListener('click', (evento) => {
      const botao = evento.target.closest('[data-mover]');
      if (!botao || botao.disabled) return;
      const [id, passo] = botao.dataset.mover.split(':');
      const delta = Number(passo);
      const indice = rascunho.itens.findIndex((i) => i.id === id);
      const destino = indice + delta;
      if (destino < 0 || destino >= rascunho.itens.length) return;
      const [item] = rascunho.itens.splice(indice, 1);
      rascunho.itens.splice(destino, 0, item);
      desenharLista();
      atualizarEstado();
      anunciar(`${NOMES[id]} passou para a posição ${destino + 1} de ${rascunho.itens.length}.`);
      // O foco acompanha o item; no fim da lista, vai para o botão do outro sentido.
      const mesmo = lista.querySelector(`[data-mover="${id}:${delta}"]`);
      (mesmo && !mesmo.disabled ? mesmo : lista.querySelector(`[data-mover="${id}:${-delta}"]`))?.focus();
    });

    editor.querySelector('[data-salvar-rodape]').addEventListener('click', (evento) => {
      if (evento.currentTarget.getAttribute('aria-disabled') === 'true') return;
      const novo = { itens: rascunho.itens.map(normalizar) };
      try {
        if (igual(novo, PADRAO)) localStorage.removeItem(CHAVE);
        else localStorage.setItem(CHAVE, JSON.stringify(novo));
      } catch (erro) {
        mostrarErroEnvio('Erro: não foi possível salvar neste navegador. Nada foi alterado; tente de novo.');
        return;
      }
      mostrarErroEnvio(null);
      ativo = novo;
      rascunho = copiar(ativo);
      desenharLista();
      atualizarEstado();
      desenharPainel();
      mostrarToast({ tipo: 'sucesso', titulo: 'Rodapé salvo', texto: 'O rodapé novo vale para todas as pessoas do Apollo.', grupo: 'rodape' });
    });
    editor.querySelector('[data-padrao-rodape]').addEventListener('click', (evento) => {
      if (evento.currentTarget.getAttribute('aria-disabled') === 'true') return;
      rascunho = copiar(PADRAO);
      mostrarErroEnvio(null);
      desenharLista();
      atualizarEstado();
      anunciar('Rascunho com o rodapé padrão. Salve para aplicar.');
    });
    editor.querySelector('[data-descartar-rodape]').addEventListener('click', (evento) => {
      if (evento.currentTarget.getAttribute('aria-disabled') === 'true') return;
      rascunho = copiar(ativo);
      mostrarErroEnvio(null);
      desenharLista();
      atualizarEstado();
      anunciar('Alterações descartadas.');
    });
    // Papel e permissões de tema vêm dos controles da prévia (identidade.js).
    for (const opcao of document.querySelectorAll('input[name="cenario-tema"], input[name="papel"]'))
      opcao.addEventListener('change', atualizarEstado);
  }

  desenharPainel();
  iniciarEditor();
})();
