// Serviços, profissionais e horários de funcionamento de cada barbearia.
/* Recebe: nenhum argumento.
 * Faz: Acrescenta a gestão de serviços, profissionais e expediente.
 * Retorna: nenhum valor. */
(() => {
    const api = window.DadosBarberDeck;
    const { DIAS, alterar, contaAtual, texto, exigir, gerarId, copiar, minutos } = api;
    Object.assign(api, {
        // Busca o expediente semanal da barbearia informada.
        /* Recebe: identificador da barbearia e estado opcional.
         * Faz: Consulta o expediente da barbearia informada.
         * Retorna: objeto de horários; retorna objeto vazio se não encontrar. */
        obterHorarios(id, estado = this.obterEstado()) { return this.obterBarbeariaPorId(id, estado)?.horarios || {}; },
        // Lista só os serviços desta barbearia, respeitando as opções de status.
        /* Recebe: identificador da barbearia, opção de somente ativos e estado opcional.
         * Faz: Filtra os serviços da unidade e exclui os removidos.
         * Retorna: array de serviços que atendem ao filtro. */
        listarServicos(id, apenasAtivos = true, estado = this.obterEstado()) {
            return estado.servicos.filter(/* Recebe: item da lista.
             * Faz: Confere a unidade do serviço, sua exclusão e a opção de somente ativos.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId === Number(id) && !item.excluido && (!apenasAtivos || item.ativo));
        },
        // Lista só os profissionais da barbearia informada.
        /* Recebe: identificador da barbearia, opção de somente ativos e estado opcional.
         * Faz: Filtra os profissionais da unidade e exclui os removidos.
         * Retorna: array de profissionais que atendem ao filtro. */
        listarBarbeiros(id, apenasAtivos = true, estado = this.obterEstado()) {
            return estado.barbeiros.filter(/* Recebe: item da lista.
             * Faz: Confere a unidade do profissional, sua exclusão e a opção de somente ativos.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId === Number(id) && !item.excluido && (!apenasAtivos || item.ativo));
        },
        // Inclui ou edita um serviço ou profissional da própria barbearia.
        /* Recebe: tipo de cadastro, dados do item e identificador opcional.
         * Faz: Valida e inclui ou edita um serviço ou profissional da própria unidade.
         * Retorna: objeto do cadastro salvo; lança erro se os dados ou vínculos forem inválidos. */
        salvarItem(tipo, entrada, id = null) {
            exigir(['servico', 'barbeiro'].includes(tipo), 'Tipo de cadastro inválido.');
            return alterar(/* Recebe: cópia do estado do banco.
             * Faz: Valida e inclui ou edita um serviço ou profissional da própria unidade.
             * Retorna: objeto de dados. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                const tabela = tipo === 'servico' ? estado.servicos : estado.barbeiros;
                const item = id ? tabela.find(/* Recebe: objeto de um serviço ou profissional.
                 * Faz: Confere se o item procurado pertence à unidade e ainda não foi excluído.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id && item.barbeariaId === loja.id && !item.excluido) : { id: gerarId(tipo), barbeariaId: loja.id, ativo: true };
                exigir(item, 'Cadastro não encontrado nesta barbearia.');
                exigir(texto(entrada.nome), 'Informe o nome.');
                item.nome = texto(entrada.nome);
                if ('ativo' in entrada) item.ativo = Boolean(entrada.ativo);
                if (tipo === 'servico') {
                    exigir(Number.isFinite(entrada.preco) && entrada.preco > 0 && Number.isInteger(entrada.duracao) && entrada.duracao >= 5 && entrada.duracao <= 1440 && entrada.duracao % 5 === 0, 'Informe um preço positivo e uma duração de 5 a 1440 minutos, em múltiplos de 5.');
                    Object.assign(item, { descricao: texto(entrada.descricao), categoria: texto(entrada.categoria), preco: entrada.preco, duracao: entrada.duracao });
                } else {
                    exigir(texto(entrada.especialidade), 'Informe a especialidade.');
                    const ids = [...new Set(entrada.servicosIds || [])];
                    exigir(ids.length && ids.every(/* Recebe: identificador de um serviço.
                     * Faz: Confere se o identificador pertence a um serviço da unidade.
                     * Retorna: true quando a condição é atendida; false nos demais casos. */ id => estado.servicos.some(/* Recebe: objeto de um serviço.
                     * Faz: Compara o identificador e confere a unidade e a exclusão do serviço.
                     * Retorna: true quando a condição é atendida; false nos demais casos. */ servico => servico.id === id && servico.barbeariaId === loja.id && !servico.excluido)), 'Vincule pelo menos um serviço da sua barbearia.');
                    Object.assign(item, { especialidade: texto(entrada.especialidade), foto: entrada.foto || item.foto || '../images/imagem-topo-client.jpg', servicosIds: ids, nota: item.nota || 0, totalAvaliacoes: item.totalAvaliacoes || 0 });
                }
                if (!id) tabela.push(item);
                return item;
            });
        },
        // Desativa o cadastro sem perder o histórico dos atendimentos.
        /* Recebe: tipo de cadastro e identificador do item.
         * Faz: Confere os vínculos e marca o item como inativo e excluído.
         * Retorna: nenhum valor; mantém o histórico ou lança erro. */
        excluirItem(tipo, id) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere os vínculos e marca o item como inativo e excluído.
             * Retorna: nenhum valor. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                const tabela = tipo === 'servico' ? estado.servicos : estado.barbeiros;
                const item = tabela.find(/* Recebe: objeto de um serviço ou profissional.
                 * Faz: Confere identificador e unidade do cadastro a remover.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === id && item.barbeariaId === loja.id);
                exigir(item, 'Cadastro não encontrado.');
                exigir(!estado.agendamentos.some(/* Recebe: objeto de um agendamento.
                 * Faz: Confere se a reserva está em aberto e usa o profissional ou serviço a remover.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ ag => ag.status === 'em-aberto' && (tipo === 'barbeiro' ? ag.barbeiroId === id : ag.servicosIds.includes(id))), 'Há agendamentos em aberto vinculados a este cadastro. Finalize ou cancele antes de excluir.');
                item.ativo = false;
                item.excluido = true;
            });
        },
        // Confere os intervalos de cada dia antes de salvar o expediente.
        /* Recebe: objeto com o expediente dos dias da semana.
         * Faz: Confere os intervalos e salva uma cópia dos horários.
         * Retorna: nenhum valor; atualiza o expediente ou lança erro. */
        salvarHorarios(horarios) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere os intervalos e salva uma cópia dos horários.
             * Retorna: nenhum valor. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                for (const dia of DIAS) {
                    const horario = horarios[dia];
                    exigir(horario && (!horario.ativo || minutos(horario.inicio) < minutos(horario.fim)), 'A abertura deve ser anterior ao fechamento em todos os dias ativos.');
                }
                loja.horarios = copiar(horarios);
            });
        },
        // Alterna o aviso de barbearia aberta ou fechada.
        /* Recebe: nenhum argumento.
         * Faz: Alterna a indicação de barbearia aberta ou fechada.
         * Retorna: nenhum valor; salva o novo estado. */
        alterarStatus() {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Alterna a indicação de barbearia aberta ou fechada.
             * Retorna: nenhum valor. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                loja.aberta = !loja.aberta;
            });
        },
    });
})();
