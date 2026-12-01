// Serviços, profissionais e horários de funcionamento de cada barbearia.
(() => {
    const api = window.DadosBarberDeck;
    const { DIAS, alterar, contaAtual, texto, exigir, gerarId, copiar, minutos } = api;
    Object.assign(api, {
        // Busca o expediente semanal da barbearia informada.
        obterHorarios(id, estado = this.obterEstado()) { return this.obterBarbeariaPorId(id, estado)?.horarios || {}; },
        // Lista só os serviços desta barbearia, respeitando as opções de status.
        listarServicos(id, apenasAtivos = true, estado = this.obterEstado()) {
            return estado.servicos.filter(item => item.barbeariaId === Number(id) && !item.excluido && (!apenasAtivos || item.ativo));
        },
        // Lista só os profissionais da barbearia informada.
        listarBarbeiros(id, apenasAtivos = true, estado = this.obterEstado()) {
            return estado.barbeiros.filter(item => item.barbeariaId === Number(id) && !item.excluido && (!apenasAtivos || item.ativo));
        },
        // Inclui ou edita um serviço ou profissional da própria barbearia.
        salvarItem(tipo, entrada, id = null) {
            exigir(['servico', 'barbeiro'].includes(tipo), 'Tipo de cadastro inválido.');
            return alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                const tabela = tipo === 'servico' ? estado.servicos : estado.barbeiros;
                const item = id ? tabela.find(item => item.id === id && item.barbeariaId === loja.id && !item.excluido) : { id: gerarId(tipo), barbeariaId: loja.id, ativo: true };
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
                    exigir(ids.length && ids.every(id => estado.servicos.some(servico => servico.id === id && servico.barbeariaId === loja.id && !servico.excluido)), 'Vincule pelo menos um serviço da sua barbearia.');
                    Object.assign(item, { especialidade: texto(entrada.especialidade), foto: entrada.foto || item.foto || '../images/imagem-topo-client.jpg', servicosIds: ids, nota: item.nota || 0, totalAvaliacoes: item.totalAvaliacoes || 0 });
                }
                if (!id) tabela.push(item);
                return item;
            });
        },
        // Desativa o cadastro sem perder o histórico dos atendimentos.
        excluirItem(tipo, id) {
            alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                const tabela = tipo === 'servico' ? estado.servicos : estado.barbeiros;
                const item = tabela.find(item => item.id === id && item.barbeariaId === loja.id);
                exigir(item, 'Cadastro não encontrado.');
                exigir(!estado.agendamentos.some(ag => ag.status === 'em-aberto' && (tipo === 'barbeiro' ? ag.barbeiroId === id : ag.servicosIds.includes(id))), 'Há agendamentos em aberto vinculados a este cadastro. Finalize ou cancele antes de excluir.');
                item.ativo = false;
                item.excluido = true;
            });
        },
        // Confere os intervalos de cada dia antes de salvar o expediente.
        salvarHorarios(horarios) {
            alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                for (const dia of DIAS) {
                    const horario = horarios[dia];
                    exigir(horario && (!horario.ativo || minutos(horario.inicio) < minutos(horario.fim)), 'A abertura deve ser anterior ao fechamento em todos os dias ativos.');
                }
                loja.horarios = copiar(horarios);
            });
        },
        // Alterna o aviso de barbearia aberta ou fechada.
        alterarStatus() {
            alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                loja.aberta = !loja.aberta;
            });
        },
    });
})();
