// Indicadores e quantidade de serviços realizados no mês.
(() => {
    const api = window.DadosBarberDeck;
    const { dataLocal } = api;
    Object.assign(api, {
        // Calcula os indicadores usando apenas atendimentos concluídos.
        obterMetricas(id) {
            const agora = new Date();
            const concluidos = this.obterEstado().agendamentos.filter(item =>
                item.barbeariaId === Number(id) && item.status === 'concluido'
            );
            // Compara mês e ano juntos para não misturar períodos de anos diferentes.
            const doMes = deslocamento => {
                const mes = new Date(agora.getFullYear(), agora.getMonth() + deslocamento, 1);
                return concluidos.filter(item => {
                    const data = dataLocal(item.data);
                    return data.getMonth() === mes.getMonth() && data.getFullYear() === mes.getFullYear();
                });
            };
            const atuais = doMes(0);
            const anteriores = doMes(-1);
            const faturamento = atuais.reduce((soma, item) => soma + item.valorTotal, 0);
            const anterior = anteriores.reduce((soma, item) => soma + item.valorTotal, 0);
            return {
                atendimentos: atuais.length,
                faturamento,
                ticketMedio: atuais.length ? faturamento / atuais.length : 0,
                diferencaAtendimentos: atuais.length - anteriores.length,
                crescimento: anterior ? ((faturamento - anterior) / anterior) * 100 : null
            };
        },
        // Um atendimento pode ter vários serviços. Cada serviço entra uma vez no resumo.
        obterServicosDoMes(id) {
            const agora = new Date();
            const resumo = [];
            for (const item of this.obterEstado().agendamentos) {
                const data = dataLocal(item.data);
                const nesteMes = data.getMonth() === agora.getMonth() &&
                    data.getFullYear() === agora.getFullYear();
                if (item.barbeariaId !== Number(id) || item.status !== 'concluido' || !nesteMes) continue;
                for (const nome of item.servicos) {
                    const linha = resumo.find(servico => servico.nome === nome);
                    if (linha) linha.quantidade += 1;
                    else resumo.push({ nome, quantidade: 1 });
                }
            }
            return resumo.sort((a, b) => b.quantidade - a.quantidade || a.nome.localeCompare(b.nome, 'pt-BR'));
        },
    });
})();
