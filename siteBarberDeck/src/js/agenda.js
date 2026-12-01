// Agenda do cliente e da barbearia, com edição, bloqueios e avaliações.
/* Recebe: evento de DOMContentLoaded, sem usar seu parâmetro.
 * Faz: Prepara a agenda e liga edição, cancelamento, avaliação e bloqueios.
 * Retorna: Promise sem valor. */
document.addEventListener('DOMContentLoaded', async () => {
    const dados = window.DadosBarberDeck;
    const ui = window.InterfaceBarberDeck;
    const escapar = ui.escaparHTML;
    if (!await dados.pronto || !ui.exigirSessao()) return;
    const sessao = dados.obterSessao();
    const ehBarbearia = sessao.tipo === 'barbearia';
    const pagina = document.getElementById('container-pagina-agenda');
    pagina.dataset.modoAgenda = sessao.tipo;
    document.getElementById('visao-agenda-cliente').hidden = ehBarbearia;
    document.getElementById('visao-agenda-barbearia').hidden = !ehBarbearia;
    let dataAgenda = new Date();
    let barbeiroAtivo = null;
    let agendamentoEditado = null;
    let agendamentoAvaliado = null;
    let nota = 5;
    const chaveFiltro = `barberdeck_agenda_${sessao.tipo}_${sessao.usuarioId}`;

    // A data e o profissional são escolhas temporárias desta aba e desta conta.
    /* Recebe: nenhum argumento.
     * Faz: Recupera a data e o profissional salvos para a conta nesta aba.
     * Retorna: nenhum valor; atualiza as escolhas ou mantém os valores iniciais. */
    function restaurarFiltro() {
        if (!ehBarbearia) return;
        try {
            const filtro = JSON.parse(sessionStorage.getItem(chaveFiltro));
            if (filtro?.data && dados.dataISO(filtro.data) === filtro.data) {
                dataAgenda = new Date(filtro.data + 'T00:00:00');
                barbeiroAtivo = filtro.barbeiroId;
            }
        } catch {
            // Sem um filtro válido, a agenda abre no dia atual.
        }
    }

    // Fechar a aba elimina este filtro; os agendamentos continuam no localStorage.
    /* Recebe: nenhum argumento.
     * Faz: Grava a data e o profissional selecionados no sessionStorage.
     * Retorna: nenhum valor; mantém o filtro nesta aba. */
    function guardarFiltro() {
        try {
            sessionStorage.setItem(chaveFiltro, JSON.stringify({
                data: dados.dataISO(dataAgenda), barbeiroId: barbeiroAtivo
            }));
        } catch {
            // A agenda continua funcionando se o navegador não puder guardar a preferência.
        }
    }

    const listaCliente = document.getElementById('lista-agendamentos-cliente');
    const listaLoja = document.getElementById('lista-agendamentos-barbearia');
    const abas = document.getElementById('abas-barbeiros-agenda');
    const mensagemPagina = document.getElementById('mensagem-agenda');
    const formularioEdicao = document.getElementById('formulario-modal-agenda');
    const formularioManual = document.getElementById('formulario-agendamento-manual');
    const formularioBloqueio = document.getElementById('formulario-bloqueio-agenda');
    const formularioAvaliacao = document.getElementById('formulario-avaliacao-agenda');

    // Mostra o erro dentro do formulário que tentou salvar.
    /* Recebe: formulário e objeto de erro.
     * Faz: Encontra ou cria o espaço da mensagem e mostra o erro.
     * Retorna: nenhum valor; altera a mensagem do formulário. */
    function erroFormulario(formulario, erro) {
        let mensagem = formulario.querySelector('.mensagem-modal');
        if (!mensagem) {
            mensagem = document.createElement('p');
            mensagem.className = 'mensagem-modal';
            mensagem.setAttribute('role', 'alert');
            formulario.prepend(mensagem);
        }
        ui.exibirMensagem(mensagem, erro.message);
    }

    // Abre o diálogo e esconde uma mensagem antiga, se houver.
    /* Recebe: elemento do formulário.
     * Faz: Limpa o aviso antigo e abre o diálogo que contém o formulário.
     * Retorna: nenhum valor; abre a janela. */
    function abrirFormulario(formulario) {
        const mensagem = formulario.querySelector('.mensagem-modal');
        if (mensagem) mensagem.hidden = true;
        formulario.closest('dialog').showModal();
    }

    // Monta uma ação com o identificador do agendamento correspondente.
    /* Recebe: ação, identificador da reserva, texto e ícone opcional.
     * Faz: Monta o HTML de um botão com os dados usados no clique.
     * Retorna: string com o HTML do botão. */
    function botao(acao, id, rotulo, icone) {
        return `
            <button type="button" class="botao-acao-item acao-${acao}" data-acao="${acao}" data-id="${escapar(id)}">
                ${icone ? `<img src="../icons/icon-${icone}.svg" alt="" aria-hidden="true">` : ''}
                <span>${rotulo}</span>
            </button>
        `;
    }

    // Monta o cartão e oferece as ações permitidas para seu status.
    /* Recebe: objeto do agendamento.
     * Faz: Cria o cartão e as ações permitidas para o perfil e o status.
     * Retorna: elemento HTML do cartão. */
    function cartaoAgendamento(item) {
        const aberto = item.status === 'em-aberto';
        const rotulo = { 'em-aberto': 'Em aberto', concluido: 'Concluído', cancelado: 'Cancelado' }[item.status];
        let acoes = '';
        if (aberto) acoes = botao('cancelar', item.id, 'cancelar', 'excluir') + botao('editar', item.id, 'editar', 'editar') + (ehBarbearia ? botao('concluir', item.id, 'concluir', 'check') : '');
        if (!ehBarbearia && item.status === 'concluido') acoes = item.avaliacao ? `<span class="selo-ja-avaliado">★ ${item.avaliacao.nota} • Avaliado</span>` : botao('avaliar', item.id, '★ Avaliar');
        const cartao = document.createElement('article');
        cartao.className = `cartao-agendamento ${ehBarbearia ? 'cartao-barbearia' : 'cartao-cliente'} ${aberto ? 'em-aberto' : 'concluido'}`;
        cartao.dataset.id = item.id;
        cartao.innerHTML = `
            ${ehBarbearia ? `<div class="coluna-horario-barbearia"><time class="horario-atendimento">${item.hora}</time><span class="duracao-slot-barbearia">${item.duracaoTotal} min • ${dados.formatarMoeda(item.valorTotal)}</span></div>` : ''}
            <div class="${ehBarbearia ? 'coluna-cliente-servicos' : 'coluna-principal-agendamento'}">
                <div class="linha-titulo-agendamento">
                    <h2 class="${ehBarbearia ? 'nome-cliente-agenda' : 'nome-estabelecimento'}">${escapar(ehBarbearia ? item.clienteNome : item.barbeariaNome)}</h2>
                    ${ehBarbearia ? '' : `<span class="nome-barbeiro-atendimento">${escapar(item.barbeiroNome)}</span>`}
                    <span class="selo-agendamento-${aberto ? 'aberto' : item.status}">${rotulo}</span>
                </div>
                <ul class="lista-etiquetas-servicos" aria-label="Serviços agendados">${item.servicos.map(/* Recebe: nome de um serviço em texto.
                 * Faz: Transforma o nome do serviço em uma etiqueta HTML.
                 * Retorna: string com o HTML da etiqueta. */ servico => `<li class="etiqueta-servico">${escapar(servico)}</li>`).join('')}</ul>
                <p class="endereco-barbearia">${escapar(ehBarbearia ? `WhatsApp: ${item.clienteTelefone}` : item.enderecoBarbearia)}</p>
                ${item.avaliacao?.comentario ? `<p class="comentario-avaliacao-cliente">${escapar(item.avaliacao.comentario)}</p>` : ''}
            </div>
            ${ehBarbearia ? '' : `<div class="coluna-data-valor"><span class="data-agendamento">${item.data} • ${item.hora}</span><strong class="valor-agendamento">${dados.formatarMoeda(item.valorTotal)}</strong></div>`}
            <div class="coluna-acoes-agendamento">${acoes}</div>`;
        return cartao;
    }

    // Atualiza a lista do cliente ou a agenda diária da própria barbearia.
    /* Recebe: nenhum argumento.
     * Faz: Atualiza a visão do cliente ou da barbearia e aplica os filtros da agenda.
     * Retorna: nenhum valor; atualiza as listas e os avisos. */
    function renderizar() {
        const estado = dados.obterEstado();
        if (!ehBarbearia) {
            const itens = estado.agendamentos.filter(/* Recebe: objeto de um agendamento.
             * Faz: Confere se a reserva pertence ao cliente conectado.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.clienteId === sessao.usuarioId).sort(/* Recebe: dois agendamentos para comparar.
             * Faz: Coloca as reservas em aberto primeiro e depois ordena por data e hora.
             * Retorna: número negativo, zero ou positivo indicando a ordem. */ (a, b) => {
                const ordem = Number(b.status === 'em-aberto') - Number(a.status === 'em-aberto');
                return ordem || (dados.dataISO(b.data) + b.hora).localeCompare(dados.dataISO(a.data) + a.hora);
            });
            listaCliente.replaceChildren(...itens.map(cartaoAgendamento));
            if (!itens.length) listaCliente.innerHTML = '<p class="estado-vazio-agenda">Você ainda não possui agendamentos. Escolha uma barbearia para começar.</p>';
            return;
        }
        const equipe = dados.listarBarbeiros(sessao.barbeariaId, false, estado);
        if (!equipe.some(/* Recebe: objeto de um profissional.
         * Faz: Confere se o profissional selecionado ainda está na equipe.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === barbeiroAtivo)) barbeiroAtivo = equipe[0]?.id;
        abas.replaceChildren(...equipe.map(/* Recebe: objeto de um profissional.
         * Faz: Cria o botão do profissional e marca se ele está selecionado.
         * Retorna: elemento li com o botão do profissional. */ item => {
            const linha = document.createElement('li');
            const botao = document.createElement('button');
            botao.type = 'button';
            botao.className = 'botao-aba-barbeiro';
            botao.classList.toggle('ativo', item.id === barbeiroAtivo);
            botao.setAttribute('aria-pressed', String(item.id === barbeiroAtivo));
            botao.dataset.barbeiroId = item.id;
            botao.textContent = item.nome;
            linha.append(botao);
            return linha;
        }));
        const data = dados.formatarData(dataAgenda);
        document.getElementById('rotulo-data-agenda').textContent = `${dados.dataISO(dataAgenda) === dados.dataISO() ? 'HOJE ' : ''}(${data})`;
        document.getElementById('seletor-data-oculta').value = dados.dataISO(dataAgenda);
        guardarFiltro();
        const agendamentos = estado.agendamentos.filter(/* Recebe: objeto de um agendamento.
         * Faz: Confere unidade, profissional e data da reserva.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId === sessao.barbeariaId && item.barbeiroId === barbeiroAtivo && item.data === data);
        const bloqueios = estado.bloqueiosAgenda.filter(/* Recebe: objeto de um bloqueio.
         * Faz: Confere unidade, profissional e data do bloqueio.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId === sessao.barbeariaId && item.barbeiroId === barbeiroAtivo && item.data === data);
        const itens = [...agendamentos.map(/* Recebe: objeto de um agendamento.
         * Faz: Junta a hora e os dados da reserva para montar a agenda.
         * Retorna: objeto com hora, item. */ item => ({ hora: item.hora, item })), ...bloqueios.map(/* Recebe: objeto de um bloqueio.
         * Faz: Junta a hora e os dados do bloqueio e identifica esse tipo de item.
         * Retorna: objeto com hora, item, bloqueio. */ item => ({ hora: item.inicio, item, bloqueio: true }))].sort(/* Recebe: dois itens da agenda.
         * Faz: Ordena atendimentos e bloqueios pelo horário.
         * Retorna: número negativo, zero ou positivo indicando a ordem. */ (a, b) => a.hora.localeCompare(b.hora));
        listaLoja.replaceChildren(...itens.map(/* Recebe: objeto com os dados do item e indicação de bloqueio.
         * Faz: Monta o cartão de atendimento ou de bloqueio.
         * Retorna: elemento HTML do cartão. */ ({ item, bloqueio }) => {
            if (!bloqueio) return cartaoAgendamento(item);
            const cartao = document.createElement('article');
            cartao.className = 'cartao-agendamento cartao-bloqueio';
            cartao.innerHTML = `<div class="coluna-horario-barbearia"><time class="horario-atendimento">${item.inicio}</time><span class="duracao-slot-barbearia">até ${item.fim}</span></div><div class="coluna-cliente-servicos"><h2 class="nome-cliente-agenda">${escapar(item.motivo)}</h2><span class="selo-bloqueio-agenda">Horário bloqueado</span></div><div class="coluna-acoes-agendamento">${botao('remover-bloqueio', item.id, 'liberar horário', 'excluir')}</div>`;
            return cartao;
        }));
        if (!itens.length) listaLoja.innerHTML = '<p class="estado-vazio-agenda">Nenhum atendimento ou bloqueio para este profissional nesta data.</p>';
    }

    // Oferece apenas serviços que o profissional escolhido realiza.
    /* Recebe: contêiner, barbearia, serviços marcados e profissional opcional.
     * Faz: Monta as opções de serviços disponíveis para a edição ou reserva manual.
     * Retorna: nenhum valor; preenche o contêiner. */
    function popularServicos(container, barbeariaId, ids = [], profissionalId) {
        const equipe = dados.listarBarbeiros(barbeariaId);
        const profissional = equipe.find(/* Recebe: objeto de um profissional.
         * Faz: Confere se o identificador é o do profissional escolhido.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === profissionalId);
        const servicos = dados.listarServicos(barbeariaId).filter(/* Recebe: item da lista.
         * Faz: Confere se o profissional atende ao serviço selecionado.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => !profissional || profissional.servicosIds.includes(item.id));
        container.replaceChildren(...servicos.map(/* Recebe: objeto de um serviço e posição na lista.
         * Faz: Cria o checkbox do serviço e marca a seleção inicial.
         * Retorna: elemento label com o checkbox e o nome do serviço. */ (item, indice) => {
            const rotulo = document.createElement('label');
            rotulo.className = 'opcao-seletor-modal';
            const campo = document.createElement('input');
            campo.type = 'checkbox';
            campo.name = 'servicos_modal';
            campo.value = item.id;
            campo.checked = ids.length ? ids.includes(item.id) : indice === 0;
            const texto = document.createElement('span');
            texto.textContent = `${item.nome} (${dados.formatarMoeda(item.preco)})`;
            rotulo.append(campo, texto);
            return rotulo;
        }));
        if (!servicos.length) container.textContent = 'Nenhum serviço disponível. Cadastre serviços e vincule-os ao profissional no painel.';
    }

    // Preenche o seletor com os profissionais da própria equipe.
    /* Recebe: elemento select de profissionais.
     * Faz: Preenche as opções com a equipe da barbearia.
     * Retorna: nenhum valor; atualiza o select. */
    function popularEquipe(seletor) {
        seletor.replaceChildren(...dados.listarBarbeiros(sessao.barbeariaId).map(/* Recebe: item da lista.
         * Faz: Transforma o dado em uma opção do campo select ou datalist.
         * Retorna: elemento option. */ item => new Option(item.nome, item.id, false, item.id === barbeiroAtivo)));
    }

    /* Recebe: identificador do contêiner de opções.
     * Faz: Lê os valores dos inputs marcados nesse contêiner.
     * Retorna: array de identificadores selecionados. */
    const selecionados = container => [...document.querySelectorAll(`#${container} input:checked`)].map(/* Recebe: elemento do campo.
     * Faz: Lê o valor do campo selecionado.
     * Retorna: string. */ campo => campo.value);
    // O clique sobe até a página, inclusive nos cartões criados depois.
    /* Recebe: evento de click.
     * Faz: Identifica o botão acionado e executa a ação correspondente no cadastro ou na agenda.
     * Retorna: nenhum valor. */
    pagina.addEventListener('click', evento => {
        const botao = evento.target.closest('[data-acao]');
        if (!botao) return;
        const { acao, id } = botao.dataset;
        try {
            if (acao === 'remover-bloqueio') dados.removerBloqueio(id);
            else if (acao === 'cancelar') { if (!confirm('Deseja cancelar este agendamento?')) return; dados.cancelarAgendamento(id); }
            else if (acao === 'concluir') dados.concluirAgendamento(id);
            else {
                const item = dados.obterEstado().agendamentos.find(/* Recebe: objeto de um agendamento.
                 * Faz: Procura a reserva do botão acionado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id);
                if (acao === 'editar') {
                    agendamentoEditado = item;
                    document.getElementById('editar-data').value = dados.dataISO(item.data);
                    document.getElementById('editar-horario').value = item.hora;
                    popularServicos(document.getElementById('opcoes-editar-servicos'), item.barbeariaId, item.servicosIds, item.barbeiroId);
                    abrirFormulario(formularioEdicao);
                }
                if (acao === 'avaliar') {
                    agendamentoAvaliado = item.id;
                    nota = 5;
                    formularioAvaliacao.reset();
                    atualizarEstrelas();
                    document.getElementById('subtitulo-modal-avaliacao').textContent = `Avalie seu atendimento com ${item.barbeiroNome} em ${item.barbeariaNome}.`;
                    abrirFormulario(formularioAvaliacao);
                }
            }
            renderizar();
        } catch (erro) { ui.exibirMensagem(mensagemPagina, erro.message); }
    });

    // A mesma regra que cria reservas também confere uma edição.
    /* Recebe: evento de submit.
     * Faz: Confere as escolhas e solicita a criação ou edição da reserva.
     * Retorna: nenhum valor. */
    formularioEdicao.addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            dados.salvarAgendamento({
                ...agendamentoEditado,
                servicosIds: selecionados('opcoes-editar-servicos'),
                data: document.getElementById('editar-data').value,
                hora: document.getElementById('editar-horario').value
            }, agendamentoEditado.id);
            formularioEdicao.closest('dialog').close();
            renderizar();
        } catch (erro) { erroFormulario(formularioEdicao, erro); }
    });

    // Pinta as estrelas até a nota escolhida pelo cliente.
    /* Recebe: nenhum argumento.
     * Faz: Marca visualmente as estrelas de acordo com a nota escolhida.
     * Retorna: nenhum valor; atualiza os controles da avaliação. */
    function atualizarEstrelas() {
        document.querySelectorAll('#seletor-estrelas button').forEach(/* Recebe: elemento do botão.
         * Faz: Atualiza classes e atributos visuais do item conforme a seleção.
         * Retorna: nenhum valor. */ botao => {
            const selecionado = Number(botao.dataset.nota) <= nota;
            botao.classList.toggle('ativo', selecionado);
            botao.setAttribute('aria-pressed', String(selecionado));
        });
    }
    document.querySelectorAll('#seletor-estrelas button').forEach(/* Recebe: elemento do botão.
     * Faz: Liga o evento e a ação do controle atual.
     * Retorna: nenhum valor. */ botao => botao.addEventListener('click', /* Recebe: evento de click, sem usar seu parâmetro.
     * Faz: Escolhe a nota e atualiza as estrelas da avaliação.
     * Retorna: nenhum valor. */ () => { nota = Number(botao.dataset.nota); atualizarEstrelas(); }));
    /* Recebe: evento de submit.
     * Faz: Grava a nota e o comentário do atendimento selecionado.
     * Retorna: nenhum valor. */
    formularioAvaliacao.addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            dados.avaliarAgendamento(agendamentoAvaliado, nota, document.getElementById('avaliacao-comentario').value);
            formularioAvaliacao.closest('dialog').close();
            renderizar();
        } catch (erro) { erroFormulario(formularioAvaliacao, erro); }
    });

    // Os controles de equipe, balcão e bloqueio só ficam ativos para a barbearia.
    if (ehBarbearia) {
        /* Recebe: evento de click.
         * Faz: Seleciona o profissional usado no filtro da agenda.
         * Retorna: nenhum valor. */
        abas.addEventListener('click', evento => { const botao = evento.target.closest('[data-barbeiro-id]'); if (botao) { barbeiroAtivo = botao.dataset.barbeiroId; renderizar(); } });
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Altera o dia consultado e refaz a agenda.
         * Retorna: nenhum valor. */
        document.getElementById('botao-dia-anterior').addEventListener('click', () => { dataAgenda.setDate(dataAgenda.getDate() - 1); renderizar(); });
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Altera o dia consultado e refaz a agenda.
         * Retorna: nenhum valor. */
        document.getElementById('botao-proximo-dia').addEventListener('click', () => { dataAgenda.setDate(dataAgenda.getDate() + 1); renderizar(); });
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Altera o dia consultado e refaz a agenda.
         * Retorna: nenhum valor. */
        document.getElementById('botao-hoje').addEventListener('click', () => { dataAgenda = new Date(); renderizar(); });
        /* Recebe: evento de change.
         * Faz: Altera o dia consultado e refaz a agenda.
         * Retorna: nenhum valor. */
        document.getElementById('seletor-data-oculta').addEventListener('change', evento => { if (evento.target.value) { dataAgenda = new Date(evento.target.value + 'T00:00:00'); renderizar(); } });

        const seletorManual = document.getElementById('balcao-barbeiro');
        const opcoesManual = document.getElementById('opcoes-balcao-servicos');
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Limpa o formulário, preenche equipe e serviços e abre o agendamento de balcão.
         * Retorna: nenhum valor. */
        document.getElementById('botao-abrir-modal-balcao').addEventListener('click', () => {
            formularioManual.reset();
            popularEquipe(seletorManual);
            popularServicos(opcoesManual, sessao.barbeariaId, [], seletorManual.value);
            document.getElementById('balcao-data').value = dados.dataISO(dataAgenda);
            abrirFormulario(formularioManual);
        });
        /* Recebe: evento de change, sem usar seu parâmetro.
         * Faz: Monta as opções de serviços disponíveis para a edição ou reserva manual.
         * Retorna: nenhum valor; preenche o contêiner. */
        seletorManual.addEventListener('change', () => popularServicos(opcoesManual, sessao.barbeariaId, [], seletorManual.value));
        /* Recebe: evento de submit.
         * Faz: Confere as escolhas e solicita a criação ou edição da reserva.
         * Retorna: nenhum valor. */
        formularioManual.addEventListener('submit', evento => {
            evento.preventDefault();
            try {
                const item = dados.salvarAgendamento({
                    barbeariaId: sessao.barbeariaId,
                    barbeiroId: seletorManual.value,
                    clienteNome: document.getElementById('balcao-nome-cliente').value,
                    clienteTelefone: document.getElementById('balcao-telefone-cliente').value,
                    servicosIds: selecionados('opcoes-balcao-servicos'),
                    data: document.getElementById('balcao-data').value,
                    hora: document.getElementById('balcao-horario').value
                });
                barbeiroAtivo = item.barbeiroId;
                dataAgenda = new Date(dados.dataISO(item.data) + 'T00:00:00');
                formularioManual.closest('dialog').close();
                renderizar();
            } catch (erro) { erroFormulario(formularioManual, erro); }
        });
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Limpa o formulário, preenche equipe e data e abre a janela de bloqueio.
         * Retorna: nenhum valor. */
        document.getElementById('botao-abrir-modal-bloqueio').addEventListener('click', () => {
            formularioBloqueio.reset();
            popularEquipe(document.getElementById('bloqueio-barbeiro'));
            document.getElementById('bloqueio-data').value = dados.dataISO(dataAgenda);
            abrirFormulario(formularioBloqueio);
        });
        /* Recebe: evento de submit.
         * Faz: Grava o bloqueio do profissional no intervalo informado.
         * Retorna: nenhum valor. */
        formularioBloqueio.addEventListener('submit', evento => {
            evento.preventDefault();
            try {
                dados.salvarBloqueio({
                    barbeiroId: document.getElementById('bloqueio-barbeiro').value,
                    data: document.getElementById('bloqueio-data').value,
                    inicio: document.getElementById('bloqueio-inicio').value,
                    fim: document.getElementById('bloqueio-fim').value,
                    motivo: document.getElementById('bloqueio-motivo').value
                });
                barbeiroAtivo = document.getElementById('bloqueio-barbeiro').value;
                dataAgenda = new Date(document.getElementById('bloqueio-data').value + 'T00:00:00');
                formularioBloqueio.closest('dialog').close();
                renderizar();
            } catch (erro) { erroFormulario(formularioBloqueio, erro); }
        });
    }
    restaurarFiltro();
    renderizar();
});
