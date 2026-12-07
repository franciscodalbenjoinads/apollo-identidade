/*
 * Administração › Integrações (issue #27, parte 1). Mesmo comportamento da tela do painel
 * (aplicacoes/web/src/app/paginas/administracao/integracoes) e as mesmas mensagens do contrato
 * (bibliotecas/contratos/src/lib/fornecedores.ts) e do domínio (bibliotecas/dominio/src/lib/fornecedores.ts).
 * Demonstração: a chave colada não sai desta página nem fica guardada; só o final aparece, como no
 * painel. O teste de conexão é simulado, como com os provedores falsos: a chave com "recusada" reprova.
 * Usa el, criarIcone, mostrarToast, abrirDialogo, abrirConfirmacao, marcarOcupado, liberar,
 * estaOcupado, espera, mostrarErroCampo, limparErroCampo, mostrarResumo, PERMISSOES, TRILHAS,
 * ROTAS_PREVISTAS, REQUISITO_VISTA, aplicarPapel e irParaVista de identidade.js.
 */
(function () {
  /* ===== Permissões, trilha e rota: mesmas chaves do painel (acesso.ts); só administrador ===== */
  const ACOES = [
    'administracao.integracoes',
    'administracao.integracoes.editar',
    'administracao.integracoes.credencial',
    'administracao.integracoes.testar',
    'administracao.integracoes.ativar',
  ];
  for (const acao of ACOES) PERMISSOES.admin.add(acao);
  TRILHAS['administracao-integracoes'] = [{ texto: 'Administração' }, { texto: 'Integrações' }];
  ROTAS_PREVISTAS['administracao-integracoes'] = '/administracao/integracoes';
  REQUISITO_VISTA['administracao-integracoes'] = 'administracao.integracoes';

  const pode = (acao) => PERMISSOES[papel].has(acao);

  /* ===== Regras do contrato e do domínio ===== */
  const LIMITES = { chaveMinimo: 20, chaveMaximo: 500, observacoesTermos: 500, regiao: 120, limites: 300 };
  const ROTULO_SITUACAO = { ATIVO: 'Ativo', PENDENTE: 'Pendente', DESATIVADO: 'Desativado' };
  // Ativo em sucesso, desativado em atenção e pendente neutro, como o ap-etiqueta do painel.
  const CLASSE_SITUACAO = { ATIVO: 'estado sucesso', PENDENTE: 'estado', DESATIVADO: 'estado atencao' };
  const ROTULO_ESCOPO = { PLATAFORMA: 'Plataforma (conta da JoinADS)', TENANT: 'Tenant (conta da empresa)' };
  const ROTULO_USO = { PERMITIDO: 'Permitido', RESTRITO: 'Restrito', PROIBIDO: 'Proibido', DESCONHECIDO: 'Não conferido' };

  // Só ASCII visível, como o contrato: sem espaço, controle nem caractere fora do ASCII.
  const FORMATO_CHAVE = /^[\x21-\x7E]+$/;

  function motivoChave(valor) {
    const chave = valor.trim();
    if (!chave) return 'Cole a chave de API do fornecedor.';
    if (!FORMATO_CHAVE.test(chave)) return 'A chave não tem espaço nem quebra de linha. Cole de novo.';
    if (chave.length < LIMITES.chaveMinimo) return `A chave tem pelo menos ${LIMITES.chaveMinimo} caracteres. Confira se colou inteira.`;
    if (chave.length > LIMITES.chaveMaximo) return `A chave tem no máximo ${LIMITES.chaveMaximo} caracteres.`;
    return null;
  }

  function motivoAtivacao(f) {
    if (f.situacao === 'ATIVO') return 'O fornecedor já está ativo.';
    if (!f.credencial) return 'Cadastre a chave antes de ativar.';
    if (!f.teste || !f.teste.comChaveAtual) return 'Teste a conexão com a chave atual antes de ativar.';
    if (f.teste.resultado !== 'SUCESSO') return 'O último teste de conexão falhou. Confira a chave e teste de novo antes de ativar.';
    return null;
  }

  function motivoDataConferencia(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return 'Informe a data da conferência como AAAA-MM-DD.';
    const data = new Date(`${valor}T00:00:00Z`);
    if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== valor) return 'Essa data não existe.';
    if (valor > new Date().toISOString().slice(0, 10)) return 'A data da conferência não pode estar no futuro.';
    return null;
  }

  const minusculaInicial = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1);
  const momento = (data) => data.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

  /* ===== Dados de demonstração: a Anthropic ativa com o .env como reserva; a Replicate pendente ===== */
  const agora = Date.now();
  const FORNECEDORES = [
    {
      codigo: 'ANTHROPIC', nome: 'Anthropic',
      uso: 'Texto: artigo, SEO, correção, Resolver, roteiro do vídeo e descrição do personagem.',
      situacao: 'ATIVO',
      credencial: { final: '3f9a', escopo: 'PLATAFORMA', em: new Date(agora - 26 * 3600e3), por: 'Alex Moura' },
      teste: { resultado: 'SUCESSO', mensagem: 'Teste simulado aprovado: ambiente com o provedor falso, sem chamada ao fornecedor.', em: new Date(agora - 26 * 3600e3 + 60e3), simulado: true, comChaveAtual: true },
      usoComercial: 'PERMITIDO', observacoesTermos: 'Saída de uso comercial permitida pelos termos comerciais.', regiao: 'EUA', limites: 'Limites do nível da conta; sem teto diário.', conferidoEm: '2026-12-07',
      reservaAmbiente: true,
    },
    {
      codigo: 'REPLICATE', nome: 'Replicate',
      uso: 'Imagem do artigo, imagens das cenas e retrato do personagem, e a voz da narração.',
      situacao: 'PENDENTE', credencial: null, teste: null,
      usoComercial: 'DESCONHECIDO', observacoesTermos: null, regiao: null, limites: null, conferidoEm: null,
      reservaAmbiente: true,
    },
  ];
  const porCodigo = (codigo) => FORNECEDORES.find((f) => f.codigo === codigo);

  function origem(f) {
    if (f.situacao === 'DESATIVADO') return 'Nenhuma: a geração com este fornecedor é recusada antes da chamada, com o motivo na tela de quem pediu.';
    if (f.situacao === 'ATIVO' && f.credencial) return `A chave cadastrada aqui (final ${f.credencial.final}).`;
    if (f.reservaAmbiente) return 'A chave do .env do servidor, como reserva do ambiente local, até você ativar a chave daqui.';
    return 'Nenhuma chave: com o provedor falso, a geração é simulada; com o real, é recusada até você ativar a chave.';
  }

  /* ===== Lista ===== */
  const vista = document.querySelector('#vista-administracao-integracoes');
  const lista = vista.querySelector('[data-itg-lista]');

  function botaoAcao(acao, rotulo, nomeAcessivel, motivoId, motivo) {
    const botao = el('button', { type: 'button', class: 'botao secundario compacto', 'data-itg-acao': acao, 'aria-label': nomeAcessivel }, rotulo);
    if (motivo) {
      // Indisponível com o motivo (issue #60): continua no Tab, e o motivo fica na linha própria.
      botao.setAttribute('aria-disabled', 'true');
      botao.setAttribute('aria-describedby', motivoId);
    }
    return botao;
  }

  function renderizar() {
    lista.replaceChildren(...FORNECEDORES.map((f) => {
      const c = f.credencial;
      const t = f.teste;
      const motivoTestar = !pode('administracao.integracoes.testar')
        ? 'só o administrador testa a conexão.'
        : c ? null : 'cadastre a chave antes de testar a conexão.';
      const recusaAtivar = motivoAtivacao(f);
      const motivoAtivar = f.situacao === 'ATIVO' ? null : recusaAtivar ? minusculaInicial(recusaAtivar) : null;
      // Como o ap-motivo-acao: ícone de informação, "Indisponível:" em negrito e o motivo.
      const linhaMotivo = (id, motivo) =>
        el('p', { class: 'motivo-acao', id }, ...(motivo ? [criarIcone('i-info'), el('b', {}, 'Indisponível: '), motivo] : []));
      const idTestar = `itg-motivo-testar-${f.codigo}`;
      const idAtivar = `itg-motivo-ativar-${f.codigo}`;
      const acoes = [botaoAcao('chave', c ? 'Trocar chave' : 'Cadastrar chave', `${c ? 'Trocar a chave de ' : 'Cadastrar a chave de '}${f.nome}`)];
      if (c) acoes.push(botaoAcao('remover', 'Remover chave', `Remover a chave de ${f.nome}`));
      acoes.push(botaoAcao('testar', 'Testar conexão', `Testar a conexão de ${f.nome}`, idTestar, motivoTestar));
      if (f.situacao === 'ATIVO') acoes.push(botaoAcao('desativar', 'Desativar', `Desativar ${f.nome}`));
      else {
        acoes.push(botaoAcao('ativar', 'Ativar', `Ativar ${f.nome}`, idAtivar, motivoAtivar));
        if (f.situacao === 'PENDENTE') acoes.push(botaoAcao('desativar', 'Desativar', `Desativar ${f.nome}`));
      }
      acoes.push(botaoAcao('dados', 'Editar termos e limites', `Editar termos e limites de ${f.nome}`));
      acoes.push(linhaMotivo(idTestar, motivoTestar));
      if (f.situacao !== 'ATIVO') acoes.push(linhaMotivo(idAtivar, motivoAtivar));
      const dado = (rotulo, ...valor) => [el('dt', {}, rotulo), el('dd', {}, ...valor)];
      return el('section', { class: 'itg-fornecedor', 'data-fornecedor': f.codigo, 'aria-labelledby': `itg-titulo-${f.codigo}` },
        el('div', { class: 'itg-cabecalho' },
          el('h4', { id: `itg-titulo-${f.codigo}`, tabindex: '-1' }, f.nome),
          el('span', { class: CLASSE_SITUACAO[f.situacao] }, ROTULO_SITUACAO[f.situacao])),
        el('p', { class: 'itg-uso' }, f.uso),
        el('dl', { class: 'itg-dados' },
          ...dado('Chave', ...(c
            ? [el('span', {}, 'final ', el('span', { class: 'itg-final' }, c.final)),
              el('span', { class: 'itg-detalhe' }, `Escopo: ${ROTULO_ESCOPO[c.escopo]}. Salva em ${momento(c.em)} por ${c.por}.`)]
            : ['Nenhuma chave cadastrada.'])),
          ...dado('A geração usa', origem(f)),
          ...dado('Teste de conexão', ...(t
            ? [el('span', {}, `${t.resultado === 'SUCESSO' ? 'Aprovado' : 'Reprovado'} em ${momento(t.em)}${t.simulado ? ' (simulado)' : ''}.`),
              el('span', { class: 'itg-detalhe' }, t.mensagem, t.comChaveAtual ? '' : ' Feito com a chave anterior: teste de novo.')]
            : ['Ainda não testado.'])),
          ...dado('Uso comercial', ROTULO_USO[f.usoComercial]),
          ...dado('Termos', f.observacoesTermos ?? 'Sem observações.'),
          ...dado('Região', f.regiao ?? 'Não informada.'),
          ...dado('Limites', f.limites ?? 'Não informados.'),
          ...dado('Última conferência', f.conferidoEm ? f.conferidoEm.split('-').reverse().join('/') : 'Ainda não conferido.')),
        el('div', { class: 'itg-acoes', role: 'group', 'aria-label': `Ações de ${f.nome}` }, ...acoes));
    }));
  }

  /* ===== Chave ===== */
  const dialogoChave = document.querySelector('#dialogo-itg-chave');
  const campoChave = dialogoChave.querySelector('#itg-chave');
  const erroChave = dialogoChave.querySelector('#itg-erro-chave');
  const resumoChave = dialogoChave.querySelector('#itg-erros-chave');
  const ajudaChave = dialogoChave.querySelector('#itg-ajuda-chave');
  let editando = null;

  function abrirChave(f, origemFoco) {
    editando = f;
    campoChave.value = '';
    limparErroCampo(campoChave, erroChave);
    resumoChave.hidden = true;
    for (const opcao of dialogoChave.querySelectorAll('input[name="itg-escopo"]')) opcao.checked = opcao.value === (f.credencial?.escopo ?? 'TENANT');
    dialogoChave.querySelector('#titulo-itg-chave').textContent = `${f.credencial ? 'Trocar a chave de ' : 'Cadastrar a chave de '}${f.nome}`;
    ajudaChave.textContent = f.situacao === 'ATIVO'
      ? 'Trocar a chave de um fornecedor ativo o devolve a pendente: teste a conexão e ative de novo.'
      : 'Depois de salvar, teste a conexão e ative o fornecedor.';
    abrirDialogo(dialogoChave, origemFoco);
    campoChave.focus();
  }
  campoChave.addEventListener('input', () => limparErroCampo(campoChave, erroChave));
  // A chave nunca fica na página: o campo é limpo ao fechar, salvo ou não.
  dialogoChave.addEventListener('close', () => { campoChave.value = ''; });

  dialogoChave.querySelector('form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const botao = evento.submitter ?? dialogoChave.querySelector('[data-itg-salvar-chave]');
    if (!editando || estaOcupado(botao)) return;
    const motivo = motivoChave(campoChave.value);
    if (motivo) {
      mostrarErroCampo(campoChave, erroChave, motivo);
      mostrarResumo(resumoChave, 'Erro: corrija o campo marcado. Nada foi salvo.');
      campoChave.focus();
      return;
    }
    marcarOcupado(botao);
    await espera(600);
    liberar(botao);
    const troca = Boolean(editando.credencial);
    const escopo = dialogoChave.querySelector('input[name="itg-escopo"]:checked')?.value ?? 'TENANT';
    // Só o final fica; a marca "recusada" guarda o que o teste simulado do painel faria com essa chave.
    editando.credencial = { final: campoChave.value.trim().slice(-4), escopo, em: new Date(), por: 'Alex Moura', recusada: /recusada/i.test(campoChave.value) };
    if (editando.teste) editando.teste.comChaveAtual = false;
    if (editando.situacao === 'ATIVO') editando.situacao = 'PENDENTE';
    campoChave.value = '';
    dialogoChave.alterado = false;
    dialogoChave.close('salvo');
    renderizar();
    lista.querySelector(`[data-fornecedor="${editando.codigo}"] [data-itg-acao="testar"]`)?.focus();
    mostrarToast({ tipo: 'sucesso', titulo: troca ? 'Chave trocada' : 'Chave cadastrada', texto: `${editando.nome}: chave de final ${editando.credencial.final} guardada cifrada. Teste a conexão e ative para a geração usar esta chave.`, grupo: 'integracoes' });
  });

  /* ===== Termos e limites ===== */
  const dialogoDados = document.querySelector('#dialogo-itg-dados');
  const resumoDados = dialogoDados.querySelector('#itg-erros-dados');
  const CAMPOS = ['observacoesTermos', 'regiao', 'limites', 'conferidoEm'];
  const campo = (nome) => dialogoDados.querySelector(`#itg-${nome}`);
  const erroDe = (nome) => dialogoDados.querySelector(`#itg-erro-${nome}`);
  for (const nome of CAMPOS) campo(nome).addEventListener('input', () => limparErroCampo(campo(nome), erroDe(nome)));

  function abrirDados(f, origemFoco) {
    editando = f;
    resumoDados.hidden = true;
    for (const nome of CAMPOS) limparErroCampo(campo(nome), erroDe(nome));
    dialogoDados.querySelector('#titulo-itg-dados').textContent = `Termos e limites de ${f.nome}`;
    dialogoDados.querySelector('#itg-uso').value = f.usoComercial;
    campo('observacoesTermos').value = f.observacoesTermos ?? '';
    campo('regiao').value = f.regiao ?? '';
    campo('limites').value = f.limites ?? '';
    campo('conferidoEm').value = f.conferidoEm ?? '';
    abrirDialogo(dialogoDados, origemFoco);
    dialogoDados.querySelector('#itg-uso').focus();
  }

  dialogoDados.querySelector('form').addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const botao = evento.submitter ?? dialogoDados.querySelector('[data-itg-salvar-dados]');
    if (!editando || estaOcupado(botao)) return;
    const erros = {};
    if (campo('observacoesTermos').value.trim().length > LIMITES.observacoesTermos) erros.observacoesTermos = `Termos: no máximo ${LIMITES.observacoesTermos} caracteres.`;
    if (campo('regiao').value.trim().length > LIMITES.regiao) erros.regiao = `Região: no máximo ${LIMITES.regiao} caracteres.`;
    if (campo('limites').value.trim().length > LIMITES.limites) erros.limites = `Limites: no máximo ${LIMITES.limites} caracteres.`;
    const data = campo('conferidoEm').value.trim();
    if (data && motivoDataConferencia(data)) erros.conferidoEm = motivoDataConferencia(data);
    for (const nome of CAMPOS) if (erros[nome]) mostrarErroCampo(campo(nome), erroDe(nome), erros[nome]);
    const primeiro = CAMPOS.find((nome) => erros[nome]);
    if (primeiro) {
      mostrarResumo(resumoDados, 'Erro: corrija os campos marcados. Nada foi salvo.');
      campo(primeiro).focus();
      return;
    }
    marcarOcupado(botao);
    await espera(600);
    liberar(botao);
    const vazioNulo = (valor) => valor.trim() || null;
    Object.assign(editando, {
      usoComercial: dialogoDados.querySelector('#itg-uso').value,
      observacoesTermos: vazioNulo(campo('observacoesTermos').value),
      regiao: vazioNulo(campo('regiao').value),
      limites: vazioNulo(campo('limites').value),
      conferidoEm: data || null,
    });
    dialogoDados.alterado = false;
    dialogoDados.close('salvo');
    renderizar();
    lista.querySelector(`[data-fornecedor="${editando.codigo}"] [data-itg-acao="dados"]`)?.focus();
    mostrarToast({ tipo: 'sucesso', titulo: 'Dados salvos', texto: `Termos e limites de ${editando.nome} atualizados.`, grupo: 'integracoes' });
  });

  /* ===== Ações da lista ===== */
  lista.addEventListener('click', async (evento) => {
    const botao = evento.target.closest('[data-itg-acao]');
    if (!botao || botao.getAttribute('aria-disabled') === 'true' || !pode('administracao.integracoes')) return;
    const f = porCodigo(botao.closest('[data-fornecedor]').dataset.fornecedor);
    const acao = botao.dataset.itgAcao;
    const focarTitulo = () => lista.querySelector(`[data-fornecedor="${f.codigo}"] h4`)?.focus();
    if (acao === 'chave') abrirChave(f, botao);
    if (acao === 'dados') abrirDados(f, botao);
    if (acao === 'remover')
      abrirConfirmacao({
        titulo: `Remover a chave de ${f.nome}?`,
        descricao: `A chave de final ${f.credencial.final} é apagada do cofre e não pode ser recuperada.${f.situacao === 'ATIVO' ? ' O fornecedor volta para pendente e a geração deixa de usar esta chave.' : ''}`,
        rotulo: 'Remover chave',
        executar: () => {
          f.credencial = null;
          f.teste = null;
          if (f.situacao === 'ATIVO') f.situacao = 'PENDENTE';
          renderizar();
          focarTitulo();
          mostrarToast({ tipo: 'sucesso', titulo: 'Chave removida', texto: `${f.nome} está sem chave cadastrada.`, grupo: 'integracoes' });
        },
      }, botao);
    if (acao === 'desativar')
      abrirConfirmacao({
        titulo: `Desativar ${f.nome}?`,
        descricao: `As gerações com ${f.nome} passam a ser recusadas antes da chamada, com o motivo na tela de quem pediu. A chave continua guardada; para voltar, ative de novo; se a chave mudou, teste antes.`,
        rotulo: 'Desativar',
        executar: () => {
          f.situacao = 'DESATIVADO';
          renderizar();
          focarTitulo();
          mostrarToast({ tipo: 'sucesso', titulo: 'Fornecedor desativado', texto: `As gerações com ${f.nome} são recusadas até ele ser ativado de novo.`, grupo: 'integracoes' });
        },
      }, botao);
    if (acao === 'testar') {
      if (estaOcupado(botao)) return;
      marcarOcupado(botao);
      await espera(800);
      liberar(botao);
      // Simulado, como com o provedor falso: a chave que contém "recusada" reprova.
      const reprovada = Boolean(f.credencial.recusada);
      f.teste = {
        resultado: reprovada ? 'FALHA' : 'SUCESSO',
        mensagem: reprovada
          ? 'Teste simulado reprovado: o fornecedor recusou a chave (simulação, sem chamada).'
          : 'Teste simulado aprovado: ambiente com o provedor falso, sem chamada ao fornecedor.',
        em: new Date(), simulado: true, comChaveAtual: true,
      };
      renderizar();
      lista.querySelector(`[data-fornecedor="${f.codigo}"] [data-itg-acao="testar"]`)?.focus();
      mostrarToast({ tipo: reprovada ? 'erro' : 'sucesso', titulo: reprovada ? 'Conexão reprovada' : 'Conexão aprovada', texto: f.teste.mensagem, grupo: 'integracoes' });
    }
    if (acao === 'ativar') {
      if (estaOcupado(botao)) return;
      marcarOcupado(botao);
      await espera(600);
      liberar(botao);
      f.situacao = 'ATIVO';
      renderizar();
      lista.querySelector(`[data-fornecedor="${f.codigo}"] [data-itg-acao="desativar"]`)?.focus();
      mostrarToast({ tipo: 'sucesso', titulo: 'Fornecedor ativado', texto: `As próximas gerações com ${f.nome} usam a chave de final ${f.credencial.final}.`, grupo: 'integracoes' });
    }
  });

  /* ===== Navegação e troca de papel ===== */
  const irOriginal = irParaVista;
  irParaVista = function (nome, opcoes) {
    if (nome === 'administracao-integracoes') renderizar();
    irOriginal(nome, opcoes);
  };
  // As chaves novas entraram depois do primeiro aplicarPapel: aplica de novo para o menu.
  aplicarPapel();
  renderizar();
})();
