// Agenda do cliente e da barbearia, com edição, bloqueios e avaliações.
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
    function abrirFormulario(formulario) {
        const mensagem = formulario.querySelector('.mensagem-modal');
        if (mensagem) mensagem.hidden = true;
        formulario.closest('dialog').showModal();
    }

    // Monta uma ação com o identificador do agendamento correspondente.
    function botao(acao, id, rotulo, icone) {
        return `
            <button type="button" class="botao-acao-item acao-${acao}" data-acao="${acao}" data-id="${escapar(id)}">
                ${icone ? `<img src="../icons/icon-${icone}.svg" alt="" aria-hidden="true">` : ''}
                <span>${rotulo}</span>
            </button>
        `;
    }

    // Monta o cartão e oferece as ações permitidas para seu status.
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
                <ul class="lista-etiquetas-servicos" aria-label="Serviços agendados">${item.servicos.map(servico => `<li class="etiqueta-servico">${escapar(servico)}</li>`).join('')}</ul>
                <p class="endereco-barbearia">${escapar(ehBarbearia ? `WhatsApp: ${item.clienteTelefone}` : item.enderecoBarbearia)}</p>
                ${item.avaliacao?.comentario ? `<p class="comentario-avaliacao-cliente">${escapar(item.avaliacao.comentario)}</p>` : ''}
            </div>
            ${ehBarbearia ? '' : `<div class="coluna-data-valor"><span class="data-agendamento">${item.data} • ${item.hora}</span><strong class="valor-agendamento">${dados.formatarMoeda(item.valorTotal)}</strong></div>`}
            <div class="coluna-acoes-agendamento">${acoes}</div>`;
        return cartao;
    }

    // Atualiza a lista do cliente ou a agenda diária da própria barbearia.
    function renderizar() {
        const estado = dados.obterEstado();
        if (!ehBarbearia) {
            const itens = estado.agendamentos.filter(item => item.clienteId === sessao.usuarioId).sort((a, b) => {
                const ordem = Number(b.status === 'em-aberto') - Number(a.status === 'em-aberto');
                return ordem || (dados.dataISO(b.data) + b.hora).localeCompare(dados.dataISO(a.data) + a.hora);
            });
            listaCliente.replaceChildren(...itens.map(cartaoAgendamento));
            if (!itens.length) listaCliente.innerHTML = '<p class="estado-vazio-agenda">Você ainda não possui agendamentos. Escolha uma barbearia para começar.</p>';
            return;
        }
        const equipe = dados.listarBarbeiros(sessao.barbeariaId, false, estado);
        if (!equipe.some(item => item.id === barbeiroAtivo)) barbeiroAtivo = equipe[0]?.id;
        abas.replaceChildren(...equipe.map(item => {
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
        const agendamentos = estado.agendamentos.filter(item => item.barbeariaId === sessao.barbeariaId && item.barbeiroId === barbeiroAtivo && item.data === data);
        const bloqueios = estado.bloqueiosAgenda.filter(item => item.barbeariaId === sessao.barbeariaId && item.barbeiroId === barbeiroAtivo && item.data === data);
        const itens = [...agendamentos.map(item => ({ hora: item.hora, item })), ...bloqueios.map(item => ({ hora: item.inicio, item, bloqueio: true }))].sort((a, b) => a.hora.localeCompare(b.hora));
        listaLoja.replaceChildren(...itens.map(({ item, bloqueio }) => {
            if (!bloqueio) return cartaoAgendamento(item);
            const cartao = document.createElement('article');
            cartao.className = 'cartao-agendamento cartao-bloqueio';
            cartao.innerHTML = `<div class="coluna-horario-barbearia"><time class="horario-atendimento">${item.inicio}</time><span class="duracao-slot-barbearia">até ${item.fim}</span></div><div class="coluna-cliente-servicos"><h2 class="nome-cliente-agenda">${escapar(item.motivo)}</h2><span class="selo-bloqueio-agenda">Horário bloqueado</span></div><div class="coluna-acoes-agendamento">${botao('remover-bloqueio', item.id, 'liberar horário', 'excluir')}</div>`;
            return cartao;
        }));
        if (!itens.length) listaLoja.innerHTML = '<p class="estado-vazio-agenda">Nenhum atendimento ou bloqueio para este profissional nesta data.</p>';
    }

    // Oferece apenas serviços que o profissional escolhido realiza.
    function popularServicos(container, barbeariaId, ids = [], profissionalId) {
        const equipe = dados.listarBarbeiros(barbeariaId);
        const profissional = equipe.find(item => item.id === profissionalId);
        const servicos = dados.listarServicos(barbeariaId).filter(item => !profissional || profissional.servicosIds.includes(item.id));
        container.replaceChildren(...servicos.map((item, indice) => {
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
    function popularEquipe(seletor) {
        seletor.replaceChildren(...dados.listarBarbeiros(sessao.barbeariaId).map(item => new Option(item.nome, item.id, false, item.id === barbeiroAtivo)));
    }

    const selecionados = container => [...document.querySelectorAll(`#${container} input:checked`)].map(campo => campo.value);
    // O clique sobe até a página, inclusive nos cartões criados depois.
    pagina.addEventListener('click', evento => {
        const botao = evento.target.closest('[data-acao]');
        if (!botao) return;
        const { acao, id } = botao.dataset;
        try {
            if (acao === 'remover-bloqueio') dados.removerBloqueio(id);
            else if (acao === 'cancelar') { if (!confirm('Deseja cancelar este agendamento?')) return; dados.cancelarAgendamento(id); }
            else if (acao === 'concluir') dados.concluirAgendamento(id);
            else {
                const item = dados.obterEstado().agendamentos.find(item => item.id === id);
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
    function atualizarEstrelas() {
        document.querySelectorAll('#seletor-estrelas button').forEach(botao => {
            const selecionado = Number(botao.dataset.nota) <= nota;
            botao.classList.toggle('ativo', selecionado);
            botao.setAttribute('aria-pressed', String(selecionado));
        });
    }
    document.querySelectorAll('#seletor-estrelas button').forEach(botao => botao.addEventListener('click', () => { nota = Number(botao.dataset.nota); atualizarEstrelas(); }));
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
        abas.addEventListener('click', evento => { const botao = evento.target.closest('[data-barbeiro-id]'); if (botao) { barbeiroAtivo = botao.dataset.barbeiroId; renderizar(); } });
        document.getElementById('botao-dia-anterior').addEventListener('click', () => { dataAgenda.setDate(dataAgenda.getDate() - 1); renderizar(); });
        document.getElementById('botao-proximo-dia').addEventListener('click', () => { dataAgenda.setDate(dataAgenda.getDate() + 1); renderizar(); });
        document.getElementById('botao-hoje').addEventListener('click', () => { dataAgenda = new Date(); renderizar(); });
        document.getElementById('seletor-data-oculta').addEventListener('change', evento => { if (evento.target.value) { dataAgenda = new Date(evento.target.value + 'T00:00:00'); renderizar(); } });

        const seletorManual = document.getElementById('balcao-barbeiro');
        const opcoesManual = document.getElementById('opcoes-balcao-servicos');
        document.getElementById('botao-abrir-modal-balcao').addEventListener('click', () => {
            formularioManual.reset();
            popularEquipe(seletorManual);
            popularServicos(opcoesManual, sessao.barbeariaId, [], seletorManual.value);
            document.getElementById('balcao-data').value = dados.dataISO(dataAgenda);
            abrirFormulario(formularioManual);
        });
        seletorManual.addEventListener('change', () => popularServicos(opcoesManual, sessao.barbeariaId, [], seletorManual.value));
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
        document.getElementById('botao-abrir-modal-bloqueio').addEventListener('click', () => {
            formularioBloqueio.reset();
            popularEquipe(document.getElementById('bloqueio-barbeiro'));
            document.getElementById('bloqueio-data').value = dados.dataISO(dataAgenda);
            abrirFormulario(formularioBloqueio);
        });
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
