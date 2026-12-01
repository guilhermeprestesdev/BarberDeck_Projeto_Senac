// Leitura do JSON, armazenamento local e preparação dos exemplos.
/* Recebe: nenhum argumento.
 * Faz: Prepara o acesso aos dados, os exemplos e o armazenamento.
 * Retorna: objeto de dados. */
window.DadosBarberDeck = (() => {
    const CHAVE = 'barberdeck_estado_v2';
    const { DIAS, copiar, visitante, minutos, exigir } = window.UtilitariosBarberDeck;
    let exemplos;

    // Ajusta as datas dos exemplos e preserva horários livres para os testes.
    /* Recebe: objeto do banco lido do JSON.
     * Faz: Copia os exemplos, ajusta datas e evita conflitos nos horários em aberto.
     * Retorna: cópia do banco com datas prontas para o teste. */
    function prepararExemplos(banco) {
        const copia = copiar(banco);
        for (const item of [...copia.agendamentos, ...copia.bloqueiosAgenda]) {
            // O histórico do painel usa o mês atual ou anterior, sem criar datas futuras.
            if (Number.isInteger(item.mesRelativo)) {
                const hoje = new Date();
                const dia = item.mesRelativo === 0 ? Math.min(item.diaDoMes, hoje.getDate()) : item.diaDoMes;
                item.data = api.formatarData(new Date(hoje.getFullYear(), hoje.getMonth() + item.mesRelativo, dia));
                delete item.mesRelativo;
                delete item.diaDoMes;
                continue;
            }
            if (!Number.isInteger(item.diaRelativo)) continue;
            const data = new Date();
            data.setDate(data.getDate() + item.diaRelativo);
            const loja = copia.barbearias.find(/* Recebe: objeto de uma barbearia.
             * Faz: Procura a barbearia do agendamento de exemplo.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ loja => loja.id === item.barbeariaId);
            if (item.diaRelativo >= 0) {
                for (let i = 0; i < 21; i++) {
                    const inicio = minutos(item.hora || item.inicio);
                    const fim = item.hora ? inicio + item.duracaoTotal : minutos(item.fim);
                    const conflito = copia.agendamentos.some(/* Recebe: outro item da lista.
                     * Faz: Verifica se um exemplo em aberto já ocupa esse horário do profissional.
                     * Retorna: true quando a condição é atendida; false nos demais casos. */ outro => outro !== item && outro.status === 'em-aberto' && outro.barbeiroId === item.barbeiroId && outro.data === api.formatarData(data) && inicio < minutos(outro.hora) + outro.duracaoTotal && fim > minutos(outro.hora));
                    if (loja.horarios[DIAS[data.getDay()]].ativo && !conflito) break;
                    data.setDate(data.getDate() + 1);
                }
            }
            item.data = api.formatarData(data);
            delete item.diaRelativo;
        }
        return copia;
    }

    // Aproveita os dados antigos sem apagar a cópia da versão anterior.
    /* Recebe: banco de exemplos preparado.
     * Faz: Aproveita dados da versão antiga e mantém a cópia anterior no navegador.
     * Retorna: objeto do banco com os dados que puderam ser recuperados. */
    function migrarAnterior(banco) {
        const salvo = localStorage.getItem('barberdeck_estado_v1');
        if (!salvo) return banco;
        try {
            const antigo = JSON.parse(salvo);
            if (antigo.cliente) banco.clientes[0] = { ...banco.clientes[0], ...antigo.cliente };
            for (const loja of antigo.barbearias || []) {
                const atual = banco.barbearias.find(/* Recebe: objeto de uma barbearia.
                 * Faz: Procura a barbearia correspondente ao cadastro antigo.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === loja.id);
                if (atual) Object.assign(atual, loja);
            }
            if (antigo.horariosFuncionamento) banco.barbearias[0].horarios = antigo.horariosFuncionamento;
            for (const tabela of ['servicos', 'barbeiros']) {
                if (Array.isArray(antigo[tabela])) banco[tabela] = [...banco[tabela].filter(/* Recebe: objeto de um serviço ou profissional.
                 * Faz: Mantém os registros das demais barbearias durante a migração.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId !== 1), ...antigo[tabela]];
            }
            if (Array.isArray(antigo.agendamentos)) banco.agendamentos = antigo.agendamentos.map(/* Recebe: item da lista.
             * Faz: Monta uma cópia do registro com seus identificadores de serviços.
             * Retorna: objeto com dados copiados, servicosIds. */ item => ({ ...item, servicosIds: item.servicosIds || banco.servicos.filter(/* Recebe: objeto de um serviço.
             * Faz: Confere a unidade e o nome do serviço usado na reserva antiga.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ servico => servico.barbeariaId === item.barbeariaId && item.servicos.includes(servico.nome)).map(/* Recebe: objeto de um serviço.
             * Faz: Extrai o identificador do item ou localiza o cadastro correspondente.
             * Retorna: identificador do registro. */ servico => servico.id) }));
            if (Array.isArray(antigo.bloqueiosAgenda)) banco.bloqueiosAgenda = antigo.bloqueiosAgenda.map(/* Recebe: item da lista.
             * Faz: Monta uma cópia do registro com o vínculo da barbearia.
             * Retorna: objeto com dados copiados, barbeariaId. */ item => ({ ...item, barbeariaId: banco.barbeiros.find(/* Recebe: objeto de um profissional.
             * Faz: Procura o profissional do bloqueio antigo para descobrir sua unidade.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ barbeiro => barbeiro.id === item.barbeiroId)?.barbeariaId || 1 }));
        } catch { /* A cópia anterior permanece intacta na chave v1. */ }
        banco.sessao = visitante();
        return banco;
    }

    const api = {
        ...window.UtilitariosBarberDeck,
        // Lê uma cópia dos dados que estão salvos neste navegador.
        /* Recebe: nenhum argumento.
         * Faz: Lê o texto salvo no localStorage e converte com JSON.parse.
         * Retorna: objeto do banco, ou null quando ainda não existe estado salvo. */
        obterEstado() {
            return JSON.parse(localStorage.getItem(CHAVE));
        },
        // Grava a alteração e avisa as partes da tela que usam esses dados.
        /* Recebe: objeto com o estado do sistema.
         * Faz: Converte para JSON, grava no localStorage e avisa a interface.
         * Retorna: nenhum valor; lança erro se não conseguir gravar. */
        salvarEstado(estado) {
            try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
            catch { throw new Error('Não foi possível salvar os dados. Libere espaço no navegador ou use uma foto menor.'); }
            window.dispatchEvent(new CustomEvent('barberdeck:estado-atualizado'));
        },
        // Cada alteração só é gravada depois que as regras da operação passam.
        /* Recebe: função que recebe uma cópia do estado.
         * Faz: Executa a alteração e só grava se ela terminar sem erro.
         * Retorna: resultado devolvido pela função recebida. */
        alterar(acao) {
            const estado = api.obterEstado();
            const resultado = acao(estado);
            api.salvarEstado(estado);
            return resultado;
        },
        // Uma barbearia nova recebe uma cópia do expediente de exemplo.
        /* Recebe: nenhum argumento.
         * Faz: Copia o expediente usado como modelo nas novas barbearias.
         * Retorna: objeto com os horários de cada dia da semana. */
        obterHorariosPadrao() { return copiar(exemplos.barbearias[0].horarios); }
    };

    // As telas aguardam esta Promise para não ler um banco que ainda não carregou.
    /* Recebe: nenhum argumento.
     * Faz: Carrega o JSON inicial, aproveita o estado salvo e inclui exemplos que ainda faltam.
     * Retorna: Promise com true quando carrega; o catch trata a falha. */
    api.pronto = (async () => {
        const resposta = await fetch('../dados/banco.json');
        exigir(resposta.ok, 'Não foi possível ler o banco de testes.');
        exemplos = await resposta.json();
        const salvo = localStorage.getItem(CHAVE);
        const base = prepararExemplos(exemplos);
        const estado = salvo ? JSON.parse(salvo) : migrarAnterior(copiar(base));
        // Acrescenta o novo histórico de exemplo sem apagar dados nem repetir registros.
        const novos = base.agendamentos.filter(/* Recebe: objeto de um agendamento de exemplo.
         * Faz: Seleciona somente exemplos do painel que ainda não foram salvos.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item =>
            item.id.startsWith('ag-demo-painel-') && !estado.agendamentos.some(/* Recebe: objeto de um agendamento salvo.
             * Faz: Confere se o exemplo já existe pelo identificador.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ atual => atual.id === item.id)
        );
        estado.agendamentos.push(...novos);
        if (!salvo || novos.length) api.salvarEstado(estado);
        return true;
    })().catch(/* Recebe: objeto de erro.
     * Faz: Trata a falha de carregamento e informa o problema na página.
     * Retorna: booleano. */ erro => {
        console.error('Erro ao iniciar o banco de testes:', erro);
        /* Recebe: nenhum argumento.
         * Faz: Coloca na página a mensagem de falha ao carregar o banco.
         * Retorna: nenhum valor; atualiza a página. */
        const mostrar = () => { const aviso = document.createElement('p'); aviso.setAttribute('role', 'alert'); aviso.textContent = `${erro.message} Execute o site em um servidor local e confira o arquivo banco.json.`; document.body.prepend(aviso); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mostrar);
        else mostrar();
        return false;
    });

    // Uma mudança feita em outra aba também precisa chegar à interface atual.
    /* Recebe: evento de storage.
     * Faz: Avisa a interface quando o estado é alterado em outra aba.
     * Retorna: nenhum valor. */
    window.addEventListener('storage', evento => {
        if (evento.key === CHAVE) window.dispatchEvent(new CustomEvent('barberdeck:estado-atualizado'));
    });
    return api;
})();
