/*
 * Personagem do vídeo (issue #57, parte 2): a escolha do personagem na área de vídeo da revisão,
 * junto da escolha dos modelos. Mesmos textos e CSS do painel
 * (aplicacoes/web/src/app/paginas/conteudo/pautas/revisao/personagem-video). Demonstração: nada é
 * enviado; os personagens e as vozes são de exemplo, como os provedores falsos.
 * Usa el, criarIcone, barraAreaVideo e irParaVista de identidade.js e o ícone i-personagem de
 * personagens.js.
 */
(function () {
  const destino = document.querySelector('[data-personagem-video-exemplo]');
  if (!destino) return;

  /* Personagens ativos do site de exemplo: Lia é o padrão (versão 3); Bruno, sem retrato. */
  const LIA = { versaoId: 'lia3', personagemId: 'lia', nome: 'Lia', versao: 3, retrato: true, voz: 'Voz de teste aguda', velocidade: 'um pouco rápida (1,1x)', padrao: true };
  const BRUNO = { versaoId: 'bruno1', personagemId: 'bruno', nome: 'Bruno', versao: 1, retrato: false, voz: 'Voz de teste grave', velocidade: 'um pouco devagar (0,9x)', padrao: false };
  // A etiqueta "Padrão do site" fica só na versão atual, a que o padrão usa.
  const LIA_V2 = { ...LIA, versaoId: 'lia2', versao: 2, padrao: false };
  // Site sem padrão: Bruno era o único padrão e foi arquivado (arquivar tira o padrão).
  const LIA_SEM_PADRAO = { ...LIA, padrao: false };

  /** "Apresentado por Lia, versão 3." ou "Sem personagem: voz e tom padrão.", como no contrato. */
  const textoPersonagem = (p) => (p ? `Apresentado por ${p.nome}, versão ${p.versao}.` : 'Sem personagem: voz e tom padrão.');

  /* Estado de cada simulação: opções, escolha inicial e o personagem do vídeo anterior. */
  const CASOS = {
    vazio: { opcoes: [LIA, BRUNO], escolha: 'lia3', aberto: true, area: 'vazio' },
    pedido: { area: 'pedido' },
    'gerar-de-novo': { opcoes: [LIA_V2, LIA, BRUNO], escolha: 'lia2', usado: LIA_V2, aberto: false, area: 'pronto' },
    arquivado: { opcoes: [LIA], escolha: 'lia3', inativo: BRUNO, padrao: LIA, aberto: false, area: 'falhou' },
    'arquivado-sem-padrao': { opcoes: [LIA_SEM_PADRAO], escolha: null, inativo: BRUNO, padrao: null, aberto: false, area: 'falhou' },
    'sem-ativo': { opcoes: [], escolha: null, aberto: true, area: 'vazio' },
    carregando: { area: 'vazio', carregando: true },
    erro: { area: 'pronto', erro: 'Não foi possível carregar os personagens. O pedido sai com o personagem do vídeo anterior.' },
    revisor: { area: 'pronto', revisor: true },
  };
  let escolha = 'lia3';
  let caso = CASOS.vazio;

  const resumo = () => {
    if (escolha === null) return 'Sem personagem';
    const p = (caso.opcoes ?? []).find((o) => o.versaoId === escolha);
    return p ? `${p.nome}, versão ${p.versao}` : 'Padrão do site';
  };

  function retrato(p) {
    return el('span', { class: 'personagem-video-retrato' }, criarIcone('i-personagem'),
      el('span', { class: 'visualmente-oculto' }, p.retrato ? `Retrato de referência de ${p.nome}, versão ${p.versao} (demonstração)` : 'Sem retrato'));
  }

  function opcao(p) {
    return el('label', { class: 'opcao-logotipo opcao-personagem' },
      el('input', { type: 'radio', name: 'personagem-video-exemplo', value: p.versaoId, checked: escolha === p.versaoId }),
      el('span', { class: 'opcao-personagem-texto' }, retrato(p),
        el('span', { class: 'opcao-personagem-dados' },
          el('span', { class: 'nome-logotipo nome-personagem' }, p.nome, p.padrao && el('span', { class: 'etiqueta-neutra' }, 'Padrão do site')),
          el('span', { class: 'nota' }, `Versão ${p.versao}${caso.usado?.versaoId === p.versaoId ? ', a do vídeo anterior' : ''}.`),
          el('span', { class: 'metadados voz-personagem' }, `Voz: ${p.voz}. Velocidade da fala: ${p.velocidade}.`))));
  }

  /**
   * Aviso do personagem do vídeo que saiu da escolha: fora do bloco, logo antes dele, porque o
   * bloco vem fechado em gerar de novo e tentar de novo. O texto segue o caso: com padrão, a
   * escolha voltou para ele; sem padrão, ficou em "Sem personagem".
   */
  function criarAvisoInativo() {
    const nome = caso.inativo.nome;
    const escolha = caso.padrao
      ? ` A escolha voltou para ${caso.padrao.nome}, o padrão do site.`
      : ' O site não tem personagem padrão, então a escolha ficou em "Sem personagem".';
    return el('div', { class: 'faixa faixa-compacta faixa-info personagem-video-inativo', role: 'status' }, criarIcone('i-info'),
      el('p', {}, el('strong', {}, 'Informação:'), ` o personagem ${nome}, do vídeo anterior, não está mais ativo.${escolha} Para narrar com ${nome} de novo, ative o personagem em `,
        el('a', { href: '#aplicacao', 'data-ir-vista': 'midia-personagens' }, 'Mídia › Personagens'), '.'));
  }

  /**
   * A escolha (o mesmo bloco do painel): aberta no vazio e fechada em gerar de novo e tentar de
   * novo. Devolve a lista dos elementos da área: o aviso do personagem inativo, quando houver, e o bloco.
   */
  function criarEscolha() {
    if (caso.revisor)
      return [el('div', { class: 'personagem-video-revisor' },
        el('p', { class: 'personagem-video-titulo' }, 'Personagem do vídeo'),
        el('p', { class: 'nota' }, el('strong', {}, 'Indisponível:'), ' escolher o personagem é uma ação de editor ou administrador.'))];
    if (caso.carregando) return [el('p', { class: 'nota personagem-video-carregando', role: 'status' }, 'Carregando os personagens do site.')];
    if (caso.erro)
      return [el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
        el('div', { class: 'faixa-texto' },
          el('p', {}, el('strong', {}, 'Erro:'), ` ${caso.erro}`),
          // "Carregar de novo", e não "Tentar de novo": no vídeo que falhou, "Tentar de novo" é o pedido pago.
          el('button', { type: 'button', class: 'botao secundario compacto personagem-video-tentar', 'aria-label': 'Carregar os personagens de novo', 'data-personagem-video-ir': 'gerar-de-novo' }, 'Carregar de novo')))];
    const opcoes = caso.opcoes ?? [];
    const bloco = el('details', { class: 'personagem-video', open: caso.aberto },
      el('summary', {}, criarIcone('i-baixo', 'icone-expandir'), el('span', {}, 'Personagem do vídeo'),
        // Sem o ponto, o leitor de tela juntaria o título e a escolha numa palavra só.
        el('span', { class: 'visualmente-oculto' }, '. '),
        el('span', { class: 'personagem-video-resumo', 'data-resumo-personagem-video': '' }, resumo())),
      el('div', { class: 'personagem-video-corpo' },
        el('p', { class: 'nota' }, 'A narração usa a voz fixa e a velocidade da fala do personagem, e o roteiro segue o jeito de falar dele. Os fatos continuam vindo só do artigo, e tudo o que o público ouve e lê sai em português do Brasil. O personagem não aparece na tela: o vídeo com apresentador chega depois.'),
        el('fieldset', { class: 'grupo-personagem' }, el('legend', {}, 'Quem narra'),
          !opcoes.length && el('p', { class: 'nota' }, 'Este site ainda não tem personagem ativo, então o vídeo sai com a voz e o tom padrão. Para narrar com um personagem, crie ou ative um em ',
            el('a', { href: '#aplicacao', 'data-ir-vista': 'midia-personagens' }, 'Mídia › Personagens'), '.'),
          el('div', { class: 'opcoes-personagem' }, ...opcoes.map(opcao),
            el('label', { class: 'opcao-logotipo opcao-personagem' },
              el('input', { type: 'radio', name: 'personagem-video-exemplo', value: '', checked: escolha === null }),
              el('span', { class: 'opcao-personagem-dados' },
                el('span', { class: 'nome-logotipo nome-personagem' }, 'Sem personagem'),
                el('span', { class: 'nota' }, 'A voz e o tom padrão de hoje.')))))));
    return caso.inativo ? [criarAvisoInativo(), bloco] : [bloco];
  }

  /** A escolha dentro da área de vídeo, antes da escolha dos modelos (fechada) e do botão de gerar. */
  function criarExemplo() {
    const meta = (texto) => el('p', { class: 'area-video-meta' }, texto);
    // A escolha dos modelos (bloco "Modelos da geração de vídeo") vem logo depois, como no painel.
    // Os rádios ganham nome próprio para não formar um grupo só com os do exemplo de cima.
    const modelos = criarEscolhaModelosVideo({ aberto: caso.area === 'vazio', simulado: false });
    for (const radio of modelos.querySelectorAll('input[type="radio"]')) radio.name = `${radio.name}-personagem`;
    const area = el('section', { class: 'area-video', 'aria-label': 'Personagem do vídeo, exemplo' },
      el('div', { class: 'area-video-cabecalho' }, el('h5', {}, 'Vídeo curto 9:16'),
        caso.area === 'pedido' ? el('span', { class: 'estado neutro' }, criarIcone('i-relogio'), 'Na fila')
          : caso.area === 'pronto' ? el('span', { class: 'estado sucesso' }, criarIcone('i-sucesso'), 'Pronto')
            : caso.area === 'falhou' ? el('span', { class: 'estado erro' }, criarIcone('i-x-circulo'), 'Falhou') : ''));
    const metaPedido = [
      meta('Versão 2 do artigo, vídeo 1, pedido por Alex Moura hoje às 10:00.'),
      meta('Modelos: Claude Sonnet 5.5 no roteiro, MiniMax Speech 2.8 Turbo na voz e FLUX 1.1 Pro Ultra (raw) nas imagens das cenas. Estimativa: até US$ 0,8425.'),
    ];
    if (caso.area === 'pedido') {
      const escolhido = [LIA, LIA_V2, BRUNO].find((p) => p.versaoId === escolha) ?? null;
      area.append(...metaPedido, meta(textoPersonagem(escolhido)),
        el('div', { class: 'area-video-andamento' }, el('p', { role: 'status', tabindex: '-1' }, 'Na fila: a geração começa em instantes.')));
      return area;
    }
    if (caso.area === 'vazio') {
      area.append(el('div', { class: 'area-video-vazia' }, criarIcone('i-video'),
        el('div', {}, el('p', {}, 'Gere um vídeo vertical de 30 a 60 segundos, narrado e legendado, só com fatos da versão 2 do artigo, a aprovada.'))),
      ...criarEscolha(), modelos,
      barraAreaVideo(el('button', { type: 'button', class: 'botao secundario', 'data-personagem-video-ir': 'pedido' }, 'Gerar vídeo')));
      return area;
    }
    const usado = caso.revisor || caso.erro ? LIA : caso.usado ?? caso.inativo ?? null;
    area.append(...metaPedido, meta(textoPersonagem(usado)));
    if (caso.area === 'falhou')
      area.append(el('div', { class: 'faixa faixa-compacta faixa-erro', role: 'alert' }, criarIcone('i-erro'),
        el('p', {}, el('strong', {}, 'Falhou:'), ' O provedor recusou o pedido por falta de crédito.')));
    else area.append(meta('Duração 0:42, gerado hoje às 10:04.'), meta(`Narração com a voz de ${usado.nome}, versão ${usado.versao}.`));
    const rotulo = caso.area === 'falhou' ? 'Tentar de novo' : 'Gerar de novo';
    const motivo = caso.revisor
      ? [el('p', { class: 'motivo-acao', id: 'motivo-personagem-gerar' }, criarIcone('i-info'), el('b', {}, 'Indisponível:'), ' Gerar vídeo é uma ação de editor ou administrador.')]
      : [];
    area.append(...criarEscolha(), caso.revisor ? '' : modelos,
      barraAreaVideo(el('button', {
        type: 'button', class: `botao ${caso.area === 'falhou' ? 'secundario' : 'terciario'}`,
        ...(caso.revisor ? { 'aria-disabled': 'true', 'aria-describedby': 'motivo-personagem-gerar' } : { 'data-personagem-video-ir': 'pedido' }),
      }, rotulo), motivo));
    return area;
  }

  function montar(nome = document.querySelector('input[name="estado-personagem-video"]:checked')?.value ?? 'vazio') {
    caso = CASOS[nome] ?? CASOS.vazio;
    if ('escolha' in caso) escolha = caso.escolha;
    destino.replaceChildren(criarExemplo());
  }

  for (const radio of document.querySelectorAll('input[name="estado-personagem-video"]')) radio.addEventListener('change', () => montar());
  // Trocar a opção atualiza o resumo do título, como no painel; trocar um modelo atualiza a soma.
  destino.addEventListener('change', (evento) => {
    const modelo = evento.target.closest('[data-agente-modelo]');
    if (modelo) {
      escolhaModelosVideo[modelo.dataset.agenteModelo] = modelo.value;
      destino.querySelector('[data-soma-modelos-video]').textContent = `Custo estimado: até ${dolarModelo(somaModelosVideo())}`;
      destino.querySelector('[data-total-modelos-video]').textContent = textoTotalModelosVideo();
      return;
    }
    const radio = evento.target.closest('input[name="personagem-video-exemplo"]');
    if (!radio) return;
    escolha = radio.value || null;
    const alvo = destino.querySelector('[data-resumo-personagem-video]');
    if (alvo) alvo.textContent = resumo();
  });
  // Gerar leva a simulação para "Pedido feito", com o personagem escolhido gravado no vídeo.
  destino.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-personagem-video-ir]');
    if (!botao) return;
    const proximo = botao.dataset.personagemVideoIr;
    const radio = document.querySelector(`input[name="estado-personagem-video"][value="${proximo}"]`);
    if (radio) radio.checked = true;
    caso = CASOS[proximo];
    destino.replaceChildren(criarExemplo());
    destino.querySelector('[role="status"]')?.focus?.();
  });
  montar();
})();
