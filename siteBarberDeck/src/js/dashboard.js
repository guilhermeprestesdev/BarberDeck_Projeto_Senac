// Esta tela reúne os indicadores, o expediente e o catálogo da barbearia.
/* Recebe: evento de DOMContentLoaded, sem usar seu parâmetro.
 * Faz: Prepara a gestão da barbearia, os cadastros e os indicadores.
 * Retorna: Promise sem valor. */
document.addEventListener('DOMContentLoaded', async () => {
    const dados = window.DadosBarberDeck;
    const ui = window.InterfaceBarberDeck;
    if (!await dados.pronto || !ui.exigirSessao('barbearia')) return;

    // A sessão define a barbearia. Um parâmetro da URL não pode trocar essa conta.
    const lojaId = dados.obterSessao().barbeariaId;
    const mensagem = document.getElementById('mensagem-painel');
    const formularioServico = document.getElementById('formulario-modal-servico');
    const formularioBarbeiro = document.getElementById('formulario-modal-barbeiro');
    const mesAno = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
    let aba = new URLSearchParams(location.search).get('aba') === 'servicos' ? 'servicos' : 'barbeiros';
    let idEditado = null;
    let foto = '../images/imagem-topo-client.jpg';
    let grafico = null;

    // O aviso é criado uma vez e reutilizado nas próximas tentativas.
    /* Recebe: elemento do formulário.
     * Faz: Encontra ou cria o espaço de retorno dentro desse formulário.
     * Retorna: elemento HTML usado para a mensagem. */
    function mensagemFormulario(formulario) {
        let elemento = formulario.querySelector('.mensagem-modal');
        if (!elemento) {
            elemento = document.createElement('p');
            elemento.className = 'mensagem-modal';
            elemento.setAttribute('role', 'alert');
            elemento.hidden = true;
            formulario.prepend(elemento);
        }
        return elemento;
    }

    // Troca a lista visível e informa ao teclado qual aba está selecionada.
    /* Recebe: nenhum argumento.
     * Faz: Mostra o painel da aba selecionada e ajusta seus controles.
     * Retorna: nenhum valor; altera as abas e o conteúdo visível. */
    function alternarAba() {
        for (const nome of ['barbeiros', 'servicos']) {
            const ativo = aba === nome;
            const botao = document.getElementById(`aba-${nome}`);
            botao.classList.toggle('ativo', ativo);
            botao.setAttribute('aria-selected', String(ativo));
            botao.tabIndex = ativo ? 0 : -1;
            document.getElementById(`secao-lista-${nome}`).hidden = !ativo;
        }
        document.getElementById('botao-adicionar-item').textContent =
            aba === 'barbeiros' ? '+ Adicionar Barbeiro' : '+ Adicionar Serviço';
    }

    // Os dois modelos HTML compartilham os mesmos botões de editar e excluir.
    /* Recebe: cartão, dados do cadastro e tipo do item.
     * Faz: Preenche os controles do cartão e associa seu identificador.
     * Retorna: nenhum valor; atualiza o cartão recebido. */
    function preencherControles(cartao, item, tipo) {
        cartao.dataset.id = item.id;
        cartao.classList.toggle('item-inativo', !item.ativo);
        const chave = cartao.querySelector('.seletor-status-item');
        chave.checked = item.ativo;
        chave.dataset.tipo = tipo;
        chave.dataset.id = item.id;
        chave.closest('label').setAttribute('aria-label', `Ativar ou desativar ${item.nome}`);
        for (const botao of cartao.querySelectorAll('[data-acao]')) {
            botao.dataset.tipo = tipo;
            botao.dataset.id = item.id;
            const acao = botao.dataset.acao === 'editar' ? 'Editar' : 'Excluir';
            botao.setAttribute('aria-label', `${acao} ${item.nome}`);
        }
    }

    // Clona o modelo e preenche os textos sem interpretar o nome como HTML.
    /* Recebe: objeto do profissional, estado e lista de serviços.
     * Faz: Clona o modelo e preenche os dados e os serviços do profissional.
     * Retorna: elemento HTML do cartão do profissional. */
    function criarCartaoBarbeiro(item, estado, servicos) {
        const cartao = document.getElementById('modelo-barbeiro-painel').content.firstElementChild.cloneNode(true);
        const imagem = cartao.querySelector('img');
        imagem.src = item.foto;
        imagem.alt = ui.descreverImagem(item.foto, item.nome);
        cartao.querySelector('.titulo-item-painel').textContent = item.nome;
        cartao.querySelector('.subtitulo-item-painel').textContent = item.especialidade;
        const atendimentos = estado.agendamentos.filter(/* Recebe: objeto de um agendamento.
         * Faz: Confere se o atendimento foi concluído pelo profissional do cartão.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ ag =>
            ag.barbeiroId === item.id && ag.status === 'concluido'
        ).length;
        const quantidadeServicos = item.servicosIds.filter(/* Recebe: identificador de um serviço.
         * Faz: Confere se o identificador ainda pertence a um serviço listado.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ id =>
            servicos.some(/* Recebe: objeto de um serviço.
             * Faz: Compara o identificador do serviço com o procurado.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ servico => servico.id === id)
        ).length;
        cartao.querySelector('.meta-item-painel').textContent =
            `${atendimentos} atendimentos • ${quantidadeServicos} serviço(s)`;
        preencherControles(cartao, item, 'barbeiro');
        return cartao;
    }

    // O preço é formatado só na saída; o valor salvo continua sendo um número.
    /* Recebe: objeto do serviço.
     * Faz: Clona o modelo e preenche nome, descrição, preço e duração.
     * Retorna: elemento HTML do cartão do serviço. */
    function criarCartaoServico(item) {
        const cartao = document.getElementById('modelo-servico-painel').content.firstElementChild.cloneNode(true);
        cartao.querySelector('.titulo-item-painel').textContent = item.nome;
        cartao.querySelector('.etiqueta-categoria-servico').textContent = item.categoria;
        cartao.querySelector('.etiqueta-duracao-servico').textContent = `${item.duracao} min`;
        cartao.querySelector('.subtitulo-item-painel').textContent = item.descricao || '';
        cartao.querySelector('.preco-item-servico').textContent = dados.formatarMoeda(item.preco);
        preencherControles(cartao, item, 'servico');
        return cartao;
    }

    // Uma lista vazia também precisa explicar ao usuário qual é o próximo passo.
    /* Recebe: identificador da lista, array de cartões e texto para lista vazia.
     * Faz: Substitui os itens da lista e mostra a mensagem quando não há resultados.
     * Retorna: nenhum valor; altera a lista. */
    function preencherLista(id, cartoes, textoVazio) {
        const lista = document.getElementById(id);
        lista.replaceChildren(...cartoes);
        if (!cartoes.length) {
            const item = document.createElement('li');
            item.className = 'estado-vazio-agenda';
            item.textContent = textoVazio;
            lista.append(item);
        }
    }

    // Chart.js desenha os números calculados pela camada de dados.
    /* Recebe: nenhum argumento.
     * Faz: Preenche o resumo numérico e desenha o gráfico quando Chart.js está disponível.
     * Retorna: nenhum valor; atualiza o gráfico e a lista. */
    function renderizarGrafico() {
        const resumo = dados.obterServicosDoMes(lojaId);
        const lista = document.getElementById('resumo-grafico-servicos');
        const moldura = document.getElementById('moldura-grafico');
        lista.replaceChildren(...resumo.map(/* Recebe: objeto com nome e quantidade de um serviço.
         * Faz: Monta uma linha com o nome e a quantidade de serviços realizados.
         * Retorna: elemento li com o resumo numérico. */ item => {
            const linha = document.createElement('li');
            linha.textContent = `${item.nome}: ${item.quantidade}`;
            return linha;
        }));
        if (!resumo.length) lista.textContent = 'Ainda não há atendimentos concluídos neste mês.';

        // Os números continuam visíveis mesmo se a internet não carregar a biblioteca.
        moldura.hidden = !window.Chart || !resumo.length;
        if (moldura.hidden) return;
        const estilo = getComputedStyle(document.documentElement);
        const configuracao = {
            type: 'bar',
            data: {
                labels: resumo.map(/* Recebe: item da lista.
                 * Faz: Extrai o nome que será mostrado na interface.
                 * Retorna: string. */ item => item.nome),
                datasets: [{
                    label: 'Quantidade realizada',
                    data: resumo.map(/* Recebe: objeto com nome e quantidade de um serviço.
                     * Faz: Extrai a quantidade de atendimentos usada na barra do gráfico.
                     * Retorna: número de ocorrências do serviço. */ item => item.quantidade),
                    backgroundColor: estilo.getPropertyValue('--destaque-principal').trim(),
                    borderRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: false,
                color: estilo.getPropertyValue('--texto-secundario').trim(),
                scales: {
                    x: { ticks: { color: estilo.getPropertyValue('--texto-secundario').trim() } },
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0, color: estilo.getPropertyValue('--texto-secundario').trim() }
                    }
                },
                plugins: { legend: { display: false } }
            }
        };
        if (grafico) grafico.destroy();
        grafico = new window.Chart(document.getElementById('grafico-servicos'), configuracao);
    }

    // Atualiza os indicadores e as listas depois de qualquer alteração nesta tela.
    /* Recebe: nenhum argumento.
     * Faz: Atualiza indicadores, serviços, profissionais e dados da barbearia conectada.
     * Retorna: nenhum valor; atualiza o painel. */
    function renderizar() {
        const estado = dados.obterEstado();
        const loja = dados.obterBarbeariaPrincipal(estado);
        document.getElementById('titulo-nome-barbearia').textContent = loja.nome;
        document.getElementById('endereco-resumo-painel').textContent =
            `${loja.logradouro} - ${loja.bairro}, ${loja.cidade}`;
        document.getElementById('mes-ano-referencia').textContent = mesAno.format(new Date());

        const status = document.getElementById('botao-status-barbearia');
        status.classList.toggle('aberta', loja.aberta);
        status.classList.toggle('fechada', !loja.aberta);
        status.setAttribute('aria-pressed', String(loja.aberta));
        document.getElementById('texto-status-barbearia').textContent =
            loja.aberta ? 'Barbearia aberta' : 'Barbearia fechada';

        const metricas = dados.obterMetricas(lojaId);
        document.getElementById('metrica-faturamento').textContent = dados.formatarMoeda(metricas.faturamento);
        document.getElementById('metrica-atendimentos').textContent = metricas.atendimentos;
        document.getElementById('metrica-ticket-medio').textContent = dados.formatarMoeda(metricas.ticketMedio);
        const comparativos = document.querySelectorAll('.comparativo-metrica');
        comparativos[0].textContent = metricas.crescimento === null
            ? 'Sem base de comparação no mês anterior'
            : `${metricas.crescimento.toFixed(1)}% em relação ao mês anterior`;
        comparativos[1].textContent =
            `${metricas.diferencaAtendimentos >= 0 ? '+' : ''}${metricas.diferencaAtendimentos} em relação ao mês anterior`;
        comparativos[2].textContent = 'Calculado sobre os atendimentos concluídos do mês';

        const barbeiros = dados.listarBarbeiros(lojaId, false, estado);
        const servicos = dados.listarServicos(lojaId, false, estado);
        preencherLista('lista-barbeiros-painel',
            barbeiros.map(/* Recebe: objeto de um profissional.
             * Faz: Monta o cartão do profissional com seus serviços e atendimentos.
             * Retorna: elemento HTML do cartão do profissional. */ item => criarCartaoBarbeiro(item, estado, servicos)),
            'Cadastre os serviços e adicione os profissionais da sua equipe.');
        preencherLista('lista-servicos-painel', servicos.map(criarCartaoServico),
            'Adicione os serviços oferecidos pela sua barbearia.');
        renderizarGrafico();
    }

    // O expediente salvo preenche os controles de cada dia da semana.
    /* Recebe: nenhum argumento.
     * Faz: Coloca o expediente salvo nos campos dos dias da semana.
     * Retorna: nenhum valor; preenche o formulário de horários. */
    function preencherHorarios() {
        const horarios = dados.obterHorarios(lojaId);
        document.querySelectorAll('.linha-dia-funcionamento').forEach(/* Recebe: elemento da linha de um dia da semana.
         * Faz: Preenche abertura, fechamento e estado ativo do dia.
         * Retorna: nenhum valor. */ linha => {
            const item = horarios[linha.dataset.dia];
            linha.querySelector('[type="checkbox"]').checked = item.ativo;
            linha.querySelector(`[name="inicio_${linha.dataset.dia}"]`).value = item.inicio;
            linha.querySelector(`[name="fim_${linha.dataset.dia}"]`).value = item.fim;
            linha.classList.toggle('dia-fechado', !item.ativo);
            linha.querySelector('.grupo-intervalo-horario').hidden = !item.ativo;
        });
    }

    // A edição reutiliza o formulário de inclusão, preenchendo os dados existentes.
    /* Recebe: tipo do cadastro e item opcional para edição.
     * Faz: Prepara os campos de serviço ou profissional e abre o diálogo.
     * Retorna: nenhum valor; abre o formulário preenchido ou vazio. */
    function abrirEditor(tipo, item = null) {
        idEditado = item?.id || null;
        const formulario = tipo === 'servico' ? formularioServico : formularioBarbeiro;
        formulario.reset();
        mensagemFormulario(formulario).hidden = true;
        document.getElementById(`titulo-modal-${tipo}`).textContent =
            `${item ? 'Editar' : 'Adicionar'} ${tipo === 'servico' ? 'Serviço' : 'Barbeiro'}`;
        if (tipo === 'servico') {
            const valores = { nome: '', descricao: '', categoria: 'corte', duracao: 30, ...item };
            for (const campo of ['nome', 'descricao', 'categoria', 'duracao']) {
                document.getElementById(`campo-${campo}-servico`).value = valores[campo];
            }
            document.getElementById('campo-preco-servico').value =
                item ? item.preco.toFixed(2).replace('.', ',') : '';
        } else {
            document.getElementById('campo-nome-barbeiro').value = item?.nome || '';
            document.getElementById('campo-especialidade-barbeiro').value = item?.especialidade || '';
            foto = item?.foto || '../images/imagem-topo-client.jpg';
            const previa = document.getElementById('previa-foto-modal-barbeiro');
            previa.src = foto;
            previa.alt = ui.descreverImagem(foto, item?.nome);
            const opcoes = document.getElementById('opcoes-servicos-barbeiro');
            opcoes.replaceChildren(...dados.listarServicos(lojaId, false).map(/* Recebe: objeto de um serviço.
             * Faz: Cria e preenche o elemento HTML correspondente ao item.
             * Retorna: elemento HTML. */ servico => {
                const rotulo = document.createElement('label');
                rotulo.className = 'item-chk-servico-barbeiro';
                const campo = document.createElement('input');
                campo.type = 'checkbox';
                campo.value = servico.id;
                campo.checked = !item || item.servicosIds.includes(servico.id);
                const texto = document.createElement('span');
                texto.textContent = servico.nome;
                rotulo.append(campo, texto);
                return rotulo;
            }));
            if (!opcoes.children.length) opcoes.textContent = 'Adicione primeiro os serviços no painel.';
        }
        formulario.closest('dialog').showModal();
    }

    // As abas só mudam o conteúdo da lista, sem trocar de página.
    for (const nome of ['barbeiros', 'servicos']) {
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Mostra o painel da aba selecionada e ajusta seus controles.
         * Retorna: nenhum valor. */
        document.getElementById(`aba-${nome}`).addEventListener('click', () => {
            aba = nome;
            alternarAba();
        });
    }

    // Fechar um dia oculta os campos de hora, mantendo os valores anteriores.
    document.querySelectorAll('.seletor-dia-funcionamento').forEach(/* Recebe: elemento do campo.
     * Faz: Liga o evento e a ação do controle atual.
     * Retorna: nenhum valor. */ campo => {
        /* Recebe: evento de change, sem usar seu parâmetro.
         * Faz: Mostra ou esconde o intervalo do dia conforme o checkbox.
         * Retorna: nenhum valor. */
        campo.addEventListener('change', () => {
            const linha = campo.closest('.linha-dia-funcionamento');
            linha.classList.toggle('dia-fechado', !campo.checked);
            linha.querySelector('.grupo-intervalo-horario').hidden = !campo.checked;
        });
    });
    /* Recebe: evento de submit.
     * Faz: Lê o expediente e solicita a gravação dos horários da semana.
     * Retorna: nenhum valor. */
    document.getElementById('formulario-horarios').addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            const horarios = dados.obterHorarios(lojaId);
            document.querySelectorAll('.linha-dia-funcionamento').forEach(/* Recebe: elemento da linha de um dia da semana.
             * Faz: Lê os campos do dia e atualiza o objeto de horários.
             * Retorna: nenhum valor. */ linha => {
                horarios[linha.dataset.dia] = {
                    ativo: linha.querySelector('[type="checkbox"]').checked,
                    inicio: linha.querySelector(`[name="inicio_${linha.dataset.dia}"]`).value,
                    fim: linha.querySelector(`[name="fim_${linha.dataset.dia}"]`).value
                };
            });
            dados.salvarHorarios(horarios);
            ui.exibirMensagem(mensagem, 'Horários salvos.', 'sucesso');
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });

    // Estes botões abrem a edição ou trocam o estado da barbearia.
    /* Recebe: evento de click, sem usar seu parâmetro.
     * Faz: Alterna o estado aberta ou fechada e atualiza o painel.
     * Retorna: nenhum valor. */
    document.getElementById('botao-status-barbearia').addEventListener('click', () => {
        dados.alterarStatus();
        renderizar();
    });
    /* Recebe: evento de click, sem usar seu parâmetro.
     * Faz: Prepara os campos de serviço ou profissional e abre o diálogo.
     * Retorna: nenhum valor; abre o formulário preenchido ou vazio. */
    document.getElementById('botao-adicionar-item').addEventListener('click', () =>
        abrirEditor(aba === 'servicos' ? 'servico' : 'barbeiro'));

    // Um único listener cuida também dos botões criados depois da renderização.
    /* Recebe: evento de click.
     * Faz: Identifica o botão acionado e executa a ação correspondente no cadastro ou na agenda.
     * Retorna: nenhum valor. */
    document.getElementById('container-pagina-painel').addEventListener('click', evento => {
        const botao = evento.target.closest('[data-acao]');
        if (!botao) return;
        const { acao, tipo, id } = botao.dataset;
        const lista = tipo === 'servico' ? dados.listarServicos(lojaId, false) : dados.listarBarbeiros(lojaId, false);
        const item = lista.find(/* Recebe: objeto de um serviço ou profissional.
         * Faz: Procura o cadastro correspondente ao botão acionado.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id);
        try {
            if (acao === 'editar') abrirEditor(tipo, item);
            else if (confirm(`Deseja excluir ${item.nome}?`)) {
                dados.excluirItem(tipo, id);
                renderizar();
            }
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });

    // A chave altera apenas o status do cadastro que foi selecionado.
    /* Recebe: evento de change.
     * Faz: Atualiza o estado ativo do serviço ou profissional alterado no seletor.
     * Retorna: nenhum valor. */
    document.addEventListener('change', evento => {
        if (!evento.target.matches('.seletor-status-item')) return;
        const { tipo, id } = evento.target.dataset;
        try {
            const estado = dados.obterEstado();
            const lista = tipo === 'servico' ? estado.servicos : estado.barbeiros;
            const item = lista.find(/* Recebe: objeto de um serviço ou profissional.
             * Faz: Procura o item cujo estado ativo foi alterado.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id);
            dados.salvarItem(tipo, { ...item, ativo: evento.target.checked }, id);
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
        renderizar();
    });

    // A foto fica em memória até o usuário salvar o formulário.
    ui.selecionarImagem(document.getElementById('selecao-foto-modal-barbeiro'), /* Recebe: string da imagem lida como Data URL.
     * Faz: Guarda a imagem escolhida e atualiza a prévia do profissional.
     * Retorna: nenhum valor. */ imagem => {
        foto = imagem;
        document.getElementById('previa-foto-modal-barbeiro').src = foto;
    }, mensagemFormulario(formularioBarbeiro));

    // Lê os campos, valida e salva serviço ou profissional usando as mesmas regras.
    for (const [tipo, formulario] of [['servico', formularioServico], ['barbeiro', formularioBarbeiro]]) {
        /* Recebe: evento de submit.
         * Faz: Lê o formulário e salva o serviço ou profissional da barbearia.
         * Retorna: nenhum valor. */
        formulario.addEventListener('submit', evento => {
            evento.preventDefault();
            try {
                const entrada = { nome: document.getElementById(`campo-nome-${tipo}`).value };
                if (tipo === 'servico') {
                    const valor = document.getElementById('campo-preco-servico').value.replace(/R\$|\s/g, '');
                    const numero = valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor;
                    entrada.descricao = document.getElementById('campo-descricao-servico').value;
                    entrada.categoria = document.getElementById('campo-categoria-servico').value;
                    entrada.duracao = Number(document.getElementById('campo-duracao-servico').value);
                    entrada.preco = Number(numero);
                } else {
                    entrada.especialidade = document.getElementById('campo-especialidade-barbeiro').value;
                    entrada.foto = foto;
                    entrada.servicosIds = [...document.querySelectorAll('#opcoes-servicos-barbeiro input:checked')]
                        .map(/* Recebe: elemento do campo.
                         * Faz: Lê o valor do campo selecionado.
                         * Retorna: string. */ campo => campo.value);
                }
                dados.salvarItem(tipo, entrada, idEditado);
                formulario.closest('dialog').close();
                renderizar();
            } catch (erro) { ui.exibirMensagem(mensagemFormulario(formulario), erro.message); }
        });
    }

    // O gráfico pode terminar de carregar depois que a página já estiver pronta.
    document.querySelector('[data-biblioteca="chart"]').addEventListener('load', renderizarGrafico);
    alternarAba();
    preencherHorarios();
    renderizar();
});
