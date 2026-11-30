// Escolha de serviços, profissional, data e horário em quatro passos.
document.addEventListener('DOMContentLoaded', async () => {
    if (!await window.DadosBarberDeck.pronto || !window.InterfaceBarberDeck.exigirSessao('cliente')) return;
    const dados = window.DadosBarberDeck;
    const escapar = window.InterfaceBarberDeck.escaparHTML;
    const containerAgendamento = document.getElementById('container-agendamento');
    const secaoPasso1 = document.getElementById('passo-1');
    const secaoPasso2 = document.getElementById('passo-2');
    const secaoPasso3 = document.getElementById('passo-3');

    const listaServicosEl = document.getElementById('lista-servicos');
    const listaBarbeirosEl = document.getElementById('lista-barbeiros');
    const avisoErroServicos = document.getElementById('aviso-erro-servicos');

    const divisorBarbeiro = document.getElementById('divisor-barbeiro');
    const resumoSecaoBarbeiro = document.getElementById('resumo-secao-barbeiro');
    const divisorDataHora = document.getElementById('divisor-data-hora');
    const resumoSecaoDataHora = document.getElementById('resumo-secao-data-hora');

    const resumoListaServicos = document.getElementById('resumo-lista-servicos');
    const resumoDuracaoTotal = document.getElementById('resumo-duracao-total');
    const resumoValorTotal = document.getElementById('resumo-valor-total');
    const resumoFotoBarbeiro = document.getElementById('resumo-foto-barbeiro');
    const resumoNomeBarbeiro = document.getElementById('resumo-nome-barbeiro');
    const resumoEspecialidadeBarbeiro = document.getElementById('resumo-especialidade-barbeiro');
    const resumoDataHoraTexto = document.getElementById('resumo-data-hora-texto');

    const botaoPrincipal = document.getElementById('botao-acao-principal');
    const botaoSecundario = document.getElementById('botao-acao-secundaria');

    const botaoMesAnterior = document.getElementById('botao-mes-anterior');
    const botaoProximoMes = document.getElementById('botao-proximo-mes');
    const mesAnoAtualEl = document.getElementById('mes-ano-atual');
    const containerDiasMes = document.getElementById('container-dias-mes');
    const listaHorariosEl = document.getElementById('lista-horarios-disponiveis');
    const subtituloJanela = document.getElementById('subtitulo-janela-funcionamento');

    const indicadores = [
        document.getElementById('indicador-passo-1'),
        document.getElementById('indicador-passo-2'),
        document.getElementById('indicador-passo-3'),
        document.getElementById('indicador-passo-4')
    ];

    const NOMES_MESES = [
        'JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO',
        'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'
    ];
    const CHAVES_DIAS_SEMANA = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

    let passoAtual = 1;
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    let anoCalendario = hoje.getFullYear();
    let mesCalendario = hoje.getMonth();
    let diaSelecionadoNumero = hoje.getDate();
    let horarioSelecionadoValor = '';

    // Identifica a barbearia pela URL (?barbearia=ID) ou usa a principal
    const params = new URLSearchParams(window.location.search);
    const barbeariaIdParam = params.get('barbearia') || 1;
    const barbeariaAtual = dados.obterBarbeariaPorId(barbeariaIdParam);
    if (!barbeariaAtual) {
        containerAgendamento.innerHTML = '<p role="alert">Barbearia não encontrada. <a href="index.html">Voltar ao catálogo</a></p>';
        return;
    }

    // Preenche a identificação da barbearia e o caminho de navegação.
    function preencherCabecalhoBarbearia() {
        const breadcrumbNome = document.getElementById('nome-barbearia');
        const resumoNomeBarb = document.getElementById('resumo-nome-barbearia');
        const vitrineFoto = document.getElementById('vitrine-foto-barbearia');
        const vitrineTitulo = document.getElementById('vitrine-titulo-barbearia');
        const vitrineStatus = document.getElementById('vitrine-selo-status');
        const vitrineAval = document.getElementById('vitrine-avaliacao');
        const vitrineDesc = document.getElementById('vitrine-descricao-barbearia');
        const vitrineEnd = document.getElementById('vitrine-endereco-barbearia');
        const vitrineWhats = document.getElementById('vitrine-whatsapp-barbearia');

        if (breadcrumbNome) breadcrumbNome.textContent = barbeariaAtual.nome;
        if (resumoNomeBarb) resumoNomeBarb.textContent = barbeariaAtual.nome;
        if (vitrineFoto) {
            vitrineFoto.src = barbeariaAtual.fotoCapa || '../images/imagem-topo-barber.jpg';
            vitrineFoto.alt = window.InterfaceBarberDeck.descreverImagem(vitrineFoto.src, barbeariaAtual.nome);
        }
        if (vitrineTitulo) vitrineTitulo.textContent = barbeariaAtual.nome;
        if (vitrineStatus) {
            vitrineStatus.className = `selo-status-vitrine ${barbeariaAtual.aberta ? 'aberto' : 'fechado'}`;
            vitrineStatus.textContent = barbeariaAtual.aberta ? 'Aberta agora' : 'Fechada no momento';
        }
        if (vitrineAval) {
            vitrineAval.textContent = `⭐ ${Number(barbeariaAtual.nota ?? 0).toFixed(1)} (${barbeariaAtual.totalAvaliacoes || 0} avaliações)`;
        }
        if (vitrineDesc) vitrineDesc.textContent = barbeariaAtual.descricao || '';
        if (vitrineEnd) {
            vitrineEnd.innerHTML = `<img src="../icons/icon-local.svg" alt="" aria-hidden="true"> ${escapar(barbeariaAtual.logradouro)} - ${escapar(barbeariaAtual.bairro)}, ${escapar(barbeariaAtual.cidade)}`;
        }
        if (vitrineWhats) {
            vitrineWhats.innerHTML = `<img src="../icons/icon-whatsapp.svg" alt="" aria-hidden="true"> ${escapar(barbeariaAtual.whatsapp)}`;
        }
    }

    // O primeiro passo usa apenas os serviços ativos da barbearia.
    function renderizarServicos() {
        const estado = window.DadosBarberDeck.obterEstado();
        const servicosAtivos = dados.listarServicos(barbeariaAtual.id, true, estado);

        listaServicosEl.innerHTML = '<legend>Selecione um ou mais serviços</legend>';

        servicosAtivos.forEach((servico, indice) => {
            // O primeiro e o terceiro serviços começam marcados, mas podem ser alterados.
            const marcadoInicial = (indice === 0 || indice === 2);
            const precoFormatado = window.DadosBarberDeck.formatarMoeda(servico.preco);

            const article = document.createElement('article');
            article.className = 'cartao-servico';
            article.innerHTML = `
                <label class="rotulo-servico" for="chk-${servico.id}">
                    <span class="cabecalho-servico">
                        <span class="nome-servico">${escapar(servico.nome)}</span>
                        <span class="descricao-servico">${escapar(servico.descricao || 'Atendimento especializado')}</span>
                    </span>
                    <input type="checkbox" id="chk-${servico.id}" name="servicos" value="${servico.id}"
                        data-nome="${escapar(servico.nome)}" data-duracao="${servico.duracao}" data-preco="${servico.preco}"
                        ${marcadoInicial ? 'checked' : ''}>
                </label>
                <div class="detalhes-servico">
                    <span class="duracao">
                        <span class="rotulo-duracao">
                            <img src="../icons/icon-calendar.svg" alt="" aria-hidden="true" width="14" height="14">
                            Duração
                        </span>
                        <span class="tempo-duracao">${servico.duracao} min</span>
                    </span>
                    <span class="valor-servico">${precoFormatado}</span>
                </div>
            `;
            listaServicosEl.appendChild(article);
        });

        listaServicosEl.addEventListener('change', () => {
            if (avisoErroServicos) avisoErroServicos.hidden = true;
            atualizarResumoServicos();
            renderizarBarbeiros();
            renderizarHorariosDisponiveis();
        });
    }

    // Lê as opções marcadas e converte preço e duração em números.
    function obterServicosSelecionados() {
        const opcoes = Array.from(listaServicosEl.querySelectorAll('input[name="servicos"]:checked'));
        return opcoes.map(chk => ({
            id: chk.value,
            nome: chk.getAttribute('data-nome'),
            duracao: Number(chk.getAttribute('data-duracao')) || 30,
            preco: Number(chk.getAttribute('data-preco')) || 0
        }));
    }

    // A tabela usa os mesmos serviços e totais que serão confirmados na reserva.
    function atualizarResumoServicos() {
        const selecionados = obterServicosSelecionados();
        resumoListaServicos.replaceChildren();

        for (const servico of selecionados) {
            const linha = document.createElement('tr');
            for (const valor of [servico.nome, servico.duracao + ' min', dados.formatarMoeda(servico.preco)]) {
                const celula = document.createElement('td');
                celula.textContent = valor;
                linha.append(celula);
            }
            resumoListaServicos.append(linha);
        }
        if (selecionados.length === 0) {
            const linha = document.createElement('tr');
            const celula = document.createElement('td');
            celula.colSpan = 3;
            celula.textContent = 'Nenhum serviço selecionado';
            linha.append(celula);
            resumoListaServicos.append(linha);
        }

        // reduce soma os números antes de formatar a saída para a tela.
        const somaDuracao = selecionados.reduce((total, servico) => total + servico.duracao, 0);
        const somaValor = selecionados.reduce((total, servico) => total + servico.preco, 0);
        resumoDuracaoTotal.textContent = `${somaDuracao} min`;
        resumoValorTotal.textContent = dados.formatarMoeda(somaValor);
    }

    // O segundo passo mostra a equipe compatível com os serviços.
    function renderizarBarbeiros() {
        const estado = window.DadosBarberDeck.obterEstado();
        const servicos = obterServicosSelecionados();
        const barbeirosAtivos = dados.listarBarbeiros(barbeariaAtual.id, true, estado).filter(barbeiro =>
            barbeiro.ativo && servicos.every(servico => !barbeiro.servicosIds || barbeiro.servicosIds.includes(servico.id))
        );
        const radioAtual = listaBarbeirosEl.querySelector('input[name="barbeiro"]:checked');
        const idSelecionadoAntes = radioAtual && barbeirosAtivos.some(barbeiro => barbeiro.id === radioAtual.value)
            ? radioAtual.value : barbeirosAtivos[0]?.id;

        listaBarbeirosEl.innerHTML = '<legend>Selecione um profissional</legend>';

        barbeirosAtivos.forEach((barb, indice) => {
            const deveMarcar = idSelecionadoAntes ? (barb.id === idSelecionadoAntes) : (indice === 0);
            const notaFormatada = Number(barb.nota ?? 0).toFixed(1);

            const article = document.createElement('article');
            article.className = 'cartao-barbeiro';
            article.innerHTML = `
                <label class="rotulo-barbeiro" for="radio-${barb.id}">
                    <input type="radio" id="radio-${barb.id}" name="barbeiro" value="${barb.id}"
                        data-nome="${escapar(barb.nome)}" data-especialidade="${escapar(barb.especialidade)}" data-foto="${escapar(barb.foto)}"
                        ${deveMarcar ? 'checked' : ''}>
                    <span class="foto-perfil">
                        <img src="${escapar(barb.foto)}" alt="${escapar(window.InterfaceBarberDeck.descreverImagem(barb.foto || '../images/imagem-topo-barber.jpg', barb.nome))}" width="84" height="84">
                    </span>
                    <span class="info-barbeiro">
                        <span class="nome-profissional">${escapar(barb.nome)}</span>
                        <span class="especialidade">${escapar(barb.especialidade)}</span>
                        <span class="avaliacao">
                            <img src="../icons/icon-star.svg" alt="" aria-hidden="true" width="15" height="15">
                            <span class="nota">${notaFormatada} (${barb.totalAvaliacoes || 0} avaliações)</span>
                        </span>
                    </span>
                </label>
            `;
            listaBarbeirosEl.appendChild(article);
        });

        atualizarResumoBarbeiro();
    }

    listaBarbeirosEl.addEventListener('change', () => {
        atualizarResumoBarbeiro();
        renderizarHorariosDisponiveis();
    });

    // Encontra o profissional marcado no formulário.
    function obterBarbeiroSelecionado() {
        const radio = listaBarbeirosEl.querySelector('input[name="barbeiro"]:checked');
        if (!radio) return null;
        return {
            id: radio.value,
            nome: radio.getAttribute('data-nome'),
            especialidade: radio.getAttribute('data-especialidade'),
            foto: radio.getAttribute('data-foto')
        };
    }

    // Atualiza a foto e os dados do profissional no resumo.
    function atualizarResumoBarbeiro() {
        const barb = obterBarbeiroSelecionado();
        resumoFotoBarbeiro.hidden = !barb;
        if (barb) {
            resumoFotoBarbeiro.src = barb.foto;
            resumoFotoBarbeiro.alt = window.InterfaceBarberDeck.descreverImagem(barb.foto, barb.nome);
        }
        resumoNomeBarbeiro.textContent = barb?.nome || 'Nenhum profissional disponível';
        resumoEspecialidadeBarbeiro.textContent = barb?.especialidade || '';
    }

    // O terceiro passo reúne o calendário e os horários livres.
    function obterDataFormatadaSelecionada() {
        return dados.formatarData(new Date(anoCalendario, mesCalendario, diaSelecionadoNumero));
    }

    // Desenha o mês e desabilita dias passados ou sem expediente.
    function renderizarCalendario() {
        if (!containerDiasMes || !mesAnoAtualEl) return;
        const estado = window.DadosBarberDeck.obterEstado();
        const horariosFunc = dados.obterHorarios(barbeariaAtual.id, estado);

        mesAnoAtualEl.textContent = `${NOMES_MESES[mesCalendario]} ${anoCalendario}`;
        containerDiasMes.innerHTML = '';
        botaoMesAnterior.disabled = anoCalendario === hoje.getFullYear() && mesCalendario === hoje.getMonth();

        const primeiroDiaSemana = new Date(anoCalendario, mesCalendario, 1).getDay();
        const totalDiasMes = new Date(anoCalendario, mesCalendario + 1, 0).getDate();
        const diasMesAnterior = new Date(anoCalendario, mesCalendario, 0).getDate();

        // Dias finais do mês anterior (desabilitados)
        for (let i = primeiroDiaSemana - 1; i >= 0; i--) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'botao-dia-calendario';
            btn.disabled = true;
            btn.textContent = String(diasMesAnterior - i).padStart(2, '0');
            containerDiasMes.appendChild(btn);
        }

        let encontrouDiaValido = false;

        for (let dia = 1; dia <= totalDiasMes; dia++) {
            const dataObj = new Date(anoCalendario, mesCalendario, dia);
            const chaveDia = CHAVES_DIAS_SEMANA[dataObj.getDay()];
            const configDia = horariosFunc[chaveDia];
            const diaAberto = configDia ? Boolean(configDia.ativo) : (dataObj.getDay() !== 0);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'botao-dia-calendario';
            btn.textContent = String(dia).padStart(2, '0');

            btn.setAttribute('aria-label', dados.formatarData(dataObj));
            if (!diaAberto || dataObj < hoje) {
                btn.disabled = true;
                btn.title = dataObj < hoje ? 'Data passada' : 'Barbearia fechada neste dia da semana';
            } else {
                if (dia === diaSelecionadoNumero) {
                    btn.classList.add('selecionado');
                    encontrouDiaValido = true;
                }
                btn.addEventListener('click', () => {
                    diaSelecionadoNumero = dia;
                    containerDiasMes.querySelectorAll('.botao-dia-calendario').forEach(b => b.classList.remove('selecionado'));
                    btn.classList.add('selecionado');
                    renderizarHorariosDisponiveis();
                });
            }

            containerDiasMes.appendChild(btn);
        }

        // Se o dia selecionado caiu num domingo/dia fechado, seleciona o primeiro dia aberto
        if (!encontrouDiaValido) {
            const primeiroAberto = containerDiasMes.querySelector('.botao-dia-calendario:not(:disabled)');
            if (primeiroAberto) {
                primeiroAberto.classList.add('selecionado');
                diaSelecionadoNumero = Number(primeiroAberto.textContent);
            }
        }

        renderizarHorariosDisponiveis();
    }

    // Pede as opções de horário à camada de dados e marca as disponíveis.
    function renderizarHorariosDisponiveis() {
        const servicos = obterServicosSelecionados();
        const barbeiro = obterBarbeiroSelecionado();
        const data = obterDataFormatadaSelecionada();
        const horarios = barbeiro ? dados.obterDisponibilidade({
            barbeariaId: barbeariaAtual.id, barbeiroId: barbeiro.id,
            servicosIds: servicos.map(servico => servico.id), data
        }) : [];
        const configuracao = dados.obterHorarios(barbeariaAtual.id)[CHAVES_DIAS_SEMANA[new Date(anoCalendario, mesCalendario, diaSelecionadoNumero).getDay()]];
        subtituloJanela.textContent = configuracao?.ativo
            ? `Expediente: ${configuracao.inicio} às ${configuracao.fim} • Duração: ${servicos.reduce((total, servico) => total + servico.duracao, 0)} min`
            : 'Escolha uma data de funcionamento.';
        if (!horarios.some(item => item.disponivel && item.hora === horarioSelecionadoValor)) horarioSelecionadoValor = horarios.find(item => item.disponivel)?.hora || '';
        listaHorariosEl.innerHTML = horarios.map(item => `
            <label class="cartao-horario ${item.disponivel ? '' : 'ocupado'}">
                <input type="radio" name="horario" value="${item.hora}" ${item.disponivel ? '' : 'disabled'} ${item.hora === horarioSelecionadoValor ? 'checked' : ''}>
                <span>${item.hora}</span>
            </label>
        `).join('');
        atualizarTextoDataHora();
    }

    listaHorariosEl.addEventListener('change', (evento) => {
        if (evento.target.matches('input[name="horario"]')) {
            horarioSelecionadoValor = evento.target.value;
            atualizarTextoDataHora();
        }
    });

    if (botaoMesAnterior) {
        botaoMesAnterior.addEventListener('click', () => {
            mesCalendario -= 1;
            if (mesCalendario < 0) {
                mesCalendario = 11;
                anoCalendario -= 1;
            }
            renderizarCalendario();
        });
    }

    if (botaoProximoMes) {
        botaoProximoMes.addEventListener('click', () => {
            mesCalendario += 1;
            if (mesCalendario > 11) {
                mesCalendario = 0;
                anoCalendario += 1;
            }
            renderizarCalendario();
        });
    }

    // Mostra a data e a hora escolhidas no resumo.
    function atualizarTextoDataHora() {
        const dataStr = obterDataFormatadaSelecionada();
        if (resumoDataHoraTexto) {
            resumoDataHoraTexto.textContent = horarioSelecionadoValor
                ? `${dataStr} às ${horarioSelecionadoValor}`
                : 'Nenhum horário disponível para esta data.';
        }
        atualizarDisponibilidade();
    }

    // Desabilita o avanço quando não há profissional ou horário compatível.
    function atualizarDisponibilidade() {
        const semBarbeiro = !obterBarbeiroSelecionado();
        const semHorario = !listaHorariosEl.querySelector('input:checked:not(:disabled)');
        const indisponivel = (passoAtual >= 2 && semBarbeiro) || (passoAtual >= 3 && semHorario);
        botaoPrincipal.disabled = indisponivel;
        const aviso = document.getElementById('aviso-disponibilidade');
        aviso.hidden = !indisponivel;
        aviso.textContent = semBarbeiro
            ? 'Nenhum profissional atende todos os serviços selecionados. Volte e ajuste os serviços.'
            : 'Não há horários disponíveis nesta data. Escolha outro dia ou profissional.';
    }

    // Avança pelos passos e só salva depois da confirmação.
    function atualizarEtapa(novoPasso) {
        passoAtual = Math.max(1, Math.min(4, novoPasso));
        containerAgendamento.dataset.passoAtual = String(passoAtual);
        containerAgendamento.classList.toggle('confirmacao', passoAtual === 4);
        document.getElementById('coluna-etapas').hidden = passoAtual === 4;

        secaoPasso1.hidden = (passoAtual !== 1);
        secaoPasso2.hidden = (passoAtual !== 2);
        secaoPasso3.hidden = (passoAtual !== 3);

        const exibirBarbeiro = (passoAtual >= 2);
        divisorBarbeiro.hidden = !exibirBarbeiro;
        resumoSecaoBarbeiro.hidden = !exibirBarbeiro;

        const exibirDataHora = (passoAtual >= 3);
        divisorDataHora.hidden = !exibirDataHora;
        resumoSecaoDataHora.hidden = !exibirDataHora;

        indicadores.forEach((item, indice) => {
            const numeroEtapa = indice + 1;
            item.classList.toggle('ativo', numeroEtapa === passoAtual);
            if (numeroEtapa === passoAtual) item.setAttribute('aria-current', 'step');
            else item.removeAttribute('aria-current');
            item.classList.toggle('concluido', numeroEtapa < passoAtual);
        });

        if (passoAtual === 1) {
            botaoPrincipal.textContent = 'PRÓXIMO PASSO';
            botaoSecundario.textContent = 'CANCELAR';
        } else if (passoAtual === 2 || passoAtual === 3) {
            botaoPrincipal.textContent = 'PRÓXIMO PASSO';
            botaoSecundario.textContent = 'PASSO ANTERIOR';
        } else if (passoAtual === 4) {
            botaoPrincipal.textContent = 'CONFIRMAR AGENDAMENTO';
            botaoSecundario.textContent = 'EDITAR AGENDAMENTO';
        }
        atualizarDisponibilidade();
    }

    botaoPrincipal.addEventListener('click', () => {
        const servicosEscolhidos = obterServicosSelecionados();
        if (servicosEscolhidos.length === 0) {
            if (avisoErroServicos) avisoErroServicos.hidden = false;
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        if (passoAtual < 4) {
            atualizarEtapa(passoAtual + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        try {
            dados.salvarAgendamento({
                barbeariaId: barbeariaAtual.id,
                barbeiroId: obterBarbeiroSelecionado()?.id,
                servicosIds: servicosEscolhidos.map(servico => servico.id),
                data: obterDataFormatadaSelecionada(),
                hora: horarioSelecionadoValor
            });
            location.href = 'agenda.html';
        } catch (erro) {
            renderizarHorariosDisponiveis();
            atualizarEtapa(3);
            window.InterfaceBarberDeck.exibirMensagem(document.getElementById('aviso-disponibilidade'), erro.message);
        }

    });

    botaoSecundario.addEventListener('click', () => {
        if (passoAtual === 1) {
            window.location.href = 'index.html';
        } else if (passoAtual === 4) {
            atualizarEtapa(1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            atualizarEtapa(passoAtual - 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });

    // Preenche a tela e começa no primeiro passo.
    preencherCabecalhoBarbearia();
    renderizarServicos();
    atualizarResumoServicos();
    renderizarBarbeiros();
    renderizarCalendario();
    atualizarEtapa(1);
});
