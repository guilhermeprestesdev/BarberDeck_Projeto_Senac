// Disponibilidade, reservas, cancelamentos, avaliações e bloqueios de horário.
(() => {
    const api = window.DadosBarberDeck;
    const { DIAS, alterar, contaAtual, texto, digitos, exigir, gerarId, dataLocal, minutos } = api;

    // Reúne os serviços, o profissional compatível e o expediente do dia.
    function prepararAtendimento(estado, entrada) {
        const barbearia = estado.barbearias.find(item => item.id === Number(entrada.barbeariaId));
        const barbeiro = estado.barbeiros.find(item => item.id === entrada.barbeiroId && !item.excluido && item.ativo);
        exigir(barbearia && barbeiro && barbeiro.barbeariaId === barbearia.id, 'Selecione um profissional disponível nesta barbearia.');
        const ids = [...new Set(entrada.servicosIds || [])];
        const servicos = ids.map(id => estado.servicos.find(item => item.id === id && item.barbeariaId === barbearia.id && item.ativo && !item.excluido));
        exigir(ids.length && servicos.every(Boolean), 'Selecione pelo menos um serviço disponível.');
        exigir(ids.every(id => barbeiro.servicosIds.includes(id)), 'Este profissional não realiza todos os serviços selecionados.');
        const data = dataLocal(entrada.data);
        const horario = barbearia.horarios[DIAS[data.getDay()]];
        exigir(horario?.ativo, 'A barbearia não abre nessa data.');
        return { barbearia, barbeiro, servicos, data, horario, duracao: servicos.reduce((soma, item) => soma + item.duracao, 0) };
    }

    // Rejeita passado, atendimento fora do expediente, sobreposições e bloqueios.
    function motivoIndisponibilidade(estado, atendimento, hora, ignorarId, clienteId) {
        const inicio = minutos(hora);
        const fim = inicio + atendimento.duracao;
        const data = api.formatarData(atendimento.data);
        const instante = new Date(atendimento.data);
        instante.setHours(Math.floor(inicio / 60), inicio % 60);
        if (instante.getTime() <= Date.now()) return 'Escolha uma data e um horário futuros.';
        if (inicio < minutos(atendimento.horario.inicio) || fim > minutos(atendimento.horario.fim)) return 'O atendimento deve caber no horário de funcionamento.';
        const coincide = (de, ate) => inicio < ate && fim > de;
        const ocupado = estado.agendamentos.some(item => item.id !== ignorarId && item.status === 'em-aberto' && item.data === data &&
            (item.barbeiroId === atendimento.barbeiro.id || (clienteId && item.clienteId === clienteId)) &&
            coincide(minutos(item.hora), minutos(item.hora) + item.duracaoTotal));
        if (ocupado) return 'Esse horário conflita com outro agendamento do profissional ou do cliente.';
        const bloqueado = estado.bloqueiosAgenda.some(item => item.barbeiroId === atendimento.barbeiro.id && item.data === data && coincide(minutos(item.inicio), minutos(item.fim)));
        if (bloqueado) return 'Esse horário está bloqueado pelo profissional.';
        return '';
    }

    // Cada conta só pode alterar os agendamentos que pertencem a ela.
    function agendamentoPermitido(estado, id) {
        const conta = contaAtual(estado);
        const item = estado.agendamentos.find(agendamento => agendamento.id === id);
        exigir(item && (estado.sessao.tipo === 'cliente' ? item.clienteId === conta.id : item.barbeariaId === conta.id), 'Agendamento não encontrado para esta conta.');
        return item;
    }

    Object.assign(api, {
        // Monta opções a cada meia hora e identifica quais podem receber o atendimento.
        obterDisponibilidade(entrada) {
            const estado = this.obterEstado();
            try {
                const atendimento = prepararAtendimento(estado, entrada);
                const horarios = [];
                const clienteId = estado.sessao.tipo === 'cliente' ? estado.sessao.usuarioId : entrada.clienteId;
                for (let inicio = minutos(atendimento.horario.inicio); inicio + atendimento.duracao <= minutos(atendimento.horario.fim); inicio += 30) {
                    const hora = this.minutosParaHora(inicio);
                    const disponivel = !motivoIndisponibilidade(estado, atendimento, hora, entrada.ignorarId, clienteId);
                    horarios.push({ hora, disponivel });
                }
                return horarios;
            } catch { return []; }
        },
        // Recalcula preço e duração, confere conflitos e cria ou atualiza a reserva.
        salvarAgendamento(entrada, id = null) {
            return alterar(estado => {
                const conta = contaAtual(estado);
                const anterior = id ? agendamentoPermitido(estado, id) : null;
                exigir(!anterior || anterior.status === 'em-aberto', 'Somente agendamentos em aberto podem ser editados.');
                const atendimento = prepararAtendimento(estado, entrada);
                exigir(estado.sessao.tipo !== 'barbearia' || atendimento.barbearia.id === conta.id, 'A barbearia só pode agendar na própria agenda.');
                const telefone = estado.sessao.tipo === 'cliente' ? conta.whatsapp : entrada.clienteTelefone || anterior?.clienteTelefone;
                const cliente = estado.sessao.tipo === 'cliente' ? conta : estado.clientes.find(item => digitos(item.whatsapp) === digitos(telefone));
                const clienteNome = cliente?.nome || texto(entrada.clienteNome || anterior?.clienteNome);
                exigir(clienteNome && [10, 11].includes(digitos(telefone).length), 'Informe o nome e o telefone do cliente.');
                const clienteId = anterior ? anterior.clienteId : cliente?.id || null;
                const motivo = motivoIndisponibilidade(estado, atendimento, entrada.hora, id, clienteId);
                exigir(!motivo, motivo);
                const registro = {
                    id: id || gerarId('ag'),
                    barbeariaId: atendimento.barbearia.id,
                    barbeariaNome: atendimento.barbearia.nome,
                    enderecoBarbearia: `${atendimento.barbearia.logradouro} - ${atendimento.barbearia.bairro}, ${atendimento.barbearia.cidade}`,
                    clienteId,
                    clienteNome,
                    clienteTelefone: api.aplicarMascaraTelefone(telefone),
                    barbeiroId: atendimento.barbeiro.id,
                    barbeiroNome: atendimento.barbeiro.nome,
                    servicosIds: atendimento.servicos.map(item => item.id),
                    servicos: atendimento.servicos.map(item => item.nome),
                    duracaoTotal: atendimento.duracao,
                    valorTotal: Number(atendimento.servicos.reduce((soma, item) => soma + item.preco, 0).toFixed(2)),
                    data: api.formatarData(atendimento.data),
                    hora: entrada.hora,
                    status: 'em-aberto',
                    avaliacao: null
                };
                if (anterior) Object.assign(anterior, registro);
                else estado.agendamentos.unshift(registro);
                return registro;
            });
        },
        // Muda o status e libera o horário, mantendo o registro no histórico.
        cancelarAgendamento(id) {
            alterar(estado => {
                const item = agendamentoPermitido(estado, id);
                exigir(item.status === 'em-aberto', 'Este agendamento não está em aberto.');
                item.status = 'cancelado';
            });
        },
        // Só a barbearia pode concluir um atendimento que ainda está aberto.
        concluirAgendamento(id) {
            alterar(estado => {
                contaAtual(estado, 'barbearia');
                const item = agendamentoPermitido(estado, id);
                exigir(item.status === 'em-aberto', 'Este agendamento já foi finalizado.');
                item.status = 'concluido';
            });
        },
        // Aceita uma avaliação do cliente e atualiza as notas médias.
        avaliarAgendamento(id, nota, comentario) {
            alterar(estado => {
                contaAtual(estado, 'cliente');
                const item = agendamentoPermitido(estado, id);
                exigir(item.status === 'concluido' && !item.avaliacao, 'Somente atendimentos concluídos e ainda não avaliados podem receber uma nota.');
                exigir(Number.isInteger(nota) && nota >= 1 && nota <= 5, 'Escolha uma nota de 1 a 5.');
                item.avaliacao = { nota, comentario: texto(comentario).slice(0, 1000) };
                for (const alvo of [estado.barbeiros.find(barbeiro => barbeiro.id === item.barbeiroId), estado.barbearias.find(loja => loja.id === item.barbeariaId)]) {
                    if (!alvo) continue;
                    const total = alvo.totalAvaliacoes || 0;
                    alvo.nota = Number((((alvo.nota || 0) * total + nota) / (total + 1)).toFixed(1));
                    alvo.totalAvaliacoes = total + 1;
                }
            });
        },
        // Reserva um intervalo da equipe sem permitir conflito com atendimentos.
        salvarBloqueio(entrada) {
            alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                const profissional = estado.barbeiros.find(item => item.id === entrada.barbeiroId && item.barbeariaId === loja.id && item.ativo && !item.excluido);
                exigir(profissional, 'Selecione um profissional da sua equipe.');
                const data = api.formatarData(dataLocal(entrada.data));
                const inicio = minutos(entrada.inicio), fim = minutos(entrada.fim);
                exigir(inicio < fim && texto(entrada.motivo), 'Informe o motivo e um intervalo em que o fim seja posterior ao início.');
                exigir(!estado.agendamentos.some(item => item.barbeiroId === profissional.id && item.data === data && item.status === 'em-aberto' && inicio < minutos(item.hora) + item.duracaoTotal && fim > minutos(item.hora)), 'Já existe atendimento nesse intervalo. Reagende ou cancele antes de bloquear.');
                exigir(!estado.bloqueiosAgenda.some(item => item.barbeiroId === profissional.id && item.data === data && inicio < minutos(item.fim) && fim > minutos(item.inicio)), 'Já existe um bloqueio nesse intervalo.');
                estado.bloqueiosAgenda.push({ id: gerarId('bloq'), barbeariaId: loja.id, barbeiroId: profissional.id, data, inicio: entrada.inicio, fim: entrada.fim, motivo: texto(entrada.motivo) });
            });
        },
        // Libera um bloqueio que pertence à barbearia conectada.
        removerBloqueio(id) {
            alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                const pertence = estado.bloqueiosAgenda.some(item => item.id === id && item.barbeariaId === loja.id);
                exigir(pertence, 'Bloqueio não encontrado.');
                estado.bloqueiosAgenda = estado.bloqueiosAgenda.filter(item => item.id !== id);
            });
        },
    });
})();
