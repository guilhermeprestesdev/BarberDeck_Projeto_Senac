// Indicadores e quantidade de serviços realizados no mês.
/* Recebe: nenhum argumento.
 * Faz: Acrescenta os cálculos dos indicadores ao objeto de dados.
 * Retorna: nenhum valor. */
(() => {
    const api = window.DadosBarberDeck;
    const { dataLocal } = api;
    Object.assign(api, {
        // Calcula os indicadores usando apenas atendimentos concluídos.
        /* Recebe: identificador da barbearia.
         * Faz: Calcula atendimentos, faturamento, ticket médio e comparação mensal.
         * Retorna: objeto com os indicadores calculados. */
        obterMetricas(id) {
            const agora = new Date();
            const concluidos = this.obterEstado().agendamentos.filter(/* Recebe: item da lista.
             * Faz: Seleciona atendimentos concluídos da barbearia consultada.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item =>
                item.barbeariaId === Number(id) && item.status === 'concluido'
            );
            // Compara mês e ano juntos para não misturar períodos de anos diferentes.
            /* Recebe: número de meses para avançar ou voltar a partir do mês atual.
             * Faz: Filtra os concluídos pelo mês e pelo ano escolhidos.
             * Retorna: array com os atendimentos concluídos do período. */
            const doMes = deslocamento => {
                const mes = new Date(agora.getFullYear(), agora.getMonth() + deslocamento, 1);
                return concluidos.filter(/* Recebe: item da lista.
                 * Faz: Compara mês e ano do atendimento com o período consultado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => {
                    const data = dataLocal(item.data);
                    return data.getMonth() === mes.getMonth() && data.getFullYear() === mes.getFullYear();
                });
            };
            const atuais = doMes(0);
            const anteriores = doMes(-1);
            const faturamento = atuais.reduce(/* Recebe: total acumulado; item da lista.
             * Faz: Soma o valor do atendimento ao total que já foi acumulado.
             * Retorna: número com o total acumulado até este item. */ (soma, item) => soma + item.valorTotal, 0);
            const anterior = anteriores.reduce(/* Recebe: total acumulado; item da lista.
             * Faz: Soma o valor do atendimento ao total que já foi acumulado.
             * Retorna: número com o total acumulado até este item. */ (soma, item) => soma + item.valorTotal, 0);
            return {
                atendimentos: atuais.length,
                faturamento,
                ticketMedio: atuais.length ? faturamento / atuais.length : 0,
                diferencaAtendimentos: atuais.length - anteriores.length,
                crescimento: anterior ? ((faturamento - anterior) / anterior) * 100 : null
            };
        },
        // Um atendimento pode ter vários serviços. Cada serviço entra uma vez no resumo.
        /* Recebe: identificador da barbearia.
         * Faz: Conta os serviços dos concluídos no mês e ordena o resumo.
         * Retorna: array com nome e quantidade de cada serviço. */
        obterServicosDoMes(id) {
            const agora = new Date();
            const resumo = [];
            for (const item of this.obterEstado().agendamentos) {
                const data = dataLocal(item.data);
                const nesteMes = data.getMonth() === agora.getMonth() &&
                    data.getFullYear() === agora.getFullYear();
                if (item.barbeariaId !== Number(id) || item.status !== 'concluido' || !nesteMes) continue;
                for (const nome of item.servicos) {
                    const linha = resumo.find(/* Recebe: objeto com nome e quantidade de um serviço.
                     * Faz: Compara o nome do serviço com o nome que está sendo contado.
                     * Retorna: true quando a condição é atendida; false nos demais casos. */ servico => servico.nome === nome);
                    if (linha) linha.quantidade += 1;
                    else resumo.push({ nome, quantidade: 1 });
                }
            }
            return resumo.sort(/* Recebe: primeiro item comparado; segundo item comparado.
             * Faz: Compara quantidade e nome para ordenar o resumo.
             * Retorna: número negativo, zero ou positivo indicando a ordem. */ (a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'));
        },
    });
})();
