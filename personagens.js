/*
 * Mídia › Personagens (issue #57). Mesmo comportamento das telas do painel
 * (aplicacoes/web/src/app/paginas/midia/personagens e personagens/personagem) e as mesmas opções
 * fechadas e mensagens do contrato (bibliotecas/contratos/src/lib/personagem.ts). Demonstração: nada é
 * enviado nem salvo fora desta página, e as gerações são simuladas, como os provedores falsos.
 * Usa el, criarIcone, mostrarToast, abrirConfirmacao, marcarOcupado, liberar, estaOcupado, SITES,
 * PERMISSOES, TRILHAS, ROTAS_PREVISTAS, MENU_DA_VISTA, REQUISITO_VISTA, estadosTela, aplicarPapel e
 * irParaVista de identidade.js.
 */
(function () {
  /* ===== Ícones no sprite (Lucide "user-round", "star" e "sparkles"; o "volume-2" já é o i-volume do reprodutor) ===== */
  document.querySelector('.sprite-icones')?.insertAdjacentHTML(
    'beforeend',
    '<symbol id="i-personagem" viewBox="0 0 24 24"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></symbol>' +
      '<symbol id="i-estrela" viewBox="0 0 24 24"><path d="M11.5 2.3a.5.5 0 0 1 1 0l2.3 4.7a2.1 2.1 0 0 0 1.6 1.2l5.2.7a.5.5 0 0 1 .3.9l-3.8 3.7a2.1 2.1 0 0 0-.6 1.9l.9 5.1a.5.5 0 0 1-.8.6l-4.6-2.4a2.1 2.1 0 0 0-2 0L6.4 21a.5.5 0 0 1-.8-.6l.9-5.1a2.1 2.1 0 0 0-.6-1.9L2.2 9.8a.5.5 0 0 1 .3-.9l5.1-.7a2.1 2.1 0 0 0 1.6-1.2z"/></symbol>' +
      '<symbol id="i-gerar" viewBox="0 0 24 24"><path d="M9.9 15.5a2 2 0 0 0-1.4-1.4l-6.1-1.6a.5.5 0 0 1 0-1l6.1-1.6a2 2 0 0 0 1.4-1.4l1.6-6.1a.5.5 0 0 1 1 0l1.6 6.1a2 2 0 0 0 1.4 1.4l6.1 1.6a.5.5 0 0 1 0 1l-6.1 1.6a2 2 0 0 0-1.4 1.4l-1.6 6.1a.5.5 0 0 1-1 0z"/><path d="M20 3v4M22 5h-4M4 17v2M5 18H3"/></symbol>',
  );

  /* ===== Permissões, trilha e rotas: mesmas chaves do painel (acesso.ts) ===== */
  const ACOES_EDICAO = ['midia.personagens.criar', 'midia.personagens.editar', 'midia.personagens.arquivar', 'midia.personagens.gerar'];
  for (const papelDemo of ['admin', 'editor', 'revisor']) PERMISSOES[papelDemo].add('midia.personagens');
  for (const acao of ACOES_EDICAO) {
    PERMISSOES.admin.add(acao);
    PERMISSOES.editor.add(acao);
  }
  TRILHAS['midia-personagens'] = [{ texto: 'Mídia' }, { texto: 'Personagens' }];
  TRILHAS['midia-personagem'] = [{ texto: 'Mídia' }, { texto: 'Personagens', vista: 'midia-personagens' }, { texto: 'Personagem' }];
  ROTAS_PREVISTAS['midia-personagens'] = '/midia/personagens';
  ROTAS_PREVISTAS['midia-personagem'] = '/midia/personagens/:id';
  MENU_DA_VISTA['midia-personagem'] = 'midia-personagens';
  REQUISITO_VISTA['midia-personagens'] = 'midia.personagens';
  REQUISITO_VISTA['midia-personagem'] = 'midia.personagens';

  const pode = (acao) => PERMISSOES[papel].has(acao);
  const sitesVisiveis = () => (papel === 'admin' ? SITES : SITES.slice(0, 2));
  const dolar = (valor) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const espera = (ms) => new Promise((resolver) => window.setTimeout(resolver, ms));

  /* ===== Opções fechadas do contrato (personagem.ts) ===== */
  const o = (valor, rotulo) => ({ valor, rotulo });
  const OPCOES = {
    papel: [o('APRESENTADOR', 'Apresentador do vídeo')],
    situacao: [o('RASCUNHO', 'Rascunho'), o('ATIVO', 'Ativo, pronto para o vídeo')],
    faixaIdade: [o('DE_20_A_29', '20 a 29 anos'), o('DE_30_A_39', '30 a 39 anos'), o('DE_40_A_49', '40 a 49 anos'), o('DE_50_A_59', '50 a 59 anos'), o('DE_60_EM_DIANTE', '60 anos ou mais')],
    genero: [o('FEMININO', 'Feminino'), o('MASCULINO', 'Masculino'), o('ANDROGINO', 'Andrógino')],
    tomPele: [o('MUITO_CLARA', 'Muito clara'), o('CLARA', 'Clara'), o('MEDIA', 'Média'), o('MORENA', 'Morena'), o('ESCURA', 'Escura'), o('MUITO_ESCURA', 'Muito escura')],
    corOlhos: [o('CASTANHO_ESCURO', 'Castanho escuro'), o('CASTANHO_CLARO', 'Castanho claro'), o('MEL', 'Mel'), o('VERDE', 'Verde'), o('AZUL', 'Azul'), o('CINZA', 'Cinza')],
    cor: [o('PRETO', 'Preto'), o('CASTANHO_ESCURO', 'Castanho escuro'), o('CASTANHO_CLARO', 'Castanho claro'), o('LOIRO', 'Loiro'), o('RUIVO', 'Ruivo'), o('GRISALHO', 'Grisalho'), o('BRANCO', 'Branco')],
    comprimento: [o('RASPADO', 'Raspado'), o('CURTO', 'Curto'), o('MEDIO', 'Médio, até os ombros'), o('LONGO', 'Longo')],
    tipo: [o('LISO', 'Liso'), o('ONDULADO', 'Ondulado'), o('CACHEADO', 'Cacheado'), o('CRESPO', 'Crespo')],
    porte: [o('MAGRO', 'Magro'), o('ATLETICO', 'Atlético'), o('MEDIO', 'Médio'), o('ROBUSTO', 'Robusto')],
    altura: [o('BAIXA', 'Baixa'), o('MEDIA', 'Média'), o('ALTA', 'Alta')],
    oculos: [o('NENHUM', 'Sem óculos'), o('GRAU_DISCRETO', 'Óculos de grau, armação discreta'), o('GRAU_MARCANTE', 'Óculos de grau, armação marcante')],
    expressao: [o('SORRISO_LEVE', 'Sorriso leve'), o('SIMPATICA', 'Simpática e acolhedora'), o('SERIA_CONFIANTE', 'Séria e confiante'), o('ENTUSIASMADA', 'Entusiasmada'), o('TRANQUILA', 'Tranquila')],
    estilo: [o('CASUAL', 'Casual'), o('CASUAL_ARRUMADO', 'Casual arrumado'), o('SOCIAL', 'Social'), o('ESPORTIVO', 'Esportivo'), o('UNIFORME', 'Uniforme de trabalho')],
    vozId: [o('falsa-grave', 'Voz de teste grave: Tom grave, só para testar a escolha.'), o('falsa-media', 'Voz de teste média: Tom médio, só para testar a escolha.'), o('falsa-aguda', 'Voz de teste aguda: Tom agudo, só para testar a escolha.')],
    velocidade: [o('0.8', 'Mais devagar (0,8x)'), o('0.9', 'Um pouco devagar (0,9x)'), o('1', 'Normal (1x)'), o('1.1', 'Um pouco rápida (1,1x)'), o('1.2', 'Mais rápida (1,2x)')],
  };
  const JEITOS = [o('FRASES_CURTAS', 'Frases curtas'), o('INFORMAL', 'Informal'), o('FORMAL', 'Formal'), o('TECNICO', 'Técnico'), o('DIDATICO', 'Didático'), o('BEM_HUMORADO', 'Bem-humorado'), o('ENTUSIASMADO', 'Entusiasmado'), o('CALMO', 'Calmo')];
  const MAXIMO_JEITOS = 3;
  const ROTULOS_SITUACAO = { RASCUNHO: 'Rascunho', ATIVO: 'Ativo', ARQUIVADO: 'Arquivado' };
  // Ativo em sucesso; rascunho e arquivado em neutro (a etiqueta sem cor), como no painel.
  const SEVERIDADE_SITUACAO = { ATIVO: 'sucesso', RASCUNHO: '', ARQUIVADO: '' };
  const MODELOS_TEXTO = [
    { id: 'claude-sonnet-5-5', nome: 'Claude Sonnet 5.5', descricao: 'O mesmo modelo do artigo: bom roteiro com custo baixo.', custo: 0.153388, padrao: true },
    { id: 'claude-opus-5-5', nome: 'Claude Opus 5.5', descricao: 'O mais capaz: roteiro mais cuidadoso, pelo dobro do custo.', custo: 0.306776, padrao: false },
    { id: 'claude-haiku-5-5', nome: 'Claude Haiku 5.5', descricao: 'O mais barato e rápido, com texto mais simples.', custo: 0.007669, padrao: false },
  ];
  const MODELOS_IMAGEM = [
    { id: 'black-forest-labs/flux-1.1-pro-ultra', nome: 'FLUX 1.1 Pro Ultra (raw)', descricao: 'Fotografia mais realista, com aparência natural e menos processada.', custo: 0.06, padrao: true },
    { id: 'black-forest-labs/flux-1.1-pro', nome: 'FLUX 1.1 Pro', descricao: 'Boa fotografia, com menos detalhe que o Ultra.', custo: 0.04, padrao: false },
    { id: 'black-forest-labs/flux-krea-dev', nome: 'FLUX Krea Dev', descricao: 'O mais barato, com aparência menos fotográfica.', custo: 0.025, padrao: false },
  ];
  const NEGACAO = /(^|[^\p{L}])(no|not|without|never|none|sem|não|nao|nunca|nenhum|nenhuma)(?=$|[^\p{L}])/iu;
  const motivoNegacao = (valor) => {
    const achado = NEGACAO.exec(valor);
    return achado ? `Descreva só o que aparece, em frases afirmativas: tire "${achado[2]}". O modelo de imagem desenha o que for citado, mesmo numa negação.` : null;
  };

  /* ===== Abas, exemplos e opções prontas (issue #124): os mesmos textos do painel (textos-personagem.ts) ===== */
  const ABAS = [
    ['identidade', 'Identidade'], ['aparencia', 'Aparência'], ['roupa', 'Roupa'], ['voz', 'Voz'],
    ['personalidade', 'Personalidade'], ['descricao', 'Descrição e retrato'], ['historico', 'Histórico'],
  ];
  const ABA_DO_CAMPO = {
    nome: 'identidade', siteId: 'identidade', papel: 'identidade', situacao: 'identidade', sotaque: 'identidade',
    faixaIdade: 'aparencia', genero: 'aparencia', tomPele: 'aparencia', tracosRosto: 'aparencia', corOlhos: 'aparencia',
    cor: 'aparencia', comprimento: 'aparencia', tipo: 'aparencia', penteado: 'aparencia', barbaOuMaquiagem: 'aparencia',
    porte: 'aparencia', altura: 'aparencia', oculos: 'aparencia', detalhesVisiveis: 'aparencia', expressao: 'aparencia',
    pecas: 'roupa', cores: 'roupa', estilo: 'roupa', acessorios: 'roupa', ambientePreferido: 'roupa',
    vozId: 'voz', velocidade: 'voz',
    tom: 'personalidade', jeitoFalar: 'personalidade', gestos: 'personalidade', restricoes: 'personalidade',
    descricaoVisual: 'descricao', descricaoRoupa: 'descricao', resumoPersonalidade: 'descricao', retrato: 'descricao',
  };
  const SEM_PESSOA_REAL = 'nome ou semelhança de pessoa real, celebridade ou personagem conhecido';
  const SEM_MARCA = 'marca, logotipo ou estampa com letras';
  const SO_POSITIVO = 'negação ("sem", "não", "nunca"): o modelo de imagem desenha o que for citado';
  const ex = (exemplos, evite = []) => ({ exemplos, evite });
  const EXEMPLOS = {
    nome: ex(['Marina', 'Seu Zé da Oficina'], [SEM_PESSOA_REAL]),
    siteId: ex(['O site onde o personagem apresenta os vídeos. Cada site tem os seus personagens.']),
    situacao: ex(['Rascunho enquanto ajusta; Ativo quando tiver retrato, descrição visual e resumo prontos.']),
    sotaque: ex(['paulista', 'mineiro', 'nordestino'], ['imitação de pessoa real ou caricatura']),
    faixaIdade: ex(['A idade que a pessoa aparenta na imagem, por exemplo 30 a 39 anos.'], [SEM_PESSOA_REAL]),
    genero: ex(['Como a pessoa se apresenta na imagem e na voz.']),
    tomPele: ex(['O tom da pele na fotografia, por exemplo Morena.']),
    corOlhos: ex(['A cor que aparece no retrato de perto, por exemplo Mel.']),
    cor: ex(['Castanho escuro; Grisalho para quem aparenta mais de 50 anos.']),
    comprimento: ex(['Médio, até os ombros.']),
    tipo: ex(['Ondulado.']),
    penteado: ex(['preso num rabo baixo', 'solto, repartido ao lado'], [SO_POSITIVO]),
    tracosRosto: ex(['rosto oval, sobrancelhas marcadas', 'maxilar quadrado, nariz reto'], [SEM_PESSOA_REAL, SO_POSITIVO]),
    barbaOuMaquiagem: ex(['barba curta bem aparada', 'maquiagem leve', 'rosto barbeado'], [SO_POSITIVO]),
    porte: ex(['Médio.']),
    altura: ex(['Média.']),
    oculos: ex(['Óculos de grau, armação discreta.']),
    expressao: ex(['Sorriso leve: a expressão do retrato e de quando fala para a câmera.']),
    detalhesVisiveis: ex(['sardas leves no nariz', 'pinta pequena na bochecha esquerda'], ['tatuagem com letras ou símbolo de marca', SO_POSITIVO]),
    pecas: ex(['camisa polo lisa e calça chino', 'macacão de trabalho liso com bolsos'], [SEM_MARCA, SO_POSITIVO]),
    cores: ex(['azul-marinho e branco', 'verde-oliva e bege'], ['cor de marca ou de time', SO_POSITIVO]),
    estilo: ex(['Casual arrumado: o tom geral da roupa; as peças e as cores dizem o resto.']),
    acessorios: ex(['relógio de pulso simples', 'brincos pequenos de argola'], [SEM_MARCA]),
    ambientePreferido: ex(['oficina limpa e iluminada', 'cozinha clara com bancada de madeira'], [SEM_MARCA, 'lugar real reconhecível, como uma loja ou um prédio famoso']),
    vozId: ex(['Ouça a prévia antes de escolher: a voz fica fixa no personagem.'], ['voz parecida com a de pessoa real']),
    velocidade: ex(['Normal (1x) para a maioria; um pouco devagar para explicações técnicas.']),
    tom: ex(['Calma e didática, explica sem pressa.', 'Animada e próxima, conversa como um amigo.'], ['imitar o jeito de pessoa real', 'opinião política ou religiosa']),
    jeitoFalar: ex(['Frases curtas e Didático, para explicar passo a passo.']),
    gestos: ex(['aponta para o item com a mão aberta', 'acena com a cabeça ao concluir cada ideia'], ['gesto ofensivo ou de sentido duplo']),
    restricoes: ex(['Nunca fala de preço sem fonte.', 'Nunca promete resultado nem garantia.'], ['regra que contradiz o artigo ou a fonte']),
    descricaoVisual: ex(
      ['Em inglês, por enquanto: Realistic photograph of a woman in her thirties with olive brown skin and natural texture, hazel eyes, long wavy dark brown hair in a low ponytail and a gentle smile.'],
      ['a roupa ou o lugar: eles têm campo próprio', SEM_PESSOA_REAL, SO_POSITIVO]),
    descricaoRoupa: ex(['Em inglês, por enquanto: A navy blue polo shirt and light blue jeans in plain fabrics, with a simple wristwatch.'], [SEM_MARCA, SO_POSITIVO]),
    resumoPersonalidade: ex(
      ['Marina fala para a câmera de forma próxima e confiável, em frases curtas e didáticas, com sotaque paulista. Nunca fala de preço sem fonte.'],
      ['fato sobre o produto ou o artigo: o roteiro tira os fatos da fonte']),
  };
  // Conjunto pronto de roupa: preenche as peças e o estilo de uma vez.
  const ROUPAS_PRONTAS = [
    { rotulo: 'Casual', valor: 'camiseta de algodão liso e calça jeans', estilo: 'CASUAL' },
    { rotulo: 'Casual arrumado', valor: 'camisa polo lisa e calça chino', estilo: 'CASUAL_ARRUMADO' },
    { rotulo: 'Social', valor: 'camisa social lisa, blazer e calça de alfaiataria', estilo: 'SOCIAL' },
    { rotulo: 'Esportivo', valor: 'camiseta esportiva lisa e calça de moletom', estilo: 'ESPORTIVO' },
    { rotulo: 'Uniforme de trabalho', valor: 'macacão de trabalho liso com bolsos', estilo: 'UNIFORME' },
  ];
  const pronta = (valor) => ({ rotulo: valor, valor });
  const PRONTAS = {
    pecas: ROUPAS_PRONTAS,
    sotaque: ['paulista', 'carioca', 'mineiro', 'nordestino', 'gaúcho'].map(pronta),
    penteado: ['preso num rabo baixo', 'solto, repartido ao lado', 'coque alto'].map(pronta),
    barbaOuMaquiagem: ['barba curta bem aparada', 'rosto barbeado', 'maquiagem leve'].map(pronta),
    cores: ['azul-marinho e branco', 'cinza e preto', 'verde-oliva e bege', 'bordô e cinza-claro', 'azul-claro e caqui'].map(pronta),
    acessorios: ['relógio de pulso simples', 'brincos pequenos de argola', 'pulseira fina'].map(pronta),
    tom: ['Calma e didática, explica sem pressa.', 'Animada e próxima, conversa como um amigo.', 'Séria e confiável, vai direto ao ponto.', 'Bem-humorada e leve, com respeito a quem assiste.'].map(pronta),
    gestos: ['aponta para o item com a mão aberta', 'gesticula pouco, mãos na altura da cintura', 'acena com a cabeça ao concluir cada ideia'].map(pronta),
    restricoes: ['Nunca fala de preço sem fonte.', 'Nunca promete resultado nem garantia.'].map(pronta),
  };
  const TEXTOS = {
    papel: 'Apresentador do vídeo, falando para a câmera. É o único papel por enquanto.',
    roupa: 'Trocar a roupa não cria versão nova do personagem: a identidade continua a mesma. A descrição da roupa (aba Descrição e retrato) é o que vai para o retrato.',
    ambiente: 'Hoje o ambiente fica guardado para o vídeo com o apresentador na tela, que ainda não existe: não entra no retrato (fundo neutro) nem na descrição.',
    usaDescricao: 'Usa as características das abas Identidade, Aparência, Roupa, Voz e Personalidade. Escreve a descrição visual (só a pessoa, sem roupa nem lugar), a descrição da roupa e o resumo de personalidade e voz.',
    usaRetrato: 'Usa a descrição visual e a descrição da roupa como estão nos campos desta aba, mais o enquadramento fixo: meio corpo, de frente, fundo cinza claro e luz natural. Não usa o resumo de personalidade nem o ambiente.',
    usaResumo: 'O roteiro do vídeo usa este resumo para escrever a narração no jeito do personagem.',
  };
  const ROTULO_ABA = Object.fromEntries(ABAS);
  const juntarComE = (itens) => (itens.length <= 1 ? itens[0] ?? '' : `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`);

  /* Campos do formulário por aba: [campo, rótulo, tipo, opções ou limite, largo, ajuda]. Mesma ordem e textos do painel. */
  const SECOES = [
    ['identidade', 'Identidade', null, [
      ['nome', 'Nome', 'texto', 60], ['siteId', 'Site', 'site'], ['papel', 'Papel no vídeo', 'papel'], ['situacao', 'Situação', 'selecao'],
      ['idioma', 'Idioma', 'fixo'], ['sotaque', 'Sotaque, região (opcional)', 'texto', 60],
    ]],
    ['aparencia', 'Aparência', 'Tudo escolhido por você. A pessoa é inventada: nada de foto nem semelhança de pessoa real.', [
      ['faixaIdade', 'Idade aparente', 'selecao'], ['genero', 'Gênero de apresentação', 'selecao'], ['tomPele', 'Tom de pele', 'selecao'],
      ['corOlhos', 'Cor dos olhos', 'selecao'], ['cor', 'Cor do cabelo', 'selecao'], ['comprimento', 'Comprimento do cabelo', 'selecao'],
      ['tipo', 'Tipo do cabelo', 'selecao'], ['penteado', 'Penteado (opcional)', 'texto', 120], ['tracosRosto', 'Traços do rosto (opcional)', 'texto', 200],
      ['barbaOuMaquiagem', 'Barba ou maquiagem (opcional)', 'texto', 160], ['porte', 'Porte físico', 'selecao'], ['altura', 'Altura aparente', 'selecao'],
      ['oculos', 'Óculos', 'selecao'], ['expressao', 'Expressão padrão', 'selecao'], ['detalhesVisiveis', 'Outros detalhes visíveis (opcional)', 'texto', 200, true],
    ]],
    ['roupa', 'Roupa padrão e ambiente', TEXTOS.roupa, [
      ['pecas', 'Peças da roupa', 'texto', 200, true], ['estilo', 'Estilo da roupa', 'selecao'], ['cores', 'Cores da roupa', 'texto', 120, true],
      ['acessorios', 'Acessórios (opcional)', 'texto', 160, true], ['ambientePreferido', 'Ambiente preferido onde grava (opcional)', 'texto', 200, true, TEXTOS.ambiente],
    ]],
  ];
  const OBRIGATORIOS_TEXTO = { nome: 'Nome: escreva pelo menos 2 caracteres.', pecas: 'Peças da roupa: preencha este campo.', cores: 'Cores da roupa: preencha este campo.', tom: 'Personalidade e tom: preencha este campo.' };
  const SELECOES = ['siteId', 'faixaIdade', 'genero', 'tomPele', 'corOlhos', 'cor', 'comprimento', 'tipo', 'porte', 'altura', 'oculos', 'expressao', 'estilo', 'vozId'];
  const ROTULO_DE = Object.fromEntries(SECOES.flatMap(([, , , campos]) => campos.map(([c, r]) => [c, r.replace(/ \(opcional\)$/, '')])));
  ROTULO_DE.vozId = 'Voz';

  /* ===== Dados de demonstração ===== */
  const OFICINA = SITES[0];
  const horasAtras = (horas) => new Date(Date.now() - horas * 3_600_000);
  const base = {
    papel: 'APRESENTADOR', idioma: 'pt-BR', sotaque: 'paulista', faixaIdade: 'DE_30_A_39', genero: 'FEMININO', tomPele: 'MORENA', tracosRosto: 'rosto oval, sobrancelhas marcadas',
    corOlhos: 'MEL', cor: 'CASTANHO_ESCURO', comprimento: 'LONGO', tipo: 'ONDULADO', penteado: 'preso num rabo baixo', barbaOuMaquiagem: 'maquiagem leve',
    porte: 'MEDIO', altura: 'MEDIA', oculos: 'NENHUM', detalhesVisiveis: '', expressao: 'SORRISO_LEVE',
    pecas: 'camisa polo e calça jeans', cores: 'azul marinho e azul claro', estilo: 'CASUAL_ARRUMADO', acessorios: 'relógio de pulso simples', ambientePreferido: 'oficina limpa e iluminada',
    vozId: 'falsa-media', velocidade: '1', tom: 'Próxima e confiável, explica sem pressa.', jeitoFalar: ['FRASES_CURTAS', 'DIDATICO'], gestos: 'aponta para o item com a mão aberta', restricoes: 'Nunca fala de preço sem fonte.',
    descricaoVisual: 'Realistic photograph of a woman in her thirties with olive brown skin, hazel eyes and long wavy dark brown hair tied in a low ponytail, light natural makeup and a gentle smile.',
    descricaoRoupa: 'A navy blue polo shirt and light blue jeans in plain fabrics, with a simple wristwatch.',
    resumoPersonalidade: 'Marina apresenta os vídeos falando para a câmera, próxima e confiável. Usa frases curtas e didáticas, com sotaque paulista e ritmo normal. Aponta para o item com a mão aberta. Nunca fala de preço sem fonte.',
  };
  const personagens = [
    { id: 'marina', siteId: OFICINA.nome, nome: 'Marina', situacao: 'ATIVO', padrao: true, versao: 3, retrato: true, atualizadoEm: horasAtras(3), atualizadoPor: 'Alex Moura', dados: { ...base },
      versoes: [
        { versao: 3, origem: 'edição', quando: horasAtras(3), quem: 'Alex Moura', mudancas: ['Voz'] },
        { versao: 2, origem: 'edição', quando: horasAtras(30), quem: 'Alex Moura', mudancas: ['Aparência', 'Descrição visual', 'Retrato de referência'] },
        { versao: 1, origem: 'criação', quando: horasAtras(50), quem: 'Alex Moura', mudancas: [] },
      ] },
    { id: 'rafael', siteId: OFICINA.nome, nome: 'Rafael', situacao: 'RASCUNHO', padrao: false, versao: 1, retrato: false, atualizadoEm: horasAtras(6), atualizadoPor: 'Alex Moura',
      dados: { ...base, genero: 'MASCULINO', tomPele: 'ESCURA', corOlhos: 'CASTANHO_ESCURO', cor: 'PRETO', comprimento: 'CURTO', tipo: 'CRESPO', penteado: '', barbaOuMaquiagem: 'barba curta bem aparada', porte: 'ATLETICO', altura: 'ALTA', oculos: 'GRAU_DISCRETO', estilo: 'UNIFORME', pecas: 'macacão de mecânico', cores: 'cinza', vozId: 'falsa-grave', velocidade: '0.9', descricaoVisual: '', descricaoRoupa: '', resumoPersonalidade: '' },
      versoes: [{ versao: 1, origem: 'criação', quando: horasAtras(6), quem: 'Alex Moura', mudancas: [] }] },
    { id: 'cris', siteId: SITES[1].nome, nome: 'Cris', situacao: 'ARQUIVADO', padrao: false, versao: 2, retrato: true, atualizadoEm: horasAtras(80), atualizadoPor: 'Alex Moura', dados: { ...base, nome: 'Cris' },
      versoes: [{ versao: 2, origem: 'edição', quando: horasAtras(80), quem: 'Alex Moura', mudancas: ['Personalidade'] }, { versao: 1, origem: 'criação', quando: horasAtras(90), quem: 'Alex Moura', mudancas: [] }] },
  ];

  const retrato = (tem, grande = false, rotulo = 'Sem retrato', atributos = {}) =>
    el('span', { class: `per-retrato${grande ? ' per-retrato-grande' : ''}`, ...atributos }, criarIcone('i-personagem'), rotulo === null ? null : el('span', { class: 'visualmente-oculto' }, tem ? 'Retrato de referência (demonstração)' : rotulo));
  // Textos que mudam com a permissão (S13 da revisão 1 do PR #114): o revisor não confere nem edita.
  const ORIENTACAO_EDITAR = 'Escolha cada característica do apresentador. O Claude escreve a descrição visual e o resumo de personalidade e voz a partir delas; você confere e edita antes de salvar.';
  const ORIENTACAO_LER = 'Características do apresentador escolhidas pela equipe. A descrição visual e o resumo de personalidade e voz foram escritos a partir delas e conferidos por quem edita.';
  // A geração que passa das consultas da tela sem terminar (M6 da revisão 1 do PR #114), com "Atualizar".
  const TEXTO_DEMORA = 'a geração demorou mais que o esperado. Ela ainda pode terminar: atualize para ver o andamento.';
  // O mesmo pedido feito de novo acompanha o que já existe, sem cobrar de novo (N2 da revisão 2 do PR #114).
  const TEXTO_REAPROVEITADA = 'Este pedido já estava em andamento: acompanhando, sem nova cobrança.';
  // Lista de vozes vazia: REPLICATE_VOZ inválida no servidor (N3 da revisão 2 do PR #114).
  const TEXTO_SEM_VOZES = 'nenhuma voz disponível: a configuração da voz no servidor precisa de ajuste.';
  // Pedido diferente com outro em andamento: a mensagem do 409 diz o que fazer e o prazo (N1 da revisão 2 do PR #114).
  const TEXTO_CONFLITO = {
    descricao: 'Já há uma descrição sendo gerada para este personagem. Para acompanhá-la, peça de novo com os mesmos dados. Para pedir outra, espere que termine: em até 52 minutos o pedido anterior termina ou é encerrado.',
    retrato: 'Já há retratos sendo gerados para este personagem. Para acompanhá-los, peça de novo com os mesmos dados. Para pedir outros, espere que terminem: em até 52 minutos o pedido anterior termina ou é encerrado.',
    voz: 'Já há uma prévia da voz sendo gerada para este personagem. Para acompanhá-la, peça de novo com os mesmos dados. Para pedir outra, espere que termine: em até 52 minutos o pedido anterior termina ou é encerrado.',
  };
  const modoGeracao = () => document.querySelector('input[name="per-simular-geracao"]:checked')?.value ?? 'pronta';
  const vozesVazias = () => document.querySelector('input[name="per-simular-vozes"]:checked')?.value === 'vazia';

  /* ===== Lista ===== */
  const vista = document.querySelector('#vista-midia-personagens');
  const corpo = vista.querySelector('#per-tabela-personagens tbody');
  const tabela = vista.querySelector('#per-tabela-personagens');
  const filtroSite = vista.querySelector('#per-filtro-site');
  const filtroSituacao = vista.querySelector('#per-filtro-situacao');
  const botaoLimpar = vista.querySelector('[data-per-limpar]');
  const vazio = vista.querySelector('[data-per-vazio]');
  const botaoNovo = vista.querySelector('[data-per-novo]');

  function renderizarLista() {
    const visiveis = new Set(sitesVisiveis().map((s) => s.nome));
    filtroSite.replaceChildren(el('option', { value: '' }, 'Todos'), ...sitesVisiveis().map((s) => el('option', { value: s.nome, selected: filtroSite.dataset.valor === s.nome }, s.nome)));
    const situacao = filtroSituacao.value;
    const lista = personagens
      .filter((p) => visiveis.has(p.siteId))
      .filter((p) => !filtroSite.value || p.siteId === filtroSite.value)
      .filter((p) => situacao === 'TODAS' || p.situacao === situacao)
      .sort((a, b) => Number(b.padrao) - Number(a.padrao) || a.nome.localeCompare(b.nome, 'pt-BR'));
    botaoLimpar.hidden = !(filtroSite.value || situacao !== 'TODAS');
    vista.querySelector('[data-per-resumo]').textContent = `${lista.length} ${lista.length === 1 ? 'personagem' : 'personagens'}`;
    // "Novo personagem" indisponível para o revisor: aria-disabled, que continua no Tab, e o motivo numa linha própria.
    const podeCriar = pode('midia.personagens.criar');
    if (podeCriar) {
      botaoNovo.removeAttribute('aria-disabled');
      botaoNovo.removeAttribute('aria-describedby');
    } else {
      botaoNovo.setAttribute('aria-disabled', 'true');
      botaoNovo.setAttribute('aria-describedby', 'per-motivo-novo');
    }
    vista.querySelector('#per-motivo-novo').replaceChildren(...(podeCriar ? [] : [criarIcone('i-info'), el('b', {}, 'Indisponível: '), 'só editor e administrador criam personagens.']));
    vazio.hidden = Boolean(lista.length);
    tabela.hidden = !lista.length;
    corpo.replaceChildren(...lista.map((p) => {
      const acoes = [];
      if (p.situacao === 'ATIVO' && !p.padrao && pode('midia.personagens.editar'))
        acoes.push(el('button', { type: 'button', class: 'botao secundario compacto', 'data-per-padrao': p.id, 'aria-label': `Marcar ${p.nome} como padrão do site` }, 'Marcar como padrão'));
      if (p.situacao !== 'ARQUIVADO' && pode('midia.personagens.arquivar'))
        acoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-per-arquivar': p.id, 'aria-label': `Arquivar ${p.nome}` }, 'Arquivar'));
      if (p.situacao === 'ARQUIVADO' && pode('midia.personagens.arquivar'))
        acoes.push(el('button', { type: 'button', class: 'botao terciario compacto', 'data-per-reativar': p.id, 'aria-label': `Reativar ${p.nome}` }, 'Reativar'));
      return el('tr', { class: p.situacao === 'ARQUIVADO' ? 'per-inativo' : '' },
        el('th', { scope: 'row' }, el('div', { class: 'per-personagem' }, retrato(p.retrato),
          el('div', { class: 'per-personagem-texto' },
            el('a', { class: 'per-nome', href: '#vista-midia-personagem', 'data-per-ver': p.id }, p.nome),
            p.padrao ? el('span', { class: 'estado sucesso' }, criarIcone('i-estrela'), 'Padrão do site') : null))),
        el('td', { 'data-rotulo': 'Site' }, p.siteId),
        el('td', { 'data-rotulo': 'Situação' }, el('span', { class: `estado ${SEVERIDADE_SITUACAO[p.situacao]}`.trim() }, ROTULOS_SITUACAO[p.situacao])),
        el('td', { 'data-rotulo': 'Versão' }, `v${p.versao}`, el('span', { class: 'per-metadados' }, `, ${p.atualizadoPor}`)),
        el('td', { class: 'per-acoes' }, el('div', { class: 'per-acoes-linha' }, acoes)));
    }));
  }

  filtroSite.addEventListener('change', () => { filtroSite.dataset.valor = filtroSite.value; renderizarLista(); });
  filtroSituacao.addEventListener('change', renderizarLista);
  botaoLimpar.addEventListener('click', () => {
    filtroSite.value = '';
    filtroSite.dataset.valor = '';
    filtroSituacao.value = 'TODAS';
    renderizarLista();
    filtroSite.focus();
  });
  botaoNovo.addEventListener('click', () => {
    if (botaoNovo.getAttribute('aria-disabled') === 'true') return;
    abrirPersonagem(null);
  });
  corpo.addEventListener('click', (evento) => {
    const alvo = evento.target.closest('[data-per-ver], [data-per-padrao], [data-per-arquivar], [data-per-reativar]');
    if (!alvo) return;
    evento.preventDefault();
    if (alvo.dataset.perVer) return abrirPersonagem(alvo.dataset.perVer);
    const p = personagens.find((x) => x.id === (alvo.dataset.perPadrao || alvo.dataset.perArquivar || alvo.dataset.perReativar));
    if (alvo.dataset.perPadrao) {
      for (const outro of personagens) if (outro.siteId === p.siteId) outro.padrao = false;
      p.padrao = true;
      renderizarLista();
      mostrarToast({ tipo: 'sucesso', titulo: 'Personagem padrão do site', texto: `${p.nome} vem marcado no vídeo de ${p.siteId}.` });
      vista.querySelector(`[data-per-ver="${p.id}"]`)?.focus();
    } else if (alvo.dataset.perArquivar) {
      abrirConfirmacao({
        titulo: 'Arquivar personagem?',
        descricao: `“${p.nome}” sai da escolha do vídeo.${p.padrao ? ' Ele deixa de ser o padrão do site.' : ''} Nada é apagado: as versões e o retrato ficam guardados, e dá para reativar depois.`,
        rotulo: 'Arquivar',
        executar: async () => {
          await espera(400);
          p.situacao = 'ARQUIVADO';
          p.padrao = false;
          renderizarLista();
          mostrarToast({ tipo: 'sucesso', titulo: 'Personagem arquivado', texto: `${p.nome} saiu da escolha do vídeo. Veja em Situação: Arquivados.` });
        },
      }, alvo);
    } else {
      p.situacao = 'RASCUNHO';
      renderizarLista();
      mostrarToast({ tipo: 'sucesso', titulo: 'Personagem reativado', texto: `${p.nome} voltou como rascunho. Confira e ative para usar no vídeo.` });
      vista.querySelector(`[data-per-ver="${p.id}"]`)?.focus();
    }
  });

  /* ===== Tela do personagem ===== */
  const tela = document.querySelector('#vista-midia-personagem');
  const formulario = tela.querySelector('[data-per-formulario]');
  const lugarAbas = tela.querySelector('[data-per-abas]');
  const secaoHistorico = tela.querySelector('[data-per-historico]');
  let abas = null;
  let abaAtual = 'identidade';
  let editavel = false;
  let atual = null;
  let escolhido = null;
  let candidatos = 0;

  function opcoesDe(campo, valor) {
    const lista = campo === 'siteId' ? sitesVisiveis().map((s) => o(s.nome, s.nome)) : campo === 'vozId' && vozesVazias() ? [] : OPCOES[campo];
    const vazia = campo === 'papel' || campo === 'situacao' || campo === 'velocidade' ? [] : [el('option', { value: '' }, 'Escolha')];
    return [...vazia, ...lista.map((op) => el('option', { value: op.valor, selected: op.valor === valor }, op.rotulo))];
  }

  const semOpcional = (rotulo) => rotulo.replace(/ \(opcional\)$/, '');

  /**
   * Exemplo do campo (Design System: ap-exemplo-campo): botão só de ícone com dica, que abre logo
   * abaixo do rótulo o que escrever e o que não usar. aria-expanded e aria-controls; Esc fecha e
   * deixa o foco no botão. Só para quem edita.
   */
  function exemploHtml(campo, rotulo) {
    const dados = EXEMPLOS[campo];
    if (!dados || !editavel) return null;
    const id = `per-exemplo-${campo}`;
    const nome = `Exemplo do campo ${semOpcional(rotulo)}`;
    const lista = (itens) => el('ul', {}, itens.map((i) => el('li', {}, i)));
    return el('span', { class: 'exemplo-campo' },
      el('span', { class: 'com-dica' },
        el('button', { type: 'button', class: 'botao terciario so-icone compacto', 'aria-label': nome, 'aria-expanded': 'false', 'aria-controls': id, 'data-per-exemplo': '' }, criarIcone('i-info')),
        el('span', { class: 'dica', 'aria-hidden': 'true' }, nome)),
      el('div', { class: 'exemplo-campo-painel', id, hidden: true },
        el('p', { class: 'exemplo-campo-titulo' }, 'Por exemplo'), lista(dados.exemplos),
        dados.evite.length ? [el('p', { class: 'exemplo-campo-titulo' }, 'Não use'), lista(dados.evite)] : null));
  }

  /** Opções prontas (Design System: ap-opcoes-prontas): preenchem o campo e levam o foco a ele. */
  function prontasHtml(campo, rotulo) {
    const lista = PRONTAS[campo];
    if (!lista || !editavel) return null;
    return el('div', { class: 'opcoes-prontas', role: 'group', 'aria-label': `Opções prontas para ${semOpcional(rotulo)}` },
      el('span', { class: 'opcoes-prontas-titulo', 'aria-hidden': 'true' }, 'Opções prontas:'),
      lista.map((o, i) => el('button', { type: 'button', class: 'botao secundario compacto', 'data-per-pronta': campo, 'data-indice': i }, o.rotulo)));
  }

  function campoHtml([campo, rotulo, tipo, maximo, largo, ajuda], dados) {
    const id = `per-${campo}`;
    const erro = el('p', { class: 'erro-campo', id: `per-erro-${campo}`, hidden: true }, criarIcone('i-erro'), el('span'));
    if (tipo === 'fixo') return el('div', { class: 'campo per-campo' }, el('span', { class: 'rotulo-campo' }, rotulo), el('p', {}, 'Português do Brasil'));
    // Papel no vídeo com uma opção só: texto fixo, sem seleção (issue #124).
    if (tipo === 'papel') return el('div', { class: 'campo per-campo' }, el('span', { class: 'rotulo-campo' }, rotulo), el('p', {}, TEXTOS.papel));
    let controle;
    const descrito = ajuda ? { 'aria-describedby': `per-ajuda-${campo}` } : {};
    if (tipo === 'texto') controle = el('input', { id, name: campo, maxlength: maximo, autocomplete: 'off', value: dados[campo] ?? '', ...descrito });
    else if (tipo === 'area') controle = el('textarea', { id, name: campo, rows: maximo > 600 ? 5 : 2, maxlength: maximo, ...descrito }, dados[campo] ?? '');
    else controle = el('select', { id, name: campo }, opcoesDe(campo, dados[campo] ?? ''));
    return el('div', { class: `campo per-campo${largo ? ' per-campo-largo' : ''}` },
      el('div', { class: 'campo-cabecalho' }, el('label', { for: id }, rotulo), exemploHtml(campo, rotulo)),
      controle, prontasHtml(campo, rotulo), ajuda ? el('p', { class: 'nota', id: `per-ajuda-${campo}` }, ajuda) : null, erro);
  }

  /** Abas do personagem (padrão de abas da página: setas, Home e End); o Histórico só no personagem salvo. */
  function montarAbas(paineis, comHistorico) {
    const lista = el('div', { class: 'abas per-abas', role: 'tablist', 'aria-label': 'Partes do personagem' },
      ABAS.filter(([valor]) => valor !== 'historico' || comHistorico).map(([valor, rotulo]) =>
        el('button', { type: 'button', role: 'tab', id: `per-aba-${valor}`, 'aria-controls': `per-painel-${valor}`, 'aria-selected': 'false', tabindex: '-1' }, rotulo)));
    lugarAbas.replaceChildren(lista);
    for (const painel of paineis) painel.hidden = true;
    abas = prepararAbas(lista);
    // Depois de cada troca (clique ou teclado), a barra de salvar sai na aba Histórico.
    const sincronizar = () => {
      abaAtual = lista.querySelector('[aria-selected="true"]')?.id.replace('per-aba-', '') ?? 'identidade';
      tela.querySelector('[data-per-barra-salvar]').hidden = !editavel || abaAtual === 'historico';
    };
    lista.addEventListener('click', sincronizar);
    lista.addEventListener('keydown', sincronizar);
    abrirAba('identidade');
  }

  function abrirAba(valor, focar = false) {
    abas?.selecionar(`per-painel-${valor}`, focar);
    abaAtual = valor;
    tela.querySelector('[data-per-barra-salvar]').hidden = !editavel || valor === 'historico';
  }

  const painelAba = (valor, ...filhos) =>
    el('section', { class: 'per-painel', role: 'tabpanel', id: `per-painel-${valor}`, 'aria-labelledby': `per-aba-${valor}`, tabindex: '0' }, filhos);

  // A mesma opção com amostra dos "Modelos da geração" do vídeo (opcao-logotipo opcao-modelo).
  function opcaoModelo(m, grupo) {
    return el('label', { class: 'opcao-logotipo opcao-modelo' },
      el('input', { type: 'radio', name: grupo, value: m.id, checked: m.padrao }),
      el('span', { class: 'nome-logotipo nome-modelo' }, m.nome, m.padrao ? el('span', { class: 'etiqueta-neutra' }, 'Padrão') : null),
      el('span', { class: 'nota' }, m.descricao),
      el('span', { class: 'per-custo' }, `${grupo === 'per-modelo-texto' ? 'Anthropic' : 'Replicate'}, até ${dolar(m.custo)}${grupo === 'per-modelo-imagem' ? ' por retrato' : ''}`));
  }

  function renderizarPersonagem() {
    const p = atual;
    const dados = p ? { ...p.dados, nome: p.nome } : { papel: 'APRESENTADOR', situacao: 'RASCUNHO', velocidade: '1', jeitoFalar: [] };
    const situacaoForm = p ? (p.situacao === 'ARQUIVADO' ? 'RASCUNHO' : p.situacao) : 'RASCUNHO';
    const somenteLeitura = !pode(p ? 'midia.personagens.editar' : 'midia.personagens.criar') || p?.situacao === 'ARQUIVADO';
    const gerar = pode('midia.personagens.gerar') && p?.situacao !== 'ARQUIVADO';
    escolhido = null;
    candidatos = 0;
    TRILHAS['midia-personagem'][2].texto = p ? p.nome : 'Novo personagem';
    tela.querySelector('#titulo-midia-personagem').textContent = p ? p.nome : 'Novo personagem';
    tela.querySelector('[data-per-metadados]').textContent = p
      ? `${p.siteId}, ${ROTULOS_SITUACAO[p.situacao].toLowerCase()}, versão ${p.versao}${p.padrao ? ', padrão do site' : ''}. Personagem sintético.`
      : '';
    tela.querySelector('[data-per-orientacao]').textContent = somenteLeitura ? ORIENTACAO_LER : ORIENTACAO_EDITAR;
    const leitura = tela.querySelector('[data-per-somente-leitura]');
    leitura.hidden = !somenteLeitura;
    leitura.querySelector('p').replaceChildren(el('strong', {}, 'Informação: '), p?.situacao === 'ARQUIVADO'
      ? 'personagem arquivado: reative na lista de Personagens para editar.'
      : 'somente leitura. Editor e administrador editam o personagem e pedem as gerações, que têm custo de provedor.');
    editavel = !somenteLeitura;
    // A legenda de cada seção fica só para o leitor de tela: a aba já diz o nome.
    const secoes = SECOES.map(([valor, titulo, ajuda, campos]) => painelAba(valor, el('fieldset', { class: 'per-secao', disabled: somenteLeitura },
      el('legend', { class: 'visualmente-oculto' }, titulo), ajuda ? el('p', { class: 'nota' }, ajuda) : null,
      el('div', { class: 'per-campos' }, campos
        .filter(([campo]) => campo !== 'siteId' || !p)
        .map((def) => campoHtml(def, { ...dados, situacao: situacaoForm, siteId: dados.siteId ?? '' }))))));
    // Voz
    const voz = el('fieldset', { class: 'per-secao', disabled: somenteLeitura }, el('legend', { class: 'visualmente-oculto' }, 'Voz'),
      el('p', { class: 'nota' }, 'A voz fica fixa no personagem e é usada na narração dos vídeos. Lista do provedor de voz atual: Vozes de teste (provedor simulado).'),
      el('div', { class: 'per-campos' }, campoHtml(['vozId', 'Voz', 'selecao'], dados), campoHtml(['velocidade', 'Velocidade da fala', 'selecao'], dados)),
      gerar ? [
        el('div', { class: 'per-barra-geracao' },
          el('button', { type: 'button', class: 'botao secundario', 'data-per-ouvir': '' }, criarIcone('i-volume'), 'Ouvir prévia'),
          el('span', { class: 'per-custo' }, `Custo estimado: até ${dolar(0)}`)),
        el('p', { class: 'motivo-acao', id: 'per-motivo-voz' }),
        el('p', { class: 'per-andamento', role: 'status', 'data-per-andamento-voz': '' }),
        faixaDemora('voz'),
        faixaFalha('voz'),
      ] : []);
    // Personalidade
    // O exemplo do "Jeito de falar" fica fora da legenda (que dá o nome do grupo), numa linha própria.
    const exemploJeitos = exemploHtml('jeitoFalar', 'Jeito de falar');
    const jeitos = el('fieldset', { class: 'per-escolhas per-campo-largo' }, el('legend', { class: 'rotulo-campo' }, `Jeito de falar (até ${MAXIMO_JEITOS})`),
      exemploJeitos ? el('div', { class: 'campo-cabecalho per-cabecalho-escolhas' }, exemploJeitos) : null,
      JEITOS.map((j, i) => el('label', { class: 'opcao per-caixa' }, el('span', { class: 'caixa' }, el('input', { type: 'checkbox', value: j.valor, ...(i === 0 ? { id: 'per-jeitoFalar' } : {}), checked: (dados.jeitoFalar ?? []).includes(j.valor) }), criarIcone('i-check')), j.rotulo)),
      el('p', { class: 'erro-campo', id: 'per-erro-jeitoFalar', hidden: true }, criarIcone('i-erro'), el('span')));
    const personalidade = el('fieldset', { class: 'per-secao', disabled: somenteLeitura }, el('legend', { class: 'visualmente-oculto' }, 'Personalidade e jeito de falar'),
      el('div', { class: 'per-campos' }, campoHtml(['tom', 'Personalidade e tom', 'area', 300, true], dados), jeitos,
        campoHtml(['gestos', 'Gestos e linguagem corporal (opcional)', 'area', 300, true], dados),
        campoHtml(['restricoes', 'Restrições: o que nunca faz ou fala (opcional)', 'area', 500, true], dados)));
    // Descrição pelo Claude: diz o que usa (issue #124).
    const descricao = el('fieldset', { class: 'per-secao', disabled: somenteLeitura }, el('legend', {}, 'Descrição pelo Claude'),
      el('p', { class: 'nota', id: 'per-usa-descricao' }, el('strong', {}, 'O que usa:'), ` ${TEXTOS.usaDescricao}`),
      gerar ? [
        el('div', { class: 'faixa faixa-info', role: 'note' }, criarIcone('i-info'), el('div', { class: 'faixa-texto' }, el('p', {}, el('strong', {}, 'Informação: '), 'neste ambiente os provedores são simulados: nenhum modelo é chamado e nada é cobrado. As vozes são de teste.'))),
        el('fieldset', { class: 'per-escolha-modelo' }, el('legend', { class: 'rotulo-campo' }, 'Modelo do Claude'), el('p', { class: 'nota' }, 'Uma chamada, com até 37 mil tokens de entrada e 8 mil de saída.'),
          el('div', { class: 'per-opcoes-modelo' }, MODELOS_TEXTO.map((m) => opcaoModelo(m, 'per-modelo-texto')))),
        el('div', { class: 'per-barra-geracao' }, el('button', { type: 'button', class: 'botao secundario', 'data-per-gerar-descricao': '', 'aria-describedby': 'per-usa-descricao' }, criarIcone('i-gerar'), 'Gerar descrição'),
          el('span', { class: 'per-custo', 'data-per-custo-descricao': '' }, `Custo estimado: até ${dolar(MODELOS_TEXTO[0].custo)}`)),
        el('p', { class: 'per-andamento', role: 'status', 'data-per-andamento-descricao': '' }),
        faixaDemora('descricao'),
        faixaFalha('descricao'),
      ] : [],
      el('div', { class: 'per-campos' },
        campoHtml(['descricaoVisual', 'Descrição visual: só a pessoa', 'area', 1500, true], dados),
        campoHtml(['descricaoRoupa', 'Descrição da roupa', 'area', 600, true], dados),
        campoHtml(['resumoPersonalidade', 'Personalidade e voz para o roteiro', 'area', 1500, true, TEXTOS.usaResumo], dados)));
    // Retrato: diz o que usa (issue #124).
    const retratoSecao = el('fieldset', { class: 'per-secao', disabled: somenteLeitura }, el('legend', {}, 'Retrato de referência'),
      el('p', { class: 'nota', id: 'per-usa-retrato' }, el('strong', {}, 'O que usa:'), ` ${TEXTOS.usaRetrato}`),
      el('p', { class: 'nota' }, 'É o retrato que mantém o personagem igual em todas as cenas do vídeo.'),
      // O erro do retrato leva o foco para cá e é anunciado (M15 da revisão 1 do PR #114).
      el('div', { class: 'per-personagem' }, retrato(p?.retrato, true, 'Sem retrato', { id: 'per-retrato', tabindex: '-1' }), el('p', { class: 'per-metadados', 'data-per-retrato-texto': '' }, p?.retrato ? 'Retrato da versão atual.' : 'Sem retrato ainda.')),
      el('p', { class: 'erro-campo', id: 'per-erro-retrato', hidden: true }, criarIcone('i-erro'), el('span')),
      gerar ? [
        el('fieldset', { class: 'per-escolha-modelo' }, el('legend', { class: 'rotulo-campo' }, 'Modelo de imagem'), el('p', { class: 'nota' }, 'Uma imagem por retrato.'),
          el('div', { class: 'per-opcoes-modelo' }, MODELOS_IMAGEM.map((m) => opcaoModelo(m, 'per-modelo-imagem')))),
        el('div', { class: 'per-barra-geracao' },
          el('div', { class: 'campo' }, el('label', { for: 'per-quantidade' }, 'Quantidade'), el('select', { id: 'per-quantidade' }, [1, 2, 3, 4].map((n) => el('option', { value: n, selected: n === 3 }, n === 1 ? '1 retrato' : `${n} retratos`)))),
          el('button', { type: 'button', class: 'botao secundario', 'data-per-gerar-retratos': '' }, criarIcone('i-gerar'), 'Gerar retratos'),
          el('span', { class: 'per-custo', 'data-per-custo-retratos': '' }, `Custo estimado: até ${dolar(0.18)}`)),
        el('p', { class: 'motivo-acao', id: 'per-motivo-retrato' }),
        el('p', { class: 'per-andamento', role: 'status', 'data-per-andamento-retrato': '' }),
        faixaDemora('retrato'),
        faixaFalha('retrato'),
        el('div', { 'data-per-candidatos': '' }),
      ] : []);
    const paineis = [...secoes, painelAba('voz', voz), painelAba('personalidade', personalidade), painelAba('descricao', descricao, retratoSecao)];
    formulario.replaceChildren(...paineis);
    tela.querySelector('[data-per-salvar]').textContent = p ? 'Salvar' : 'Criar personagem';
    // Histórico: painel da aba Histórico, só no personagem salvo.
    secaoHistorico.hidden = !p;
    montarAbas(p ? [...paineis, secaoHistorico] : paineis, Boolean(p));
    if (!p) secaoHistorico.hidden = true;
    tela.querySelector('[data-per-versoes]').replaceChildren(...(p?.versoes ?? []).map((v) => el('li', {},
      retrato(v.versao > 1 || p.retrato),
      el('div', { class: 'per-historico-texto' },
        el('p', {}, el('strong', {}, `Versão ${v.versao}`), `, ${v.origem}${v.de ? ` da versão ${v.de}` : ''}, ${v.quando.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}, ${v.quem} `, v.versao === p.versao ? el('span', { class: 'etiqueta-neutra' }, 'Atual') : null),
        el('p', { class: 'per-metadados' }, v.mudancas.length ? `Mudou: ${v.mudancas.join(', ')}.` : 'Primeira versão.')),
      v.versao !== p.versao && !somenteLeitura ? el('button', { type: 'button', class: 'botao secundario compacto', 'data-per-restaurar': v.versao, 'aria-label': `Voltar para a versão ${v.versao}` }, 'Voltar para esta versão') : null)));
    atualizarMotivos();
  }

  /** Ponto do rádio, como o do exemplo de rádio da página (label.opcao > span.caixa.radio). */
  function pontoRadio() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icone');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 24 24');
    const ponto = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [nome, valor] of [['cx', '12'], ['cy', '12'], ['r', '5']]) ponto.setAttribute(nome, valor);
    svg.append(ponto);
    return svg;
  }

  /** Faixa da geração que demorou mais que o esperado, com "Atualizar" (M6), escondida até acontecer. */
  function faixaDemora(tipo) {
    return el('div', { class: 'faixa faixa-atencao', role: 'status', 'data-per-demora': tipo, hidden: true },
      criarIcone('i-atencao'),
      el('div', { class: 'faixa-texto' },
        el('p', {}, el('strong', {}, 'Ação necessária: '), TEXTO_DEMORA),
        el('button', { type: 'button', class: 'botao secundario compacto', 'data-per-atualizar': tipo }, 'Atualizar')));
  }

  // Falha do pedido (o 409 de outro pedido em andamento), como a faixa de erro do painel.
  function faixaFalha(tipo) {
    return el('div', { class: 'faixa faixa-erro', role: 'alert', 'data-per-falha': tipo, hidden: true },
      criarIcone('i-erro'),
      el('div', { class: 'faixa-texto' }, el('p', {})));
  }

  function valor(campo) {
    return formulario.querySelector(`[name="${campo}"]`)?.value.trim() ?? '';
  }

  function motivoRetrato() {
    // Sem site, o retrato não tem onde ser gerado (M16 da revisão 1 do PR #114).
    if (!atual && !valor('siteId')) return 'escolha o site antes de gerar o retrato.';
    const visual = valor('descricaoVisual');
    if (visual.length < 40) return 'gere ou escreva a descrição visual antes de gerar o retrato.';
    // O retrato usa a roupa da descrição (issue #124): sem ela, o modelo inventaria a roupa.
    if (valor('descricaoRoupa').length < 10) return 'gere ou escreva a descrição da roupa antes de gerar o retrato.';
    if (motivoNegacao(visual) || motivoNegacao(valor('descricaoRoupa'))) return 'tire a negação da descrição visual ou da roupa antes de gerar o retrato.';
    return null;
  }

  function aplicarMotivo(botao, linha, motivo) {
    if (!botao || !linha) return;
    if (motivo) {
      botao.setAttribute('aria-disabled', 'true');
      botao.setAttribute('aria-describedby', linha.id);
      linha.replaceChildren(criarIcone('i-info'), el('b', {}, 'Indisponível: '), motivo);
    } else {
      if (!botao.classList.contains('carregando')) botao.removeAttribute('aria-disabled');
      botao.removeAttribute('aria-describedby');
      linha.replaceChildren();
    }
  }

  function atualizarMotivos() {
    aplicarMotivo(formulario.querySelector('[data-per-gerar-retratos]'), formulario.querySelector('#per-motivo-retrato'), motivoRetrato());
    const siteOk = atual || valor('siteId');
    aplicarMotivo(formulario.querySelector('[data-per-ouvir]'), formulario.querySelector('#per-motivo-voz'),
      vozesVazias() ? TEXTO_SEM_VOZES : !siteOk ? 'escolha o site antes de ouvir a voz.' : !valor('vozId') ? 'escolha a voz antes de ouvir a prévia.' : null);
    const custoRetratos = formulario.querySelector('[data-per-custo-retratos]');
    if (custoRetratos) {
      const modelo = MODELOS_IMAGEM.find((m) => m.id === formulario.querySelector('input[name="per-modelo-imagem"]:checked')?.value) ?? MODELOS_IMAGEM[0];
      custoRetratos.textContent = `Custo estimado: até ${dolar(modelo.custo * Number(formulario.querySelector('#per-quantidade').value))}`;
    }
    const custoDescricao = formulario.querySelector('[data-per-custo-descricao]');
    if (custoDescricao) {
      const modelo = MODELOS_TEXTO.find((m) => m.id === formulario.querySelector('input[name="per-modelo-texto"]:checked')?.value) ?? MODELOS_TEXTO[0];
      custoDescricao.textContent = `Custo estimado: até ${dolar(modelo.custo)}`;
    }
    const caixas = [...formulario.querySelectorAll('.per-escolhas input[type="checkbox"]')];
    const marcadas = caixas.filter((c) => c.checked).length;
    for (const c of caixas) c.disabled = formulario.closest('fieldset')?.disabled || (!c.checked && marcadas >= MAXIMO_JEITOS);
  }

  /** Liga ou desliga o id da mensagem de erro no aria-describedby do controle, sem tirar a ajuda. */
  function descreverErro(controle, idErro, ligar) {
    if (!controle) return;
    const ids = (controle.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== idErro);
    if (ligar) ids.push(idErro);
    if (ids.length) controle.setAttribute('aria-describedby', ids.join(' '));
    else controle.removeAttribute('aria-describedby');
  }

  function limparErros() {
    for (const erro of formulario.querySelectorAll('.erro-campo')) {
      erro.hidden = true;
      erro.querySelector('span').textContent = '';
      descreverErro(formulario.querySelector(`#${erro.id.replace('per-erro-', 'per-')}`), erro.id, false);
    }
    for (const campo of formulario.querySelectorAll('[aria-invalid]')) campo.removeAttribute('aria-invalid');
  }

  // A ordem dos campos na tela, para o foco ir ao primeiro erro de cima para baixo (M8: o Nome antes do Site).
  const ORDEM_CAMPOS = ['nome', 'siteId', ...SECOES.flatMap(([, , , campos]) => campos.map(([c]) => c)), 'vozId', 'velocidade', 'tom', 'jeitoFalar', 'gestos', 'restricoes', 'descricaoVisual', 'descricaoRoupa', 'resumoPersonalidade', 'retrato'];

  /** Sufixo da faixa de erro com as abas que têm campo com erro, na ordem das abas (issue #124). */
  function abasComErro(achados) {
    const abasDosErros = new Set(Object.keys(achados).map((c) => ABA_DO_CAMPO[c]).filter(Boolean));
    const nomes = ABAS.filter(([valor]) => abasDosErros.has(valor)).map(([valor]) => ROTULO_ABA[valor]);
    return nomes.length ? ` ${nomes.length === 1 ? 'Aba' : 'Abas'} com erro: ${juntarComE(nomes)}.` : '';
  }

  function marcarErros(achados) {
    limparErros();
    for (const [campo, mensagem] of Object.entries(achados)) {
      const erro = formulario.querySelector(`#per-erro-${campo}`);
      const controle = formulario.querySelector(`#per-${campo}`);
      // O retrato não é um controle: o erro é anunciado pelo aria-describedby, sem aria-invalid (M15).
      if (campo !== 'retrato') controle?.setAttribute('aria-invalid', 'true');
      if (erro) {
        erro.querySelector('span').textContent = mensagem;
        erro.hidden = false;
        descreverErro(controle, erro.id, true);
      }
    }
    // A aba do primeiro campo com erro abre antes do foco (issue #124).
    const primeiro = ORDEM_CAMPOS.find((campo) => campo in achados) ?? Object.keys(achados)[0];
    abrirAba(ABA_DO_CAMPO[primeiro] ?? 'identidade');
    formulario.querySelector(`#per-${primeiro}`)?.focus();
  }

  function errosCaracteristicas() {
    const achados = {};
    for (const [campo, mensagem] of Object.entries(OBRIGATORIOS_TEXTO)) if (valor(campo).length < (campo === 'nome' ? 2 : 1)) achados[campo] = mensagem;
    for (const campo of SELECOES) {
      if (campo === 'siteId' && atual) continue;
      if (!valor(campo)) achados[campo] = `${ROTULO_DE[campo]}: escolha uma das opções.`;
    }
    if (!formulario.querySelectorAll('.per-escolhas input[type="checkbox"]:checked').length) achados.jeitoFalar = 'Jeito de falar: escolha pelo menos uma opção.';
    return achados;
  }

  const resumoErro = tela.querySelector('[data-per-erro-envio]');
  function mostrarErroEnvio(texto) {
    resumoErro.hidden = !texto;
    resumoErro.querySelector('p').textContent = texto ? `Erro: ${texto}` : '';
  }

  const BOTAO_GERACAO = { descricao: '[data-per-gerar-descricao]', retrato: '[data-per-gerar-retratos]', voz: '[data-per-ouvir]' };

  /**
   * Simula a fila e a geração. Com "Demora mais que o esperado" no controle da demonstração, as
   * consultas acabam sem a geração terminar: o botão volta a ficar disponível, o andamento some e a
   * faixa com "Atualizar" aparece (M6 da revisão 1 do PR #114). Devolve se a geração terminou.
   */
  async function simularGeracao(tipo, retomar = false) {
    const botao = formulario.querySelector(BOTAO_GERACAO[tipo]);
    const andamento = formulario.querySelector(`[data-per-andamento-${tipo}]`);
    const demora = formulario.querySelector(`[data-per-demora="${tipo}"]`);
    const falha = formulario.querySelector(`[data-per-falha="${tipo}"]`);
    const modo = retomar ? 'pronta' : modoGeracao();
    demora.hidden = true;
    falha.hidden = true;
    marcarOcupado(botao);
    if (!retomar) {
      andamento.textContent = 'Pedindo a geração.';
      await espera(300);
    }
    if (modo === 'conflito') {
      // O 409: nada foi pedido nem cobrado; a faixa diz o que fazer e por quanto tempo (N1).
      andamento.textContent = '';
      falha.querySelector('p').textContent = TEXTO_CONFLITO[tipo];
      falha.hidden = false;
      liberar(botao);
      atualizarMotivos();
      return false;
    }
    const prefixo = modo === 'reaproveitada' ? `${TEXTO_REAPROVEITADA} ` : '';
    if (!retomar) {
      andamento.textContent = `${prefixo}Na fila. A tela se atualiza sozinha.`;
      await espera(700);
    }
    andamento.textContent = `${prefixo}Gerando. A tela se atualiza sozinha.`;
    await espera(900);
    liberar(botao);
    atualizarMotivos();
    const demorou = modo === 'demora';
    if (demorou) {
      andamento.textContent = '';
      demora.hidden = false;
    }
    return !demorou;
  }

  const CONCLUIR = {
    descricao() {
      const andamento = formulario.querySelector('[data-per-andamento-descricao]');
      const nome = valor('nome');
      formulario.querySelector('[name="descricaoVisual"]').value = base.descricaoVisual;
      formulario.querySelector('[name="descricaoRoupa"]').value = base.descricaoRoupa;
      formulario.querySelector('[name="resumoPersonalidade"]').value = base.resumoPersonalidade.replace('Marina', nome);
      andamento.textContent = 'Pronto. Custo real: US$ 0,00, Claude Sonnet 5.5.';
      atualizarMotivos();
      mostrarToast({ tipo: 'sucesso', titulo: 'Descrição pronta', texto: 'Confira e edite os três textos antes de salvar. Nada foi salvo ainda.' });
      formulario.querySelector('[name="descricaoVisual"]').focus();
    },
    retrato() {
      const andamento = formulario.querySelector('[data-per-andamento-retrato]');
      candidatos = Number(formulario.querySelector('#per-quantidade').value);
      escolhido = null;
      andamento.textContent = 'Pronto. Custo real: US$ 0,00, FLUX 1.1 Pro Ultra (raw).';
      // O retrato em cima e o rádio embaixo; a imagem não tem nome próprio, então o rádio se chama
      // só "Retrato N" (M12 da revisão 1 do PR #114).
      formulario.querySelector('[data-per-candidatos]').replaceChildren(el('fieldset', { class: 'per-candidatos' },
        el('legend', { class: 'rotulo-campo' }, 'Escolha o retrato de referência'),
        Array.from({ length: candidatos }, (_, i) => el('label', { class: 'per-candidato' },
          retrato(true, false, null),
          el('span', { class: 'per-caixa' },
            el('span', { class: 'caixa radio' }, el('input', { type: 'radio', name: 'per-candidato', value: i }), pontoRadio()),
            `Retrato ${i + 1}`)))));
      mostrarToast({ tipo: 'sucesso', titulo: 'Retratos prontos', texto: 'Escolha um para ser o retrato de referência e salve.' });
      formulario.querySelector('input[name="per-candidato"]')?.focus();
    },
    voz() {
      formulario.querySelector('[data-per-andamento-voz]').textContent = 'Pronto. Custo real: US$ 0,00, MiniMax Speech 2.8 Turbo. Na demonstração não há áudio; no painel, o reprodutor aparece aqui.';
    },
  };

  formulario.addEventListener('click', async (evento) => {
    const alvo = evento.target.closest('button');
    if (!alvo || alvo.getAttribute('aria-disabled') === 'true') return;
    // O exemplo do campo abre e fecha pelo tratamento comum, mais abaixo.
    if (alvo.matches('[data-per-exemplo]')) return;
    // Opção pronta: preenche o campo (as peças da roupa preenchem também o estilo) e leva o foco a ele.
    if (alvo.matches('[data-per-pronta]')) {
      const campo = alvo.dataset.perPronta;
      const opcao = PRONTAS[campo][Number(alvo.dataset.indice)];
      const controle = formulario.querySelector(`#per-${campo}`);
      controle.value = opcao.valor;
      controle.dispatchEvent(new Event('input', { bubbles: true }));
      if (opcao.estilo) {
        const estilo = formulario.querySelector('#per-estilo');
        estilo.value = opcao.estilo;
        estilo.dispatchEvent(new Event('input', { bubbles: true }));
      }
      controle.focus();
      return;
    }
    if (alvo.matches('[data-per-atualizar]')) {
      const tipo = alvo.dataset.perAtualizar;
      formulario.querySelector(BOTAO_GERACAO[tipo])?.focus();
      if (await simularGeracao(tipo, true)) CONCLUIR[tipo]();
      return;
    }
    if (alvo.matches('[data-per-gerar-descricao]')) {
      const achados = errosCaracteristicas();
      if (Object.keys(achados).length) {
        const n = Object.keys(achados).length;
        mostrarErroEnvio(`para gerar a descrição, escolha ${n === 1 ? 'o campo marcado' : `os ${n} campos marcados`}. Nada foi pedido.${abasComErro(achados)}`);
        return marcarErros(achados);
      }
      // Validação passou: a faixa e os erros de antes saem antes do pedido (B2 da revisão 1 do PR #114).
      mostrarErroEnvio('');
      limparErros();
      if (await simularGeracao('descricao')) CONCLUIR.descricao();
    } else if (alvo.matches('[data-per-gerar-retratos]')) {
      if (await simularGeracao('retrato')) CONCLUIR.retrato();
    } else if (alvo.matches('[data-per-ouvir]')) {
      if (await simularGeracao('voz')) CONCLUIR.voz();
    }
  });

  /*
   * Exemplo do campo (Design System: ap-exemplo-campo), em toda a página: no formulário do personagem
   * e na demonstração de Componentes. O botão abre e fecha o bloco logo abaixo do rótulo; Esc no
   * botão ou dentro do bloco aberto fecha e deixa o foco no botão. A dica sai enquanto está aberto.
   */
  function alternarExemplo(botao, abrir) {
    botao.setAttribute('aria-expanded', String(abrir));
    document.getElementById(botao.getAttribute('aria-controls')).hidden = !abrir;
    botao.closest('.com-dica')?.classList.toggle('dica-dispensada', abrir);
  }
  document.addEventListener('click', (evento) => {
    const botao = evento.target.closest?.('.exemplo-campo button[aria-controls]');
    if (botao) alternarExemplo(botao, botao.getAttribute('aria-expanded') !== 'true');
    // Opção pronta da demonstração: preenche o campo indicado e leva o foco a ele.
    const pronta = evento.target.closest?.('[data-pronta-alvo]');
    if (pronta) {
      const campo = document.getElementById(pronta.dataset.prontaAlvo);
      campo.value = pronta.dataset.prontaValor;
      campo.focus();
    }
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape') return;
    const painel = evento.target.closest?.('.exemplo-campo')?.querySelector('.exemplo-campo-painel');
    if (!painel || painel.hidden) return;
    evento.stopPropagation();
    const botao = document.querySelector(`[aria-controls="${painel.id}"]`);
    alternarExemplo(botao, false);
    botao.focus();
  }, true);

  formulario.addEventListener('change', (evento) => {
    if (evento.target.name === 'per-candidato') {
      escolhido = Number(evento.target.value);
      tela.querySelector('[data-per-retrato-texto]').textContent = 'Retrato escolhido agora: entra na versão ao salvar.';
      const erroRetrato = formulario.querySelector('#per-erro-retrato');
      erroRetrato.hidden = true;
      descreverErro(formulario.querySelector('#per-retrato'), erroRetrato.id, false);
    }
    atualizarMotivos();
  });
  formulario.addEventListener('input', (evento) => {
    const erro = formulario.querySelector(`#per-erro-${evento.target.name}`);
    if (erro) {
      erro.hidden = true;
      evento.target.removeAttribute('aria-invalid');
      descreverErro(evento.target, erro.id, false);
    }
    atualizarMotivos();
  });

  const botaoSalvar = tela.querySelector('[data-per-salvar]');
  botaoSalvar.addEventListener('click', async () => {
    if (estaOcupado(botaoSalvar)) return;
    const achados = errosCaracteristicas();
    for (const campo of ['descricaoVisual', 'descricaoRoupa']) {
      const motivo = motivoNegacao(valor(campo));
      if (motivo) achados[campo] = `${campo === 'descricaoVisual' ? 'Descrição visual' : 'Descrição da roupa'}: ${motivo}`;
    }
    if (valor('situacao') === 'ATIVO') {
      if (valor('descricaoVisual').length < 40) achados.descricaoVisual ??= 'Descrição visual: para ativar, escreva ou gere pelo menos 40 caracteres.';
      if (valor('resumoPersonalidade').length < 40) achados.resumoPersonalidade = 'Personalidade e voz para o roteiro: para ativar, escreva ou gere pelo menos 40 caracteres.';
      if (escolhido === null && !atual?.retrato) achados.retrato = 'Retrato de referência: para ativar, gere e escolha um retrato.';
    }
    const n = Object.keys(achados).length;
    if (n) {
      mostrarErroEnvio(`corrija ${n === 1 ? 'o campo marcado' : `os ${n} campos marcados`}. Nada foi salvo.${abasComErro(achados)}`);
      return marcarErros(achados);
    }
    mostrarErroEnvio('');
    marcarOcupado(botaoSalvar);
    await espera(500);
    liberar(botaoSalvar);
    const aparenciaMudou = atual && ['faixaIdade', 'genero', 'tomPele', 'corOlhos', 'cor', 'comprimento', 'tipo', 'porte', 'altura', 'oculos', 'expressao', 'vozId', 'velocidade', 'tom', 'descricaoVisual', 'resumoPersonalidade']
      .some((campo) => valor(campo) !== String(atual.dados[campo] ?? '')) || escolhido !== null;
    if (!atual) {
      const novo = { id: `novo-${personagens.length}`, siteId: valor('siteId'), nome: valor('nome'), situacao: valor('situacao'), padrao: false, versao: 1, retrato: escolhido !== null, atualizadoEm: new Date(), atualizadoPor: 'Alex Moura',
        dados: Object.fromEntries([...formulario.querySelectorAll('[name]')].map((c) => [c.name, c.value])), versoes: [{ versao: 1, origem: 'criação', quando: new Date(), quem: 'Alex Moura', mudancas: [] }] };
      novo.dados.jeitoFalar = [...formulario.querySelectorAll('.per-escolhas input[type="checkbox"]:checked')].map((c) => c.value);
      personagens.push(novo);
      mostrarToast({ tipo: 'sucesso', titulo: 'Personagem criado', texto: `${novo.nome} ficou como ${ROTULOS_SITUACAO[novo.situacao].toLowerCase()}, na versão 1.` });
      return abrirPersonagem(novo.id);
    }
    for (const c of formulario.querySelectorAll('[name]')) if (c.name && !c.name.startsWith('per-')) atual.dados[c.name] = c.value;
    atual.nome = valor('nome');
    atual.situacao = valor('situacao');
    if (aparenciaMudou) {
      atual.versao += 1;
      atual.retrato ||= escolhido !== null;
      atual.versoes.unshift({ versao: atual.versao, origem: 'edição', quando: new Date(), quem: 'Alex Moura', mudancas: ['Aparência'] });
    }
    mostrarToast({ tipo: 'sucesso', titulo: 'Personagem salvo', texto: aparenciaMudou
      ? `A identidade mudou: versão ${atual.versao} criada. A anterior ficou no histórico.`
      : 'Sem mudança na identidade: a versão continua a mesma.' });
    renderizarPersonagem();
    tela.querySelector('#titulo-midia-personagem').focus();
  });

  tela.querySelector('[data-per-versoes]').addEventListener('click', (evento) => {
    const alvo = evento.target.closest('[data-per-restaurar]');
    if (!alvo || !atual) return;
    const versao = Number(alvo.dataset.perRestaurar);
    // Não é destrutiva (nada é apagado): confirmação primária, como no painel. Depois de voltar, o
    // botão de origem some com o histórico novo: o foco vai ao título (S8 da revisão 1 do PR #114).
    abrirConfirmacao({
      titulo: 'Voltar para esta versão?',
      descricao: `A identidade da versão ${versao} (aparência, voz, personalidade, descrições e retrato) vira a versão ${atual.versao + 1}. A versão atual continua no histórico. A roupa padrão, o nome e o ambiente não mudam.`,
      rotulo: 'Voltar para esta versão',
      variante: 'primario',
      executar: async () => {
        await espera(400);
        atual.versao += 1;
        atual.versoes.unshift({ versao: atual.versao, origem: 'restaurada', de: versao, quando: new Date(), quem: 'Alex Moura', mudancas: ['Voz'] });
        renderizarPersonagem();
        tela.querySelector('#titulo-midia-personagem').focus();
        mostrarToast({ tipo: 'sucesso', titulo: 'Versão restaurada', texto: `A identidade da versão ${versao} virou a versão ${atual.versao}.` });
      },
    }, alvo);
  });

  function abrirPersonagem(id) {
    atual = id ? personagens.find((p) => p.id === id) : null;
    mostrarErroEnvio('');
    irParaVista('midia-personagem');
  }

  /* ===== Navegação e troca de papel ===== */
  const irOriginal = irParaVista;
  irParaVista = function (nome, opcoes) {
    if (nome === 'midia-personagens') renderizarLista();
    if (nome === 'midia-personagem') renderizarPersonagem();
    irOriginal(nome, opcoes);
  };
  for (const opcao of document.querySelectorAll('input[name="papel"]')) {
    opcao.addEventListener('change', () => {
      renderizarLista();
      if (!tela.hidden) renderizarPersonagem();
    });
  }
  // Lista de vozes vazia ou não: a tela do personagem aberta se refaz com a lista nova (N3).
  for (const opcao of document.querySelectorAll('input[name="per-simular-vozes"]')) {
    opcao.addEventListener('change', () => {
      if (!tela.hidden) renderizarPersonagem();
    });
  }
  aplicarPapel();
  renderizarLista();
})();
