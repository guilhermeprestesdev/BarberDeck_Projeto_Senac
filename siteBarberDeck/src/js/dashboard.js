// Esta tela reúne os indicadores, o expediente e o catálogo da barbearia.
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
    function criarCartaoBarbeiro(item, estado, servicos) {
        const cartao = document.getElementById('modelo-barbeiro-painel').content.firstElementChild.cloneNode(true);
        const imagem = cartao.querySelector('img');
        imagem.src = item.foto;
        imagem.alt = ui.descreverImagem(item.foto, item.nome);
        cartao.querySelector('.titulo-item-painel').textContent = item.nome;
        cartao.querySelector('.subtitulo-item-painel').textContent = item.especialidade;
        const atendimentos = estado.agendamentos.filter(ag =>
            ag.barbeiroId === item.id && ag.status === 'concluido'
        ).length;
        const quantidadeServicos = item.servicosIds.filter(id =>
            servicos.some(servico => servico.id === id)
        ).length;
        cartao.querySelector('.meta-item-painel').textContent =
            `${atendimentos} atendimentos • ${quantidadeServicos} serviço(s)`;
        preencherControles(cartao, item, 'barbeiro');
        return cartao;
    }

    // O preço é formatado só na saída; o valor salvo continua sendo um número.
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
    function renderizarGrafico() {
        const resumo = dados.obterServicosDoMes(lojaId);
        const lista = document.getElementById('resumo-grafico-servicos');
        const moldura = document.getElementById('moldura-grafico');
        lista.replaceChildren(...resumo.map(item => {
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
                labels: resumo.map(item => item.nome),
                datasets: [{
                    label: 'Quantidade realizada',
                    data: resumo.map(item => item.quantidade),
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
            barbeiros.map(item => criarCartaoBarbeiro(item, estado, servicos)),
            'Cadastre os serviços e adicione os profissionais da sua equipe.');
        preencherLista('lista-servicos-painel', servicos.map(criarCartaoServico),
            'Adicione os serviços oferecidos pela sua barbearia.');
        renderizarGrafico();
    }

    // O expediente salvo preenche os controles de cada dia da semana.
    function preencherHorarios() {
        const horarios = dados.obterHorarios(lojaId);
        document.querySelectorAll('.linha-dia-funcionamento').forEach(linha => {
            const item = horarios[linha.dataset.dia];
            linha.querySelector('[type="checkbox"]').checked = item.ativo;
            linha.querySelector(`[name="inicio_${linha.dataset.dia}"]`).value = item.inicio;
            linha.querySelector(`[name="fim_${linha.dataset.dia}"]`).value = item.fim;
            linha.classList.toggle('dia-fechado', !item.ativo);
            linha.querySelector('.grupo-intervalo-horario').hidden = !item.ativo;
        });
    }

    // A edição reutiliza o formulário de inclusão, preenchendo os dados existentes.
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
            opcoes.replaceChildren(...dados.listarServicos(lojaId, false).map(servico => {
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
        document.getElementById(`aba-${nome}`).addEventListener('click', () => {
            aba = nome;
            alternarAba();
        });
    }

    // Fechar um dia oculta os campos de hora, mantendo os valores anteriores.
    document.querySelectorAll('.seletor-dia-funcionamento').forEach(campo => {
        campo.addEventListener('change', () => {
            const linha = campo.closest('.linha-dia-funcionamento');
            linha.classList.toggle('dia-fechado', !campo.checked);
            linha.querySelector('.grupo-intervalo-horario').hidden = !campo.checked;
        });
    });
    document.getElementById('formulario-horarios').addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            const horarios = dados.obterHorarios(lojaId);
            document.querySelectorAll('.linha-dia-funcionamento').forEach(linha => {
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
    document.getElementById('botao-status-barbearia').addEventListener('click', () => {
        dados.alterarStatus();
        renderizar();
    });
    document.getElementById('botao-adicionar-item').addEventListener('click', () =>
        abrirEditor(aba === 'servicos' ? 'servico' : 'barbeiro'));

    // Um único listener cuida também dos botões criados depois da renderização.
    document.getElementById('container-pagina-painel').addEventListener('click', evento => {
        const botao = evento.target.closest('[data-acao]');
        if (!botao) return;
        const { acao, tipo, id } = botao.dataset;
        const lista = tipo === 'servico' ? dados.listarServicos(lojaId, false) : dados.listarBarbeiros(lojaId, false);
        const item = lista.find(item => item.id === id);
        try {
            if (acao === 'editar') abrirEditor(tipo, item);
            else if (confirm(`Deseja excluir ${item.nome}?`)) {
                dados.excluirItem(tipo, id);
                renderizar();
            }
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });

    // A chave altera apenas o status do cadastro que foi selecionado.
    document.addEventListener('change', evento => {
        if (!evento.target.matches('.seletor-status-item')) return;
        const { tipo, id } = evento.target.dataset;
        try {
            const estado = dados.obterEstado();
            const lista = tipo === 'servico' ? estado.servicos : estado.barbeiros;
            const item = lista.find(item => item.id === id);
            dados.salvarItem(tipo, { ...item, ativo: evento.target.checked }, id);
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
        renderizar();
    });

    // A foto fica em memória até o usuário salvar o formulário.
    ui.selecionarImagem(document.getElementById('selecao-foto-modal-barbeiro'), imagem => {
        foto = imagem;
        document.getElementById('previa-foto-modal-barbeiro').src = foto;
    }, mensagemFormulario(formularioBarbeiro));

    // Lê os campos, valida e salva serviço ou profissional usando as mesmas regras.
    for (const [tipo, formulario] of [['servico', formularioServico], ['barbeiro', formularioBarbeiro]]) {
        formulario.addEventListener('submit', evento => {
            evento.preventDefault();
            if (!formulario.reportValidity()) return;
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
                        .map(campo => campo.value);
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
