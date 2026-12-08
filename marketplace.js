/*
 * Marketplace › Produtos (issue #76, ADR-014). Mesmo comportamento das telas do painel
 * (aplicacoes/web/src/app/paginas/marketplace/produtos e produtos/programas). As regras do link,
 * do preço e do identificador são as do contrato (bibliotecas/contratos/src/lib/marketplace.ts),
 * com as mesmas mensagens. Demonstração: nada é enviado nem salvo fora desta página.
 * Usa el, criarIcone, mostrarToast, abrirDialogo, abrirConfirmacao, marcarOcupado, liberar,
 * estaOcupado, espera, mostrarErroCampo, limparErroCampo, mostrarResumo, normalizarBusca, SITES,
 * PERMISSOES, TRILHAS, ROTAS_PREVISTAS, MENU_DA_VISTA, REQUISITO_VISTA, estadosTela, aplicarPapel
 * e irParaVista de identidade.js.
 */
(function () {
  /* ===== Ícone do módulo no sprite (Lucide "store") ===== */
  document.querySelector('.sprite-icones')?.insertAdjacentHTML(
    'beforeend',
    '<symbol id="i-marketplace" viewBox="0 0 24 24"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/><path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/></symbol>',
  );

  /* ===== Permissões, trilha e rotas: mesmas chaves do painel (acesso.ts) ===== */
  const ACOES_ADMIN = [
    'marketplace.produtos.criar',
    'marketplace.produtos.editar',
    'marketplace.produtos.desativar',
    'marketplace.produtos.programas.editar',
  ];
  for (const papelDemo of ['admin', 'editor', 'revisor']) PERMISSOES[papelDemo].add('marketplace.produtos');
  for (const acao of ACOES_ADMIN) PERMISSOES.admin.add(acao);
  TRILHAS['marketplace-produtos'] = [{ texto: 'Marketplace' }, { texto: 'Produtos' }];
  TRILHAS['marketplace-programas'] = [{ texto: 'Marketplace' }, { texto: 'Produtos', vista: 'marketplace-produtos' }, { texto: 'Programas de afiliado' }];
  ROTAS_PREVISTAS['marketplace-produtos'] = '/marketplace/produtos';
  ROTAS_PREVISTAS['marketplace-programas'] = '/marketplace/produtos/programas';
  MENU_DA_VISTA['marketplace-programas'] = 'marketplace-produtos';
  REQUISITO_VISTA['marketplace-produtos'] = 'marketplace.produtos';
  REQUISITO_VISTA['marketplace-programas'] = 'marketplace.produtos';
  estadosTela['marketplace-produtos'] = 'dados';

  const pode = (acao) => PERMISSOES[papel].has(acao);
  const sitesVisiveis = () => (papel === 'admin' ? SITES : SITES.slice(0, 2));
  const curto = (nomeSite) => SITES.find((site) => site.nome === nomeSite)?.curto ?? nomeSite;

  /* ===== Regras do contrato (bibliotecas/contratos/src/lib/marketplace.ts) ===== */
  const NOMES_LOJA = { AMAZON: 'Amazon', MERCADO_LIVRE: 'Mercado Livre' };
  const NOMES_PROGRAMA = { AMAZON: 'Amazon Associados', MERCADO_LIVRE: 'Afiliados do Mercado Livre' };
  const NOMES_IDENTIFICADOR = { AMAZON: 'tag de rastreamento', MERCADO_LIVRE: 'etiqueta de afiliado' };
  const DOMINIO_LOJA = { AMAZON: 'amazon.com.br', MERCADO_LIVRE: 'mercadolivre.com.br' };
  const ROTULOS_ESTADO = { ATIVO: 'Ativo', QUEBRADO: 'Quebrado', EXPIRADO: 'Expirado', DESATIVADO: 'Desativado' };
  // Quebrado e expirado pedem ação humana (laranja); desativado é neutro (02_DESIGN §2.1).
  const SEVERIDADE_ESTADO = { ATIVO: ['sucesso', 'i-check'], QUEBRADO: ['atencao', 'i-atencao'], EXPIRADO: ['atencao', 'i-relogio'], DESATIVADO: ['neutro', 'i-proibido'] };
  const LIMITE_URL = 2000;
  const LIMITE_IMAGEM = 1_000_000;
  const TIPOS_IMAGEM = ['image/png', 'image/jpeg', 'image/webp'];
  const CONTROLE = /\p{Cc}/u;
  const TAG_AMAZON = /^[a-z0-9][a-z0-9-]{0,74}-\d{2}$/;
  const ETIQUETA_ML = /^[A-Za-z0-9._-]{2,60}$/;
  const ASIN = /\/(?:dp|gp\/product|gp\/aw\/d|exec\/obidos\/asin|o\/asin)\/([A-Z0-9]{10})(?=[/?#]|$)/i;
  const CODIGO_CURTO = /^\/[A-Za-z0-9]{3,40}\/?$/;
  const CODIGO_CURTO_ML = /^\/sec\/[A-Za-z0-9]{3,40}\/?$/;
  const noDominio = (host, dominio) => host === dominio || host.endsWith(`.${dominio}`);

  function lerUrlHttps(valor) {
    const texto = valor.trim();
    if (texto.length > LIMITE_URL) return { motivo: `Use até ${LIMITE_URL.toLocaleString('pt-BR')} caracteres.` };
    if (/\s/.test(texto) || CONTROLE.test(texto)) return { motivo: 'O endereço não pode ter espaços.' };
    if (texto.includes('\\')) return { motivo: 'O endereço não pode ter barra invertida (\\).' };
    if (!URL.canParse(texto)) return { motivo: 'Informe o endereço completo, começando por https://.' };
    const url = new URL(texto);
    if (url.protocol !== 'https:') return { motivo: 'Use só endereços https://.' };
    if (url.username || url.password) return { motivo: 'O endereço não pode ter usuário nem senha.' };
    if (url.port) return { motivo: 'O endereço não pode ter porta.' };
    // O limite vale para o endereço gravado (normalizado), como no contrato.
    if (url.href.length > LIMITE_URL) return { motivo: `Use até ${LIMITE_URL.toLocaleString('pt-BR')} caracteres. Acentos e símbolos contam mais de um caractere no endereço gravado.` };
    return { url };
  }
  // Código do Mercado Livre com o tipo (contrato `codigoMercadoLivre`): catálogo antes de anúncio.
  function codigoMercadoLivre(url) {
    const catalogo = /\/p\/MLB(\d{1,20})(?=[/?#]|$)/i.exec(url.pathname)?.[1];
    if (catalogo) return { tipo: 'catalogo', codigo: `MLB${catalogo}` };
    const anuncio = /\/MLB-?(\d{1,20})(?=[^\d]|$)/i.exec(url.pathname)?.[1];
    return anuncio ? { tipo: 'anuncio', codigo: `MLB${anuncio}` } : null;
  }
  // Chave do produto na loja (contrato `chaveProduto`): o mesmo produto em outra URL é o mesmo produto.
  function chaveProduto(loja, urlProduto) {
    if (motivoUrlProduto(loja, urlProduto)) return null;
    const { url } = lerUrlHttps(urlProduto);
    if (loja === 'AMAZON') return `asin:${extrairAsin(urlProduto)}`;
    const codigo = codigoMercadoLivre(url);
    if (codigo) return `${codigo.tipo === 'catalogo' ? 'mlb-catalogo' : 'mlb'}:${codigo.codigo}`;
    return `url:${url.hostname.replace(/^www\./, '')}${url.pathname.replace(/\/+$/, '')}`;
  }
  // Edição com o link colado mantido e a URL de outro produto (contrato `motivoLinkDeOutroProduto`).
  function motivoLinkDeOutroProduto({ loja, urlAnterior, urlNova, origem, linkMantido }) {
    if (origem !== 'COLADO' || !linkMantido) return null;
    const anterior = chaveProduto(loja, urlAnterior);
    const nova = chaveProduto(loja, urlNova);
    return anterior && nova && anterior !== nova ? 'A URL agora é de outro produto. Cole o link de afiliado do novo produto.' : null;
  }
  function extrairAsin(valor) {
    const lido = lerUrlHttps(valor);
    if (!lido.url || !noDominio(lido.url.hostname, DOMINIO_LOJA.AMAZON)) return null;
    return ASIN.exec(lido.url.pathname)?.[1]?.toUpperCase() ?? null;
  }
  const normalizarIdentificador = (loja, valor) => (loja === 'AMAZON' ? valor.trim().toLowerCase() : valor.trim());
  function motivoIdentificador(loja, valor) {
    const texto = normalizarIdentificador(loja, valor);
    if (!texto) return null;
    if (loja === 'AMAZON') return TAG_AMAZON.test(texto) ? null : 'Use a tag no formato do programa, como guiadocarro-20: letras, números e hífen, terminando em hífen e dois números.';
    return ETIQUETA_ML.test(texto) ? null : 'Use de 2 a 60 letras, números, ponto, hífen ou sublinhado, sem espaços.';
  }
  function motivoUrlProduto(loja, valor) {
    if (!valor.trim()) return 'Informe o endereço da página do produto.';
    const lido = lerUrlHttps(valor);
    if (lido.motivo) return lido.motivo;
    if (!noDominio(lido.url.hostname, DOMINIO_LOJA[loja])) return `Use o endereço da página do produto em ${DOMINIO_LOJA[loja]}.`;
    if (loja === 'AMAZON' && !extrairAsin(valor)) return 'Não encontrei o código do produto (ASIN) no endereço. Use a página do produto, com /dp/ no endereço.';
    return null;
  }
  function conferirParametro(url, parametro, identificador, nome, semParametro) {
    const valores = url.searchParams.getAll(parametro);
    if (!valores.length) return { ok: false, motivo: semParametro };
    if (valores.length > 1) return { ok: false, motivo: `O link tem mais de uma ${nome} (${parametro}). Gere o link de novo na ferramenta da loja.` };
    // Igual, com diferença de maiúsculas, como no contrato.
    if (valores[0] !== identificador)
      return {
        ok: false,
        motivo: valores[0].toLowerCase() === identificador.toLowerCase()
          ? `O link usa a ${nome} ${valores[0]}, com maiúsculas diferentes da do site (${identificador}). Copie o link de novo na ferramenta da loja.`
          : `O link usa a ${nome} ${valores[0]}, e a do site é ${identificador}.`,
      };
    return { ok: true, link: url.href, conferido: true };
  }
  function analisarLink(loja, valor, identificador) {
    const lido = lerUrlHttps(valor);
    if (lido.motivo) return { ok: false, motivo: lido.motivo };
    const { url } = lido;
    const host = url.hostname;
    if (loja === 'AMAZON') {
      if (host === 'amzn.to') return CODIGO_CURTO.test(url.pathname) && !url.search ? { ok: true, link: url.href, conferido: false } : { ok: false, motivo: 'O link curto da Amazon tem só o código depois de amzn.to/.' };
      if (noDominio(host, DOMINIO_LOJA.AMAZON)) return conferirParametro(url, 'tag', identificador, NOMES_IDENTIFICADOR.AMAZON, 'O link não tem a tag do site (tag=). Deixe o campo vazio para o Apollo montar o link, ou gere o link no SiteStripe.');
      return { ok: false, motivo: 'Use um link da Amazon: amazon.com.br ou o link curto amzn.to.' };
    }
    if (host === 'meli.la') return CODIGO_CURTO.test(url.pathname) && !url.search ? { ok: true, link: url.href, conferido: false } : { ok: false, motivo: 'O link curto do Mercado Livre tem só o código depois de meli.la/.' };
    if (host === 'mercadolivre.com' || host === 'www.mercadolivre.com') return CODIGO_CURTO_ML.test(url.pathname) && !url.search ? { ok: true, link: url.href, conferido: false } : { ok: false, motivo: 'O link curto do Mercado Livre tem o formato mercadolivre.com/sec/ seguido do código.' };
    if (noDominio(host, DOMINIO_LOJA.MERCADO_LIVRE)) return conferirParametro(url, 'matt_word', identificador, NOMES_IDENTIFICADOR.MERCADO_LIVRE, 'O link não tem a etiqueta do site (matt_word). Gere o link no Gerador de links do Mercado Livre.');
    return { ok: false, motivo: 'Use um link do Mercado Livre gerado no Gerador de links: mercadolivre.com/sec/, meli.la ou mercadolivre.com.br.' };
  }
  function resolverLink({ loja, urlProduto, linkAfiliado, identificador }) {
    if (!identificador) return { ok: false, campo: 'site', motivo: `O site não tem a ${NOMES_IDENTIFICADOR[loja]} do programa ${NOMES_PROGRAMA[loja]}. Cadastre em Programas de afiliado.` };
    const motivoUrl = motivoUrlProduto(loja, urlProduto);
    if (motivoUrl) return { ok: false, campo: 'url', motivo: motivoUrl };
    const colado = linkAfiliado.trim();
    if (!colado) {
      if (loja === 'MERCADO_LIVRE') return { ok: false, campo: 'link', motivo: 'Cole o link gerado no Gerador de links do Mercado Livre.' };
      return { ok: true, link: `https://www.amazon.com.br/dp/${extrairAsin(urlProduto)}/ref=nosim?tag=${encodeURIComponent(identificador)}`, origem: 'MONTADO', conferido: true };
    }
    const analise = analisarLink(loja, colado, identificador);
    if (!analise.ok) return { ok: false, campo: 'link', motivo: analise.motivo };
    // Link longo da Amazon: o mesmo produto (ASIN) da URL, como no contrato.
    if (loja === 'AMAZON' && analise.conferido) {
      const doLink = extrairAsin(analise.link);
      const doProduto = extrairAsin(urlProduto);
      if (!doLink) return { ok: false, campo: 'link', motivo: 'O link não tem o código do produto (ASIN). Gere o link na página do produto, no SiteStripe, ou deixe o campo vazio para o Apollo montar.' };
      if (doLink !== doProduto) return { ok: false, campo: 'link', motivo: `O link aponta para o produto ${doLink}, e a URL do produto é do ${doProduto}. Use o link do mesmo produto, ou deixe o campo vazio para o Apollo montar.` };
    }
    // Link longo do Mercado Livre: o mesmo código da URL quando os dois são do mesmo tipo (catálogo
    // com catálogo, anúncio com anúncio); tipos diferentes continuam aceitos, como no contrato.
    if (loja === 'MERCADO_LIVRE' && analise.conferido) {
      const doLink = codigoMercadoLivre(new URL(analise.link));
      const doProduto = codigoMercadoLivre(lerUrlHttps(urlProduto).url);
      if (doLink && doProduto && doLink.tipo === doProduto.tipo && doLink.codigo !== doProduto.codigo)
        return { ok: false, campo: 'link', motivo: `O link aponta para o produto ${doLink.codigo}, e a URL do produto é do ${doProduto.codigo}. Use o link do mesmo produto, gerado no Gerador de links.` };
    }
    return { ...analise, origem: 'COLADO' };
  }
  const hojeEmBrasilia = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  function lerPrecoEmCentavos(valor) {
    const texto = valor.trim().replace(/^R\$\s*/i, '');
    let normalizado;
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(texto)) normalizado = texto.replace(/\./g, '').replace(',', '.');
    else if (/^\d+(,\d{1,2})?$/.test(texto)) normalizado = texto.replace(',', '.');
    else if (/^\d+\.\d{1,2}$/.test(texto)) normalizado = texto;
    else return null;
    const centavos = Math.round(Number(normalizado) * 100);
    return Number.isSafeInteger(centavos) ? centavos : null;
  }
  function motivoValorPreco(centavos) {
    if (centavos === null) return 'Informe o preço em reais, como 199,90.';
    if (centavos <= 0) return 'O preço precisa ser maior que zero.';
    if (centavos > 100_000_000) return 'Use um preço de até R$ 1.000.000,00.';
    return null;
  }
  function motivoDataPreco(valor) {
    if (!valor.trim()) return 'Informe a data em que o preço foi conferido.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || Number.isNaN(Date.parse(`${valor}T00:00:00Z`)) || new Date(`${valor}T00:00:00Z`).toISOString().slice(0, 10) !== valor) return 'Informe uma data válida.';
    if (valor > hojeEmBrasilia()) return 'A data do preço não pode ser no futuro.';
    return null;
  }
  function motivoFontePreco(valor) {
    const texto = valor.trim();
    if (!texto) return 'Informe a fonte do preço, como a página do produto na loja.';
    if (texto.length < 3) return 'Use pelo menos 3 caracteres.';
    if (texto.length > 300) return 'Use até 300 caracteres.';
    if (CONTROLE.test(texto)) return 'A fonte não pode ter quebras de linha.';
    return null;
  }
  function motivoNome(valor) {
    const texto = valor.trim();
    if (!texto) return 'Informe o nome do produto.';
    if (texto.length > 200) return 'Use até 200 caracteres.';
    return null;
  }
  function motivoTroca(valor) {
    const texto = valor.trim();
    if (!texto) return 'Informe o motivo da troca do link.';
    if (texto.length < 3) return 'Use pelo menos 3 caracteres.';
    if (texto.length > 300) return 'Use até 300 caracteres.';
    return null;
  }
  const formatarPreco = (centavos) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100);
  const formatarData = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR');
  const formatarMomento = (data) => `${data.toLocaleDateString('pt-BR')} às ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  const hostDe = (valor) => (URL.canParse(valor) ? new URL(valor).hostname.replace(/^www\./, '') : valor);

  /* ===== Dados de demonstração (identificados na barra do painel) ===== */
  const [OFICINA, BEM_COMUM_SITE] = SITES;
  const PROGRAMAS = new Map([
    [OFICINA.nome, { AMAZON: 'oficinaemdia-20', MERCADO_LIVRE: 'oficinaemdia' }],
    [BEM_COMUM_SITE.nome, { AMAZON: 'bemcomum-20', MERCADO_LIVRE: null }],
    [SITES[2].nome, { AMAZON: null, MERCADO_LIVRE: null }],
  ]);
  const horasAtras = (horas) => new Date(Date.now() - horas * 3_600_000);
  const hoje = hojeEmBrasilia();
  const ontem = new Date(Date.now() - 27 * 3_600_000).toISOString().slice(0, 10);
  function produto(id, dados) {
    const versao = { versao: 1, link: dados.linkAfiliado, estado: 'ATIVO', motivo: 'Cadastro do produto', quem: 'Alex Moura', quando: dados.atualizadoEm };
    return { id, ativo: true, estadoLink: 'ATIVO', imagem: null, preco: null, historico: [versao], ...dados };
  }
  const produtos = [
    produto('calibrador', { site: OFICINA.nome, loja: 'AMAZON', nome: 'Calibrador de pneus digital com mangueira', urlProduto: 'https://www.amazon.com.br/dp/B0EXEMPLO1', linkAfiliado: 'https://www.amazon.com.br/dp/B0EXEMPLO1/ref=nosim?tag=oficinaemdia-20', origem: 'MONTADO', conferido: true, identificador: 'oficinaemdia-20', preco: { centavos: 8990, em: ontem, fonte: 'Página do produto na Amazon' }, atualizadoEm: horasAtras(2) }),
    produto('oleo', { site: OFICINA.nome, loja: 'MERCADO_LIVRE', nome: 'Óleo de motor 5W30 sintético, 1 litro', urlProduto: 'https://produto.mercadolivre.com.br/MLB-0000000001-oleo-exemplo-_JM', linkAfiliado: 'https://mercadolivre.com/sec/exemplo1', origem: 'COLADO', conferido: false, identificador: 'oficinaemdia', atualizadoEm: horasAtras(5) }),
    produto('compressor', { site: OFICINA.nome, loja: 'AMAZON', nome: 'Compressor de ar portátil 12 V', urlProduto: 'https://www.amazon.com.br/dp/B0EXEMPLO2', linkAfiliado: 'https://www.amazon.com.br/dp/B0EXEMPLO2?tag=oficinaemdia-20&linkCode=ll1', origem: 'COLADO', conferido: true, identificador: 'oficinaemdia-20', estadoLink: 'QUEBRADO', preco: { centavos: 21990, em: '2026-11-20', fonte: 'Página do produto na Amazon' }, atualizadoEm: horasAtras(30) }),
    produto('pneu', { site: OFICINA.nome, loja: 'MERCADO_LIVRE', nome: 'Pneu aro 15 185/65 para carro de passeio', urlProduto: 'https://www.mercadolivre.com.br/pneu-exemplo/p/MLB00000002', linkAfiliado: 'https://www.mercadolivre.com.br/pneu-exemplo/p/MLB00000002?matt_word=oficinaemdia&matt_tool=00000000', origem: 'COLADO', conferido: true, identificador: 'oficinaemdia', estadoLink: 'EXPIRADO', atualizadoEm: horasAtras(60) }),
    produto('kit', { site: BEM_COMUM_SITE.nome, loja: 'AMAZON', nome: 'Kit de primeiros socorros para ações de voluntariado', urlProduto: 'https://www.amazon.com.br/dp/B0EXEMPLO3', linkAfiliado: 'https://www.amazon.com.br/dp/B0EXEMPLO3/ref=nosim?tag=bemcomum-20', origem: 'MONTADO', conferido: true, identificador: 'bemcomum-20', preco: { centavos: 12950, em: hoje, fonte: 'Página do produto na Amazon' }, atualizadoEm: horasAtras(8) }),
    produto('cadeira', { site: BEM_COMUM_SITE.nome, loja: 'AMAZON', nome: 'Cadeira de rodas dobrável', urlProduto: 'https://www.amazon.com.br/dp/B0EXEMPLO4', linkAfiliado: 'https://www.amazon.com.br/dp/B0EXEMPLO4/ref=nosim?tag=bemcomum-20', origem: 'MONTADO', conferido: true, identificador: 'bemcomum-20', ativo: false, estadoLink: 'DESATIVADO', desativadoEm: horasAtras(96), atualizadoEm: horasAtras(96) }),
  ];
  produtos.find((p) => p.id === 'cadeira').historico.unshift({ versao: 2, link: 'https://www.amazon.com.br/dp/B0EXEMPLO4/ref=nosim?tag=bemcomum-20', estado: 'DESATIVADO', motivo: 'Produto desativado', quem: 'Alex Moura', quando: horasAtras(96) });

  /* ===== Lista ===== */
  const vista = document.querySelector('#vista-marketplace-produtos');
  const corpoTabela = vista.querySelector('#mkt-tabela-produtos tbody');
  const tabela = vista.querySelector('#mkt-tabela-produtos');
  const busca = vista.querySelector('#mkt-buscar');
  const filtroSite = vista.querySelector('#mkt-filtro-site');
  const filtroLoja = vista.querySelector('#mkt-filtro-loja');
  const filtroSituacao = vista.querySelector('#mkt-filtro-situacao');
  const botaoLimpar = vista.querySelector('[data-mkt-limpar]');
  const semResultado = vista.querySelector('[data-mkt-sem-resultado]');
  const resultado = vista.querySelector('#mkt-resultado');
  const botaoNovo = vista.querySelector('[data-mkt-novo]');
  const POR_PAGINA = 5;
  let pagina = 1;
  // Produto recém-cadastrado (02_DESIGN §8.3, issue #132): destacado na lista, com a marcação "Novo".
  let produtoNovo = null;

  // Filtros com a largura da opção mais longa, como o <select> nativo do ap-selecao no painel (e não a do
  // valor escolhido): as opções ficam empilhadas, invisíveis, na mesma célula do valor (.mkt-medida-selecao).
  for (const filtro of [filtroSite, filtroLoja, filtroSituacao]) {
    const valor = filtro.querySelector('.selecao-valor');
    const medida = el('span', { class: 'mkt-medida-selecao' });
    valor.replaceWith(medida);
    medida.append(valor, ...[...filtro.querySelectorAll('[role="option"]')].map((opcao) => el('span', { class: 'mkt-medida-opcao', 'aria-hidden': 'true' }, opcao.textContent.trim())));
  }

  function filtrados() {
    const visiveis = new Set(sitesVisiveis().map((site) => site.nome));
    const termo = normalizarBusca(busca.value.trim());
    const situacao = filtroSituacao.dataset.valor || 'ativos';
    return produtos
      .filter((p) => visiveis.has(p.site))
      .filter((p) => !termo || normalizarBusca(p.nome).includes(termo))
      .filter((p) => !filtroSite.dataset.valor || p.site === filtroSite.dataset.valor)
      .filter((p) => !filtroLoja.dataset.valor || p.loja === filtroLoja.dataset.valor)
      .filter((p) => situacao === 'todos' || p.ativo === (situacao === 'ativos'))
      .sort((a, b) => b.atualizadoEm - a.atualizadoEm);
  }

  function miniatura(p, grande = false) {
    const classe = `mkt-miniatura${grande ? ' mkt-miniatura-grande' : ''}`;
    if (p.imagem) return el('span', { class: classe }, el('img', { src: p.imagem, alt: '', width: grande ? 64 : 40, height: grande ? 64 : 40 }));
    return el('span', { class: classe }, criarIcone('i-imagem'), el('span', { class: 'visualmente-oculto' }, 'Sem imagem'));
  }

  function etiquetaEstado(estado) {
    const [severidade, icone] = SEVERIDADE_ESTADO[estado];
    return el('span', { class: `estado ${severidade}` }, criarIcone(icone), ROTULOS_ESTADO[estado]);
  }

  function textoConferencia(p) {
    const nome = p.loja === 'AMAZON' ? 'Tag' : 'Etiqueta';
    return p.conferido ? `${nome} ${p.identificador} conferida no link` : `${nome} não conferida: link curto`;
  }

  function renderizarProdutos() {
    const lista = filtrados();
    const total = produtos.filter((p) => new Set(sitesVisiveis().map((s) => s.nome)).has(p.site)).length;
    const filtrado = Boolean(busca.value.trim() || filtroSite.dataset.valor || filtroLoja.dataset.valor || (filtroSituacao.dataset.valor || 'ativos') !== 'ativos');
    botaoLimpar.hidden = !filtrado;
    vista.querySelector('[data-mkt-resumo]').textContent = `${total} ${total === 1 ? 'produto' : 'produtos'}`;
    // Ação indisponível por permissão (issue #60, 02_DESIGN §5.3): aria-disabled, que continua no Tab para o
    // leitor de tela ler o motivo ao focar, e o motivo numa linha própria da barra (.motivo-acao), ligado por
    // aria-describedby; clique, Enter e Espaço não fazem nada. Como o ap-botao com motivo e o ap-motivo-acao.
    const podeCriar = pode('marketplace.produtos.criar');
    if (podeCriar) {
      botaoNovo.removeAttribute('aria-disabled');
      botaoNovo.removeAttribute('aria-describedby');
    } else {
      botaoNovo.setAttribute('aria-disabled', 'true');
      botaoNovo.setAttribute('aria-describedby', 'mkt-motivo-novo');
    }
    vista.querySelector('[data-mkt-motivo-novo]').replaceChildren(...(podeCriar ? [] : [criarIcone('i-info'), el('b', {}, 'Indisponível: '), 'só o administrador cadastra produtos.']));
    const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    pagina = Math.min(pagina, paginas);
    const inicio = (pagina - 1) * POR_PAGINA;
    const daPagina = lista.slice(inicio, inicio + POR_PAGINA);
    resultado.textContent = lista.length ? `${lista.length} ${lista.length === 1 ? 'produto encontrado' : 'produtos encontrados'}` : '';
    semResultado.hidden = Boolean(lista.length);
    tabela.hidden = !lista.length;
    corpoTabela.replaceChildren(...daPagina.map((p) => {
      const acoes = [];
      if (p.ativo && pode('marketplace.produtos.editar'))
        acoes.push(el('button', { type: 'button', class: 'botao secundario compacto', 'data-mkt-editar': p.id, 'aria-label': `Editar ${p.nome}` }, 'Editar'));
      if (p.ativo && pode('marketplace.produtos.desativar'))
        acoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-mkt-desativar': p.id, 'aria-label': `Desativar ${p.nome}` }, 'Desativar'));
      if (!p.ativo) acoes.push(el('span', { class: 'mkt-metadados' }, `Desativado em ${p.desativadoEm.toLocaleDateString('pt-BR')}`));
      const novo = p.id === produtoNovo;
      return el('tr', { class: [p.ativo ? '' : 'mkt-inativo', novo ? 'item-novo' : ''].filter(Boolean).join(' ') },
        el('th', { scope: 'row' }, el('div', { class: 'mkt-produto' }, miniatura(p),
          el('div', { class: 'mkt-produto-texto' },
            novo
              ? el('span', {}, el('button', { type: 'button', class: 'mkt-nome', 'data-mkt-ver': p.id }, p.nome), el('span', { class: 'etiqueta-neutra' }, 'Novo'))
              : el('button', { type: 'button', class: 'mkt-nome', 'data-mkt-ver': p.id }, p.nome),
            el('span', { class: 'mkt-metadados' }, hostDe(p.urlProduto))))),
        el('td', { 'data-rotulo': 'Loja e site' }, NOMES_LOJA[p.loja], el('span', { class: 'mkt-metadados mkt-bloco' }, curto(p.site))),
        el('td', { 'data-rotulo': 'Link de afiliado' }, etiquetaEstado(p.estadoLink), el('span', { class: 'mkt-metadados mkt-bloco' }, textoConferencia(p))),
        el('td', { 'data-rotulo': 'Preço' }, p.preco
          ? [formatarPreco(p.preco.centavos), el('span', { class: 'mkt-metadados mkt-bloco' }, `em ${formatarData(p.preco.em)}, ${p.preco.fonte}`)]
          : el('span', { class: 'mkt-sem-preco' }, 'Sem preço')),
        el('td', { class: 'mkt-acoes' }, el('div', { class: 'mkt-acoes-linha' }, acoes)));
    }));
    vista.querySelector('[data-mkt-paginacao-resumo]').textContent = lista.length ? `${inicio + 1} a ${inicio + daPagina.length} de ${lista.length}` : '';
    const botoes = [];
    if (paginas > 1) {
      botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-mkt-pagina': pagina - 1, 'aria-label': 'Página anterior', ...(pagina === 1 ? { 'aria-disabled': 'true' } : {}) }, criarIcone('i-esquerda'), 'Anterior'));
      for (let numero = 1; numero <= paginas; numero++) botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-mkt-pagina': numero, 'aria-label': `Página ${numero}`, ...(numero === pagina ? { 'aria-current': 'page' } : {}) }, String(numero)));
      botoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-mkt-pagina': pagina + 1, 'aria-label': 'Próxima página', ...(pagina === paginas ? { 'aria-disabled': 'true' } : {}) }, 'Próxima', criarIcone('i-direita')));
    }
    vista.querySelector('[data-mkt-paginacao]').replaceChildren(...botoes);
  }

  let temporizadorBusca = 0;
  busca.addEventListener('input', () => {
    window.clearTimeout(temporizadorBusca);
    temporizadorBusca = window.setTimeout(() => { pagina = 1; renderizarProdutos(); }, 300);
  });
  for (const filtro of [filtroSite, filtroLoja, filtroSituacao]) filtro.addEventListener('selecao', () => { pagina = 1; renderizarProdutos(); });
  botaoLimpar.addEventListener('click', () => {
    busca.value = '';
    filtroSite.selecao.definir('');
    filtroLoja.selecao.definir('');
    filtroSituacao.selecao.definir('ativos');
    pagina = 1;
    renderizarProdutos();
    busca.focus();
  });
  vista.querySelector('[data-mkt-paginacao]').addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-mkt-pagina]');
    if (!botao || botao.getAttribute('aria-disabled') === 'true') return;
    pagina = Number(botao.dataset.mktPagina);
    renderizarProdutos();
    vista.querySelector(`[data-mkt-pagina="${pagina}"][aria-current="page"]`)?.focus();
  });
  corpoTabela.addEventListener('click', (evento) => {
    const ver = evento.target.closest('[data-mkt-ver]');
    const editar = evento.target.closest('[data-mkt-editar]');
    const desativar = evento.target.closest('[data-mkt-desativar]');
    if (ver) abrirDetalhe(ver.dataset.mktVer, ver);
    else if (editar) abrirFormulario(editar.dataset.mktEditar, editar);
    else if (desativar) pedirDesativacao(desativar.dataset.mktDesativar, desativar);
  });
  botaoNovo.addEventListener('click', () => {
    if (botaoNovo.getAttribute('aria-disabled') === 'true') return;
    abrirFormulario(null, botaoNovo);
  });
  vista.querySelector('[data-mkt-novo-vazio]').addEventListener('click', (evento) => abrirFormulario(null, evento.currentTarget));

  /* ===== Detalhe e histórico do link (todos os papéis) ===== */
  const dialogoDetalhe = document.querySelector('#dialogo-produto-detalhe');
  function abrirDetalhe(id, origem) {
    const p = produtos.find((item) => item.id === id);
    if (!p) return;
    dialogoDetalhe.querySelector('#titulo-produto-detalhe').textContent = p.nome;
    dialogoDetalhe.querySelector('#descricao-produto-detalhe').textContent = `${curto(p.site)}, ${NOMES_LOJA[p.loja]}`;
    const linha = (termo, ...valor) => el('div', {}, el('dt', {}, termo), el('dd', {}, valor));
    const corpo = [
      el('div', { class: 'mkt-detalhe-topo' }, miniatura(p, true), etiquetaEstado(p.estadoLink)),
      el('dl', { class: 'mkt-detalhe' },
        linha('Programa', NOMES_PROGRAMA[p.loja]),
        linha('Página do produto', el('a', { href: p.urlProduto, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${hostDe(p.urlProduto)} (abre em nova aba)` }, hostDe(p.urlProduto), criarIcone('i-externo'))),
        linha('Link de afiliado', el('code', { class: 'mkt-link' }, p.linkAfiliado), el('span', { class: 'mkt-metadados mkt-bloco' }, p.origem === 'MONTADO' ? 'Montado pelo Apollo com o identificador do site.' : 'Colado da ferramenta da loja e conferido pelo Apollo.')),
        linha('Identificador', textoConferencia(p)),
        linha('Preço', p.preco ? `${formatarPreco(p.preco.centavos)}, em ${formatarData(p.preco.em)}, ${p.preco.fonte}` : 'Sem preço'),
        linha('Situação', p.ativo ? 'Ativo' : `Desativado em ${formatarMomento(p.desativadoEm)}`)),
      el('h4', { class: 'mkt-titulo-historico' }, 'Histórico do link'),
      el('ol', { class: 'mkt-historico', role: 'list' }, p.historico.map((h) =>
        el('li', {},
          el('p', { class: 'mkt-historico-cabecalho' }, el('strong', {}, `Versão ${h.versao}`), ` ${formatarMomento(h.quando)}, ${h.quem}`),
          el('code', { class: 'mkt-link' }, h.link),
          el('p', { class: 'mkt-metadados' }, `${ROTULOS_ESTADO[h.estado]}. ${h.motivo}`)))),
    ];
    if (!pode('marketplace.produtos.editar')) corpo.push(el('p', { class: 'nota' }, 'Só o administrador altera este produto e o link de afiliado.'));
    dialogoDetalhe.querySelector('[data-mkt-detalhe]').replaceChildren(...corpo);
    abrirDialogo(dialogoDetalhe, origem);
  }

  /* ===== Desativar (confirmação destrutiva) ===== */
  function pedirDesativacao(id, origem) {
    const p = produtos.find((item) => item.id === id);
    if (!p || !pode('marketplace.produtos.desativar')) return;
    abrirConfirmacao({
      titulo: 'Desativar produto?',
      descricao: `“${p.nome}” sai da lista de ativos e o link passa a desativado. Nada é apagado: o produto e o histórico do link ficam guardados.`,
      rotulo: 'Desativar',
      executar: () => {
        p.ativo = false;
        p.estadoLink = 'DESATIVADO';
        p.desativadoEm = new Date();
        p.atualizadoEm = new Date();
        p.historico.unshift({ versao: p.historico[0].versao + 1, link: p.linkAfiliado, estado: 'DESATIVADO', motivo: 'Produto desativado', quem: 'Alex Moura', quando: new Date() });
        renderizarProdutos();
        // O botão de origem sai da lista de ativos: o foco vai para o título da tela.
        vista.querySelector('h3').focus();
        mostrarToast({ tipo: 'sucesso', titulo: 'Produto desativado', texto: `${p.nome} saiu da lista de ativos. Veja em Situação: Desativados.`, grupo: 'marketplace' });
      },
    }, origem);
  }

  /* ===== Formulário do produto (só ADMIN) ===== */
  const dialogoProduto = document.querySelector('#dialogo-produto');
  const formulario = dialogoProduto.querySelector('form');
  const campos = {
    site: dialogoProduto.querySelector('#mkt-produto-site'),
    nome: dialogoProduto.querySelector('#mkt-nome'),
    url: dialogoProduto.querySelector('#mkt-url'),
    link: dialogoProduto.querySelector('#mkt-link'),
    motivo: dialogoProduto.querySelector('#mkt-motivo'),
    imagem: dialogoProduto.querySelector('#mkt-imagem'),
    valor: dialogoProduto.querySelector('#mkt-preco-valor'),
    data: dialogoProduto.querySelector('#mkt-preco-data'),
    fonte: dialogoProduto.querySelector('#mkt-preco-fonte'),
  };
  const erros = {
    site: dialogoProduto.querySelector('#mkt-erro-site'),
    nome: dialogoProduto.querySelector('#mkt-erro-nome'),
    url: dialogoProduto.querySelector('#mkt-erro-url'),
    link: dialogoProduto.querySelector('#mkt-erro-link'),
    motivo: dialogoProduto.querySelector('#mkt-erro-motivo'),
    imagem: dialogoProduto.querySelector('#mkt-erro-imagem'),
    valor: dialogoProduto.querySelector('#mkt-erro-preco-valor'),
    data: dialogoProduto.querySelector('#mkt-erro-preco-data'),
    fonte: dialogoProduto.querySelector('#mkt-erro-preco-fonte'),
  };
  // O campo que recebe o foco e o aria-invalid; no site, o gatilho da seleção.
  const alvoCampo = (nome) => (nome === 'site' ? campos.site.querySelector('.selecao-gatilho') : campos[nome]);
  const resumoErros = dialogoProduto.querySelector('#mkt-erros-produto');
  const campoMotivo = dialogoProduto.querySelector('[data-mkt-campo-motivo]');
  const previaLink = dialogoProduto.querySelector('#mkt-previa-link');
  const previaImagem = dialogoProduto.querySelector('[data-mkt-previa-imagem]');
  const botaoRemoverImagem = dialogoProduto.querySelector('[data-mkt-remover-imagem]');
  const botaoSalvar = dialogoProduto.querySelector('[data-mkt-salvar]');
  const botaoAbrirDeNovo = dialogoProduto.querySelector('[data-mkt-abrir-de-novo]');
  let editando = null;
  let imagemAtual = null;
  // Edição concorrente (como o atualizadoEm do painel): a leitura em que a edição se baseia. Se o produto
  // mudou depois, a gravação recebe 409 e "Salvar" vira "Abrir de novo".
  let lidoEm = null;
  let conflitoProduto = false;
  // Demonstração: a outra pessoa grava uma vez por edição aberta na lista (controle "Ao salvar a edição do produto").
  let outraPessoaJaGravou = false;
  const MENSAGEM_CONCORRENCIA_PRODUTO = 'Outra pessoa alterou este produto depois que você abriu a edição. Abra o produto de novo e refaça a alteração.';

  function mostrarConflitoProduto(ativo) {
    conflitoProduto = ativo;
    botaoSalvar.hidden = ativo;
    botaoAbrirDeNovo.hidden = !ativo;
  }

  const lojaAtual = () => formulario.querySelector('input[name="mkt-loja"]:checked').value;
  const identificadorDoSite = () => PROGRAMAS.get(campos.site.dataset.valor)?.[lojaAtual()] ?? null;

  function limparErros() {
    for (const nome of Object.keys(erros)) limparErroCampo(alvoCampo(nome), erros[nome]);
    resumoErros.hidden = true;
  }

  function mostrarPreviaImagem() {
    previaImagem.replaceChildren(...(imagemAtual
      ? [el('img', { src: imagemAtual, alt: 'Prévia da imagem escolhida', width: 64, height: 64 })]
      : [criarIcone('i-imagem'), el('span', { class: 'visualmente-oculto' }, 'Sem imagem')]));
    botaoRemoverImagem.hidden = !imagemAtual;
  }

  function atualizarAjudas() {
    const loja = lojaAtual();
    dialogoProduto.querySelector('#mkt-ajuda-url').textContent = loja === 'AMAZON'
      ? 'Página do produto em amazon.com.br, com /dp/ e o código do produto no endereço.'
      : 'Página do produto em mercadolivre.com.br.';
    dialogoProduto.querySelector('[data-mkt-rotulo-link]').textContent = loja === 'AMAZON' ? 'Link de afiliado (opcional)' : 'Link de afiliado';
    dialogoProduto.querySelector('#mkt-ajuda-link').textContent = loja === 'AMAZON'
      ? 'Vazio: o Apollo monta o link no formato oficial da Amazon Associados, com a tag do site. Para usar o link do SiteStripe, cole aqui.'
      : 'Cole o link do Gerador de links do Mercado Livre: mercadolivre.com/sec/, meli.la ou mercadolivre.com.br com a etiqueta do site.';
    const resolvido = resolverLink({ loja, urlProduto: campos.url.value, linkAfiliado: campos.link.value, identificador: identificadorDoSite() });
    previaLink.replaceChildren(...(resolvido.ok
      ? [`Link que o Apollo vai usar${resolvido.conferido ? '' : ', sem conferência do identificador (link curto)'}: `, el('code', { class: 'mkt-link' }, resolvido.link)]
      : []));
    const trocou = Boolean(editando && resolvido.ok && resolvido.link !== editando.linkAfiliado);
    campoMotivo.hidden = !trocou;
  }

  function abrirFormulario(id, origem) {
    const p = id ? produtos.find((item) => item.id === id) : null;
    if (p ? !pode('marketplace.produtos.editar') || !p.ativo : !pode('marketplace.produtos.criar')) return;
    outraPessoaJaGravou = false;
    preencherFormulario(p);
    abrirDialogo(dialogoProduto, origem);
    (p ? campos.nome : campos.site.querySelector('.selecao-gatilho')).focus();
  }

  // Preenche o formulário com o produto (ou vazio, no cadastro). Também serve ao "Abrir de novo", com o
  // diálogo já aberto: os campos passam a mostrar o que está gravado agora.
  function preencherFormulario(p) {
    editando = p;
    lidoEm = p ? p.atualizadoEm.getTime() : null;
    mostrarConflitoProduto(false);
    limparErros();
    formulario.reset();
    dialogoProduto.querySelector('#titulo-produto').textContent = p ? `Editar ${p.nome}` : 'Novo produto';
    dialogoProduto.querySelector('[data-mkt-salvar]').textContent = p ? 'Salvar' : 'Cadastrar';
    campos.site.selecao.definir(p ? p.site : '');
    campos.site.querySelector('.selecao-gatilho').disabled = Boolean(p);
    for (const opcao of formulario.querySelectorAll('input[name="mkt-loja"]')) {
      opcao.checked = opcao.value === (p ? p.loja : 'AMAZON');
      opcao.disabled = Boolean(p);
    }
    dialogoProduto.querySelector('[data-mkt-ajuda-loja-fixa]').hidden = !p;
    campos.nome.value = p?.nome ?? '';
    campos.url.value = p?.urlProduto ?? '';
    campos.link.value = p && p.origem === 'COLADO' ? p.linkAfiliado : '';
    campos.motivo.value = '';
    campos.valor.value = p?.preco ? (p.preco.centavos / 100).toFixed(2).replace('.', ',') : '';
    campos.data.value = p?.preco?.em ?? '';
    campos.fonte.value = p?.preco?.fonte ?? '';
    campos.data.max = hojeEmBrasilia();
    imagemAtual = p?.imagem ?? null;
    mostrarPreviaImagem();
    atualizarAjudas();
  }

  // Demonstração do que outra pessoa grava entre abrir a edição e salvar (Helena Brito, administradora).
  function simularOutraPessoa(p) {
    const simulacao = document.querySelector('input[name="mkt-simular-produto"]:checked')?.value ?? 'normal';
    if (simulacao === 'normal' || outraPessoaJaGravou) return;
    outraPessoaJaGravou = true;
    const agora = new Date();
    if (simulacao === 'desativou') {
      p.ativo = false;
      p.estadoLink = 'DESATIVADO';
      p.desativadoEm = agora;
      p.historico.unshift({ versao: p.historico[0].versao + 1, link: p.linkAfiliado, estado: 'DESATIVADO', motivo: 'Produto desativado', quem: 'Helena Brito', quando: agora });
    } else {
      p.preco = { centavos: (p.preco?.centavos ?? 8990) + 1000, em: hojeEmBrasilia(), fonte: p.loja === 'AMAZON' ? 'Página do produto na Amazon' : 'Página do produto no Mercado Livre' };
    }
    p.atualizadoEm = agora;
  }

  formulario.addEventListener('input', (evento) => {
    const nome = Object.keys(campos).find((chave) => campos[chave] === evento.target);
    if (nome) limparErroCampo(alvoCampo(nome), erros[nome]);
    if (['valor', 'data', 'fonte'].includes(nome)) for (const outro of ['valor', 'data', 'fonte']) limparErroCampo(campos[outro], erros[outro]);
    atualizarAjudas();
  });
  formulario.addEventListener('change', atualizarAjudas);
  campos.site.addEventListener('selecao', () => {
    limparErroCampo(alvoCampo('site'), erros.site);
    atualizarAjudas();
  });

  campos.imagem.addEventListener('change', () => {
    limparErroCampo(campos.imagem, erros.imagem);
    const arquivo = campos.imagem.files?.[0];
    if (!arquivo) return;
    if (!TIPOS_IMAGEM.includes(arquivo.type)) {
      mostrarErroCampo(campos.imagem, erros.imagem, 'Use uma imagem PNG, JPEG ou WebP.');
      campos.imagem.value = '';
      return;
    }
    if (arquivo.size > LIMITE_IMAGEM) {
      mostrarErroCampo(campos.imagem, erros.imagem, 'Use uma imagem de até 1 MB.');
      campos.imagem.value = '';
      return;
    }
    const leitor = new FileReader();
    leitor.addEventListener('load', () => { imagemAtual = leitor.result; mostrarPreviaImagem(); });
    leitor.readAsDataURL(arquivo);
  });
  botaoRemoverImagem.addEventListener('click', () => {
    imagemAtual = null;
    campos.imagem.value = '';
    dialogoProduto.alterado = true;
    mostrarPreviaImagem();
    campos.imagem.focus();
  });

  function validarFormulario() {
    const loja = lojaAtual();
    const achados = {};
    if (!campos.site.dataset.valor) achados.site = 'Escolha o site.';
    const nome = motivoNome(campos.nome.value);
    if (nome) achados.nome = nome;
    const link = resolverLink({ loja, urlProduto: campos.url.value, linkAfiliado: campos.link.value, identificador: identificadorDoSite() });
    if (!link.ok && link.campo === 'site') {
      // Sem site (ou sem programa), a URL é conferida mesmo assim: todos os erros aparecem de uma vez.
      achados.site ??= link.motivo;
      const url = motivoUrlProduto(loja, campos.url.value);
      if (url) achados.url = url;
    } else if (!link.ok) achados[link.campo] = link.motivo;
    const deOutroProduto = link.ok && editando
      ? motivoLinkDeOutroProduto({ loja, urlAnterior: editando.urlProduto, urlNova: campos.url.value, origem: link.origem, linkMantido: link.link === editando.linkAfiliado })
      : null;
    if (deOutroProduto) achados.link = deOutroProduto;
    if (link.ok && editando && link.link !== editando.linkAfiliado) {
      const motivo = motivoTroca(campos.motivo.value);
      if (motivo) achados.motivo = motivo;
    }
    const algumPreco = [campos.valor, campos.data, campos.fonte].some((campo) => campo.value.trim());
    if (algumPreco) {
      const valor = motivoValorPreco(lerPrecoEmCentavos(campos.valor.value));
      const data = motivoDataPreco(campos.data.value);
      const fonte = motivoFontePreco(campos.fonte.value);
      if (valor) achados.valor = valor;
      if (data) achados.data = data;
      if (fonte) achados.fonte = fonte;
    }
    // Duplicado pela chave do produto (ASIN ou código MLB), como o índice único do banco.
    const chave = link.ok ? chaveProduto(loja, campos.url.value) : null;
    const duplicado = chave && produtos.some((p) => p.ativo && p !== editando && p.site === campos.site.dataset.valor && p.loja === loja && chaveProduto(p.loja, p.urlProduto) === chave);
    if (duplicado) achados.url = 'Este produto já está ativo neste site com a mesma loja (o mesmo código do produto, mesmo com outra URL).';
    return { achados, link };
  }

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    // Depois do 409, Enter num campo não reenvia a leitura antiga: a ação é "Abrir de novo".
    if (conflitoProduto) return;
    const botao = evento.submitter ?? botaoSalvar;
    if (estaOcupado(botao)) return;
    limparErros();
    const { achados, link } = validarFormulario();
    const nomes = Object.keys(achados);
    if (nomes.length) {
      for (const nome of nomes) mostrarErroCampo(alvoCampo(nome), erros[nome], achados[nome]);
      mostrarResumo(resumoErros, `Erro: corrija ${nomes.length === 1 ? 'o campo marcado' : `os ${nomes.length} campos marcados`}. Nada foi salvo.`);
      alvoCampo(['site', 'nome', 'url', 'link', 'motivo', 'imagem', 'valor', 'data', 'fonte'].find((nome) => achados[nome])).focus();
      return;
    }
    marcarOcupado(botao);
    await espera(700);
    liberar(botao);
    if (editando) {
      simularOutraPessoa(editando);
      // Leitura antiga, como a API: produto desativado nesse meio tempo recusa a edição; editado, CONFLITO.
      // A faixa diz o motivo, a lista é lida de novo e "Salvar" vira "Abrir de novo", com o foco.
      if (editando.atualizadoEm.getTime() !== lidoEm) {
        const motivo = editando.ativo ? MENSAGEM_CONCORRENCIA_PRODUTO : 'Produto desativado não pode ser editado.';
        mostrarResumo(resumoErros, `Erro: ${motivo} Nada foi salvo.`);
        mostrarConflitoProduto(true);
        renderizarProdutos();
        botaoAbrirDeNovo.focus();
        return;
      }
    }
    const preco = campos.valor.value.trim()
      ? { centavos: lerPrecoEmCentavos(campos.valor.value), em: campos.data.value, fonte: campos.fonte.value.trim() }
      : null;
    const dados = { nome: campos.nome.value.trim(), urlProduto: campos.url.value.trim(), linkAfiliado: link.link, origem: link.origem, conferido: link.conferido, identificador: identificadorDoSite(), preco, imagem: imagemAtual, atualizadoEm: new Date() };
    let alvo;
    let toast;
    if (editando) {
      const trocou = link.link !== editando.linkAfiliado;
      if (trocou) editando.historico.unshift({ versao: editando.historico[0].versao + 1, link: link.link, estado: editando.estadoLink, motivo: campos.motivo.value.trim(), quem: 'Alex Moura', quando: new Date() });
      Object.assign(editando, dados);
      alvo = editando;
      toast = { titulo: trocou ? 'Link de afiliado trocado' : 'Produto atualizado', texto: trocou ? 'O link anterior ficou no histórico do produto, com o motivo.' : `${alvo.nome} foi atualizado.` };
    } else {
      alvo = produto(`novo-${Date.now()}`, { site: campos.site.dataset.valor, loja: lojaAtual(), ...dados });
      produtos.push(alvo);
      produtoNovo = alvo.id;
      pagina = 1;
      // O aviso diz o que foi criado (§8.3): o nome do produto e como o link ficou.
      toast = { titulo: 'Produto cadastrado', texto: link.origem === 'MONTADO' ? `${alvo.nome}: link de afiliado montado com a tag ${alvo.identificador}.` : `${alvo.nome}: link de afiliado conferido e guardado.` };
    }
    dialogoProduto.alterado = false;
    dialogoProduto.close('salvo');
    renderizarProdutos();
    const botaoProduto = corpoTabela.querySelector(`[data-mkt-ver="${alvo.id}"]`);
    if (botaoProduto) botaoProduto.focus();
    else vista.querySelector('h3').focus();
    mostrarToast({ tipo: 'sucesso', ...toast, grupo: 'marketplace' });
  });

  // "Abrir de novo": lê o produto atual e reabre a edição com ele (o que a outra pessoa gravou aparece
  // nos campos). Desativado nesse meio tempo: o diálogo fecha com o aviso e o foco vai para o título.
  botaoAbrirDeNovo.addEventListener('click', async () => {
    if (!editando || estaOcupado(botaoAbrirDeNovo)) return;
    marcarOcupado(botaoAbrirDeNovo);
    await espera(400);
    liberar(botaoAbrirDeNovo);
    const atual = produtos.find((item) => item.id === editando.id);
    if (!atual?.ativo) {
      mostrarConflitoProduto(false);
      dialogoProduto.alterado = false;
      dialogoProduto.close('cancelar');
      renderizarProdutos();
      vista.querySelector('h3').focus();
      mostrarToast({ tipo: 'info', titulo: 'Produto desativado', texto: `${editando.nome} foi desativado por outra pessoa. Nada foi salvo.`, grupo: 'marketplace' });
      return;
    }
    preencherFormulario(atual);
    dialogoProduto.alterado = false;
    campos.nome.focus();
  });

  /* ===== Tela interna: Programas de afiliado ===== */
  const vistaProgramas = document.querySelector('#vista-marketplace-programas');
  const corpoProgramas = vistaProgramas.querySelector('[data-mkt-programas]');
  const dialogoProgramas = document.querySelector('#dialogo-programas');
  const formularioProgramas = dialogoProgramas.querySelector('form');
  const campoTag = dialogoProgramas.querySelector('#mkt-tag-amazon');
  const campoEtiqueta = dialogoProgramas.querySelector('#mkt-etiqueta-ml');
  const erroTag = dialogoProgramas.querySelector('#mkt-erro-tag');
  const erroEtiqueta = dialogoProgramas.querySelector('#mkt-erro-etiqueta');
  const resumoProgramas = dialogoProgramas.querySelector('#mkt-erros-programas');
  const botaoSalvarProgramas = dialogoProgramas.querySelector('[data-mkt-programas-salvar]');
  const botaoAbrirProgramasDeNovo = dialogoProgramas.querySelector('[data-mkt-programas-abrir-de-novo]');
  let siteEditado = null;
  // Edição concorrente, como o atualizadoEm do painel: quando os programas de cada site foram gravados.
  const programasGravadosEm = new Map(SITES.map((site) => [site.nome, 0]));
  let programasLidosEm = 0;
  let conflitoProgramas = false;
  let outraPessoaJaGravouProgramas = false;
  // Demonstração: sites que saíram do acesso da pessoa (controle "Ao salvar os programas"); voltam ao trocar o controle ou o papel.
  const sitesSemAcesso = new Set();
  const MENSAGEM_CONCORRENCIA_PROGRAMAS = 'Outra pessoa alterou os programas deste site depois que você abriu a edição. Abra os programas de novo e refaça a alteração.';

  const valorPrograma = (valor) => (valor ? el('code', {}, valor) : el('span', { class: 'mkt-sem-preco' }, 'Não usa'));
  const sitesDosProgramas = () => sitesVisiveis().filter((site) => !sitesSemAcesso.has(site.nome));

  function mostrarConflitoProgramas(ativo) {
    conflitoProgramas = ativo;
    botaoSalvarProgramas.hidden = ativo;
    botaoAbrirProgramasDeNovo.hidden = !ativo;
  }

  function limparErrosProgramas() {
    limparErroCampo(campoTag, erroTag);
    limparErroCampo(campoEtiqueta, erroEtiqueta);
    resumoProgramas.hidden = true;
  }

  // Preenche o diálogo com os programas gravados agora; também serve ao "Abrir de novo".
  function preencherProgramas() {
    const programas = PROGRAMAS.get(siteEditado);
    programasLidosEm = programasGravadosEm.get(siteEditado);
    mostrarConflitoProgramas(false);
    formularioProgramas.reset();
    limparErrosProgramas();
    campoTag.value = programas.AMAZON ?? '';
    campoEtiqueta.value = programas.MERCADO_LIVRE ?? '';
  }

  // Demonstração do que outra pessoa grava entre abrir a edição e salvar (Helena Brito troca a tag da Amazon).
  function simularOutraPessoaProgramas() {
    const simulacao = document.querySelector('input[name="mkt-simular-programas"]:checked')?.value ?? 'normal';
    if (simulacao === 'normal' || outraPessoaJaGravouProgramas) return;
    outraPessoaJaGravouProgramas = true;
    const atuais = PROGRAMAS.get(siteEditado);
    PROGRAMAS.set(siteEditado, { ...atuais, AMAZON: `${normalizarBusca(curto(siteEditado)).replace(/[^a-z0-9]/g, '')}-21` });
    programasGravadosEm.set(siteEditado, Date.now());
    if (simulacao === 'sem-acesso') sitesSemAcesso.add(siteEditado);
  }

  function renderizarProgramas() {
    corpoProgramas.replaceChildren(...sitesDosProgramas().map((site) => {
      const programas = PROGRAMAS.get(site.nome);
      return el('tr', {},
        el('th', { scope: 'row' }, site.curto),
        el('td', { 'data-rotulo': 'Amazon Associados' }, valorPrograma(programas.AMAZON)),
        el('td', { 'data-rotulo': 'Mercado Livre' }, valorPrograma(programas.MERCADO_LIVRE)),
        el('td', { class: 'mkt-acoes' }, pode('marketplace.produtos.programas.editar')
          ? el('button', { type: 'button', class: 'botao secundario compacto', 'data-mkt-programas-editar': site.nome, 'aria-label': `Editar programas de ${site.curto}` }, 'Editar')
          : null));
    }));
  }

  corpoProgramas.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-mkt-programas-editar]');
    if (!botao || !pode('marketplace.produtos.programas.editar')) return;
    siteEditado = botao.dataset.mktProgramasEditar;
    outraPessoaJaGravouProgramas = false;
    dialogoProgramas.querySelector('#titulo-programas').textContent = `Programas de afiliado de ${curto(siteEditado)}`;
    preencherProgramas();
    abrirDialogo(dialogoProgramas, botao);
    campoTag.focus();
  });
  campoTag.addEventListener('input', () => limparErroCampo(campoTag, erroTag));
  campoEtiqueta.addEventListener('input', () => limparErroCampo(campoEtiqueta, erroEtiqueta));

  formularioProgramas.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    // Depois do 409, Enter num campo não reenvia a leitura antiga: a ação é "Abrir de novo".
    if (conflitoProgramas) return;
    const botao = evento.submitter ?? botaoSalvarProgramas;
    if (estaOcupado(botao)) return;
    limparErrosProgramas();
    const motivoTag = motivoIdentificador('AMAZON', campoTag.value);
    const motivoEtiqueta = motivoIdentificador('MERCADO_LIVRE', campoEtiqueta.value);
    if (motivoTag) mostrarErroCampo(campoTag, erroTag, motivoTag);
    if (motivoEtiqueta) mostrarErroCampo(campoEtiqueta, erroEtiqueta, motivoEtiqueta);
    if (motivoTag || motivoEtiqueta) {
      // Como o painel: a faixa acima do formulário conta os campos marcados.
      mostrarResumo(resumoProgramas, `Erro: corrija ${motivoTag && motivoEtiqueta ? 'os 2 campos marcados' : 'o campo marcado'}. Nada foi salvo.`);
      (motivoTag ? campoTag : campoEtiqueta).focus();
      return;
    }
    marcarOcupado(botao);
    await espera(700);
    liberar(botao);
    // Leitura antiga, como a API (409): a faixa diz o motivo e "Salvar" vira "Abrir de novo", com o foco.
    simularOutraPessoaProgramas();
    if (programasGravadosEm.get(siteEditado) !== programasLidosEm) {
      mostrarResumo(resumoProgramas, `Erro: ${MENSAGEM_CONCORRENCIA_PROGRAMAS} Nada foi salvo.`);
      mostrarConflitoProgramas(true);
      botaoAbrirProgramasDeNovo.focus();
      return;
    }
    const novos = {
      AMAZON: normalizarIdentificador('AMAZON', campoTag.value) || null,
      MERCADO_LIVRE: normalizarIdentificador('MERCADO_LIVRE', campoEtiqueta.value) || null,
    };
    const anteriores = PROGRAMAS.get(siteEditado);
    if (novos.AMAZON !== anteriores.AMAZON || novos.MERCADO_LIVRE !== anteriores.MERCADO_LIVRE) programasGravadosEm.set(siteEditado, Date.now());
    PROGRAMAS.set(siteEditado, novos);
    dialogoProgramas.alterado = false;
    dialogoProgramas.close('salvo');
    renderizarProgramas();
    corpoProgramas.querySelector(`[data-mkt-programas-editar="${CSS.escape(siteEditado)}"]`)?.focus();
    mostrarToast({ tipo: 'sucesso', titulo: 'Programas salvos', texto: `Os próximos produtos de ${curto(siteEditado)} usam estes identificadores; os já cadastrados mantêm o link até serem editados.`, grupo: 'marketplace' });
  });

  // "Abrir de novo": lê os programas de novo e reabre a edição com os valores atuais. Se o site já não
  // aparece na leitura, o diálogo fecha com o aviso e o foco vai para o título, como no painel.
  botaoAbrirProgramasDeNovo.addEventListener('click', async () => {
    if (!siteEditado || estaOcupado(botaoAbrirProgramasDeNovo)) return;
    marcarOcupado(botaoAbrirProgramasDeNovo);
    await espera(400);
    liberar(botaoAbrirProgramasDeNovo);
    renderizarProgramas();
    if (!sitesDosProgramas().some((site) => site.nome === siteEditado)) {
      mostrarConflitoProgramas(false);
      dialogoProgramas.alterado = false;
      dialogoProgramas.close('cancelar');
      vistaProgramas.querySelector('h3').focus();
      mostrarToast({ tipo: 'info', titulo: 'Site indisponível', texto: 'Este site não está mais disponível para você. Nada foi salvo.', grupo: 'marketplace' });
      return;
    }
    preencherProgramas();
    dialogoProgramas.alterado = false;
    campoTag.focus();
  });
  // O site volta ao acesso ao trocar a simulação.
  for (const opcao of document.querySelectorAll('input[name="mkt-simular-programas"]')) {
    opcao.addEventListener('change', () => {
      sitesSemAcesso.clear();
      renderizarProgramas();
    });
  }

  /* ===== Navegação e troca de papel ===== */
  const irOriginal = irParaVista;
  irParaVista = function (nome, opcoes) {
    if (nome === 'marketplace-produtos') renderizarProdutos();
    if (nome === 'marketplace-programas') renderizarProgramas();
    irOriginal(nome, opcoes);
  };
  for (const opcao of document.querySelectorAll('input[name="papel"]')) {
    opcao.addEventListener('change', () => {
      sitesSemAcesso.clear();
      renderizarProdutos();
      renderizarProgramas();
    });
  }
  // As chaves novas entraram depois do primeiro aplicarPapel: aplica de novo para o menu e as faixas.
  aplicarPapel();
  renderizarProdutos();
  renderizarProgramas();
})();
