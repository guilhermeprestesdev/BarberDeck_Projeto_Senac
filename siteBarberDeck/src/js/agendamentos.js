// Disponibilidade, reservas, cancelamentos, avaliações e bloqueios de horário.
/* Recebe: nenhum argumento.
 * Faz: Acrescenta as regras de agendamento ao objeto de dados.
 * Retorna: nenhum valor. */
(() => {
    const api = window.DadosBarberDeck;
    const { DIAS, alterar, contaAtual, texto, digitos, exigir, gerarId, dataLocal, minutos } = api;

    // Reúne os serviços, o profissional compatível e o expediente do dia.
    /* Recebe: estado do banco e escolhas do agendamento.
     * Faz: Confere barbearia, profissional, serviços, data e expediente.
     * Retorna: objeto com os dados do atendimento e sua duração; lança erro se algo não combinar. */
    function prepararAtendimento(estado, entrada) {
        const barbearia = estado.barbearias.find(/* Recebe: objeto de uma barbearia.
         * Faz: Confere se a barbearia é a indicada na entrada.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === Number(entrada.barbeariaId));
        const barbeiro = estado.barbeiros.find(/* Recebe: objeto de um profissional.
         * Faz: Confere se o profissional escolhido está ativo e não foi excluído.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === entrada.barbeiroId && !item.excluido && item.ativo);
        exigir(barbearia && barbeiro && barbeiro.barbeariaId === barbearia.id, 'Selecione um profissional disponível nesta barbearia.');
        const ids = [...new Set(entrada.servicosIds || [])];
        const servicos = ids.map(/* Recebe: identificador de um serviço.
         * Faz: Localiza o serviço do identificador dentro da unidade escolhida.
         * Retorna: objeto do serviço encontrado ou undefined. */ id => estado.servicos.find(/* Recebe: objeto de um serviço.
         * Faz: Confere identificador, unidade e disponibilidade do serviço.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id && item.barbeariaId === barbearia.id && item.ativo && !item.excluido));
        exigir(ids.length && servicos.every(Boolean), 'Selecione pelo menos um serviço disponível.');
        exigir(ids.every(/* Recebe: identificador do registro.
         * Faz: Confere se o profissional atende ao serviço selecionado.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ id => barbeiro.servicosIds.includes(id)), 'Este profissional não realiza todos os serviços selecionados.');
        const data = dataLocal(entrada.data);
        const horario = barbearia.horarios[DIAS[data.getDay()]];
        exigir(horario?.ativo, 'A barbearia não abre nessa data.');
        return { barbearia, barbeiro, servicos, data, horario, duracao: servicos.reduce(/* Recebe: total acumulado; item da lista.
         * Faz: Soma a duração ao total que já foi acumulado.
         * Retorna: número com o total acumulado até este item. */ (soma, item) => soma + item.duracao, 0) };
    }

    // Rejeita passado, atendimento fora do expediente, sobreposições e bloqueios.
    /* Recebe: estado, atendimento, hora e identificadores opcionais para edição e cliente.
     * Faz: Confere futuro, expediente, sobreposição e bloqueios.
     * Retorna: string com o motivo da indisponibilidade, ou string vazia quando o horário está livre. */
    function motivoIndisponibilidade(estado, atendimento, hora, ignorarId, clienteId) {
        const inicio = minutos(hora);
        const fim = inicio + atendimento.duracao;
        const data = api.formatarData(atendimento.data);
        const instante = new Date(atendimento.data);
        instante.setHours(Math.floor(inicio / 60), inicio % 60);
        if (instante.getTime() <= Date.now()) return 'Escolha uma data e um horário futuros.';
        if (inicio < minutos(atendimento.horario.inicio) || fim > minutos(atendimento.horario.fim)) return 'O atendimento deve caber no horário de funcionamento.';
        /* Recebe: início e fim de outro intervalo, em minutos.
         * Faz: Compara esse intervalo com o início e fim do atendimento atual.
         * Retorna: true se os intervalos se cruzam; false se não se cruzam. */
        const coincide = (de, ate) => inicio < ate && fim > de;
        const ocupado = estado.agendamentos.some(/* Recebe: item da lista.
         * Faz: Confere se outra reserva aberta se cruza com o intervalo do cliente ou profissional.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id !== ignorarId && item.status === 'em-aberto' && item.data === data &&
            (item.barbeiroId === atendimento.barbeiro.id || (clienteId && item.clienteId === clienteId)) &&
            coincide(minutos(item.hora), minutos(item.hora) + item.duracaoTotal));
        if (ocupado) return 'Esse horário conflita com outro agendamento do profissional ou do cliente.';
        const bloqueado = estado.bloqueiosAgenda.some(/* Recebe: item da lista.
         * Faz: Confere se um bloqueio ocupa o intervalo do profissional.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeiroId === atendimento.barbeiro.id && item.data === data && coincide(minutos(item.inicio), minutos(item.fim)));
        if (bloqueado) return 'Esse horário está bloqueado pelo profissional.';
        return '';
    }

    // Cada conta só pode alterar os agendamentos que pertencem a ela.
    /* Recebe: estado do banco e identificador da reserva.
     * Faz: Confere se a reserva pertence à conta conectada.
     * Retorna: objeto do agendamento; lança erro se o acesso não for permitido. */
    function agendamentoPermitido(estado, id) {
        const conta = contaAtual(estado);
        const item = estado.agendamentos.find(/* Recebe: objeto de um agendamento.
         * Faz: Confere se o identificador corresponde à reserva procurada.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ agendamento => agendamento.id === id);
        exigir(item && (estado.sessao.tipo === 'cliente' ? item.clienteId === conta.id : item.barbeariaId === conta.id), 'Agendamento não encontrado para esta conta.');
        return item;
    }

    Object.assign(api, {
        // Monta opções a cada meia hora e identifica quais podem receber o atendimento.
        /* Recebe: objeto com barbearia, profissional, serviços e data.
         * Faz: Monta horários de meia em meia hora e confere a disponibilidade.
         * Retorna: array de horários e seus estados; retorna array vazio se as escolhas forem inválidas. */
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
        /* Recebe: dados da reserva e identificador opcional para edição.
         * Faz: Recalcula os totais, confere as regras e cria ou edita a reserva.
         * Retorna: objeto do agendamento salvo; lança erro quando a operação não é permitida. */
        salvarAgendamento(entrada, id = null) {
            return alterar(/* Recebe: cópia do estado do banco.
             * Faz: Monta ou atualiza a reserva depois de conferir acesso, cliente e disponibilidade.
             * Retorna: objeto do agendamento criado ou atualizado. */ estado => {
                const conta = contaAtual(estado);
                const anterior = id ? agendamentoPermitido(estado, id) : null;
                exigir(!anterior || anterior.status === 'em-aberto', 'Somente agendamentos em aberto podem ser editados.');
                const atendimento = prepararAtendimento(estado, entrada);
                exigir(estado.sessao.tipo !== 'barbearia' || atendimento.barbearia.id === conta.id, 'A barbearia só pode agendar na própria agenda.');
                const telefone = estado.sessao.tipo === 'cliente' ? conta.whatsapp : entrada.clienteTelefone || anterior?.clienteTelefone;
                const cliente = estado.sessao.tipo === 'cliente' ? conta : estado.clientes.find(/* Recebe: objeto de um cliente.
                 * Faz: Procura um cliente com o telefone informado no balcão.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => digitos(item.whatsapp) === digitos(telefone));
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
                    servicosIds: atendimento.servicos.map(/* Recebe: item da lista.
                     * Faz: Extrai o identificador do item ou localiza o cadastro correspondente.
                     * Retorna: identificador do registro. */ item => item.id),
                    servicos: atendimento.servicos.map(/* Recebe: item da lista.
                     * Faz: Extrai o nome que será mostrado na interface.
                     * Retorna: string. */ item => item.nome),
                    duracaoTotal: atendimento.duracao,
                    valorTotal: Number(atendimento.servicos.reduce(/* Recebe: total acumulado; item da lista.
                     * Faz: Soma o preço ao total que já foi acumulado.
                     * Retorna: número com o total acumulado até este item. */ (soma, item) => soma + item.preco, 0).toFixed(2)),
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
        /* Recebe: identificador da reserva.
         * Faz: Confere acesso e status e marca a reserva como cancelada.
         * Retorna: nenhum valor; preserva o histórico ou lança erro. */
        cancelarAgendamento(id) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere acesso e status e marca a reserva como cancelada.
             * Retorna: nenhum valor. */ estado => {
                const item = agendamentoPermitido(estado, id);
                exigir(item.status === 'em-aberto', 'Este agendamento não está em aberto.');
                item.status = 'cancelado';
            });
        },
        // Só a barbearia pode concluir um atendimento que ainda está aberto.
        /* Recebe: identificador da reserva.
         * Faz: Confere o perfil de barbearia e marca o atendimento em aberto como concluído.
         * Retorna: nenhum valor; salva o novo status ou lança erro. */
        concluirAgendamento(id) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere o perfil de barbearia e marca o atendimento em aberto como concluído.
             * Retorna: nenhum valor. */ estado => {
                contaAtual(estado, 'barbearia');
                const item = agendamentoPermitido(estado, id);
                exigir(item.status === 'em-aberto', 'Este agendamento já foi finalizado.');
                item.status = 'concluido';
            });
        },
        // Aceita uma avaliação do cliente e atualiza as notas médias.
        /* Recebe: identificador da reserva, nota e comentário.
         * Faz: Confere se o cliente pode avaliar e atualiza as médias.
         * Retorna: nenhum valor; registra a avaliação ou lança erro. */
        avaliarAgendamento(id, nota, comentario) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere se o cliente pode avaliar e atualiza as médias.
             * Retorna: nenhum valor. */ estado => {
                contaAtual(estado, 'cliente');
                const item = agendamentoPermitido(estado, id);
                exigir(item.status === 'concluido' && !item.avaliacao, 'Somente atendimentos concluídos e ainda não avaliados podem receber uma nota.');
                exigir(Number.isInteger(nota) && nota >= 1 && nota <= 5, 'Escolha uma nota de 1 a 5.');
                item.avaliacao = { nota, comentario: texto(comentario).slice(0, 1000) };
                for (const alvo of [estado.barbeiros.find(/* Recebe: objeto de um profissional.
                 * Faz: Confere qual profissional realizou o atendimento.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ barbeiro => barbeiro.id === item.barbeiroId), estado.barbearias.find(/* Recebe: objeto de uma barbearia.
                 * Faz: Confere qual barbearia realizou o atendimento.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ loja => loja.id === item.barbeariaId)]) {
                    if (!alvo) continue;
                    const total = alvo.totalAvaliacoes || 0;
                    alvo.nota = Number((((alvo.nota || 0) * total + nota) / (total + 1)).toFixed(1));
                    alvo.totalAvaliacoes = total + 1;
                }
            });
        },
        // Reserva um intervalo da equipe sem permitir conflito com atendimentos.
        /* Recebe: objeto com profissional, data, início, fim e motivo.
         * Faz: Confere o intervalo e impede conflito com atendimentos ou outros bloqueios.
         * Retorna: nenhum valor; grava o bloqueio ou lança erro. */
        salvarBloqueio(entrada) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere o intervalo e impede conflito com atendimentos ou outros bloqueios.
             * Retorna: nenhum valor. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                const profissional = estado.barbeiros.find(/* Recebe: item da lista.
                 * Faz: Confere identificador, unidade e disponibilidade do cadastro.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === entrada.barbeiroId && item.barbeariaId === loja.id && item.ativo && !item.excluido);
                exigir(profissional, 'Selecione um profissional da sua equipe.');
                const data = api.formatarData(dataLocal(entrada.data));
                const inicio = minutos(entrada.inicio), fim = minutos(entrada.fim);
                exigir(inicio < fim && texto(entrada.motivo), 'Informe o motivo e um intervalo em que o fim seja posterior ao início.');
                exigir(!estado.agendamentos.some(/* Recebe: objeto de um agendamento.
                 * Faz: Confere se um atendimento em aberto se cruza com o bloqueio.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeiroId === profissional.id && item.data === data && item.status === 'em-aberto' && inicio < minutos(item.hora) + item.duracaoTotal && fim > minutos(item.hora)), 'Já existe atendimento nesse intervalo. Reagende ou cancele antes de bloquear.');
                exigir(!estado.bloqueiosAgenda.some(/* Recebe: objeto de um bloqueio.
                 * Faz: Confere se outro bloqueio se cruza com o intervalo solicitado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeiroId === profissional.id && item.data === data && inicio < minutos(item.fim) && fim > minutos(item.inicio)), 'Já existe um bloqueio nesse intervalo.');
                estado.bloqueiosAgenda.push({ id: gerarId('bloq'), barbeariaId: loja.id, barbeiroId: profissional.id, data, inicio: entrada.inicio, fim: entrada.fim, motivo: texto(entrada.motivo) });
            });
        },
        // Libera um bloqueio que pertence à barbearia conectada.
        /* Recebe: identificador do bloqueio.
         * Faz: Confere se ele pertence à barbearia e o retira da agenda.
         * Retorna: nenhum valor; salva a agenda ou lança erro. */
        removerBloqueio(id) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere se ele pertence à barbearia e o retira da agenda.
             * Retorna: nenhum valor. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                const pertence = estado.bloqueiosAgenda.some(/* Recebe: objeto de um bloqueio.
                 * Faz: Confere se o bloqueio procurado pertence à barbearia conectada.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id && item.barbeariaId === loja.id);
                exigir(pertence, 'Bloqueio não encontrado.');
                estado.bloqueiosAgenda = estado.bloqueiosAgenda.filter(/* Recebe: objeto de um bloqueio.
                 * Faz: Mantém apenas os bloqueios com identificador diferente do removido.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id !== id);
            });
        },
    });
})();
