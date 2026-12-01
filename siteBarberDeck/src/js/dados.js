// Leitura do JSON, armazenamento local e preparação dos exemplos.
window.DadosBarberDeck = (() => {
    const CHAVE = 'barberdeck_estado_v2';
    const { DIAS, copiar, visitante, minutos, exigir } = window.UtilitariosBarberDeck;
    let exemplos;

    // Ajusta as datas dos exemplos e preserva horários livres para os testes.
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
            const loja = copia.barbearias.find(loja => loja.id === item.barbeariaId);
            if (item.diaRelativo >= 0) {
                for (let i = 0; i < 21; i++) {
                    const inicio = minutos(item.hora || item.inicio);
                    const fim = item.hora ? inicio + item.duracaoTotal : minutos(item.fim);
                    const conflito = copia.agendamentos.some(outro => outro !== item && outro.status === 'em-aberto' && outro.barbeiroId === item.barbeiroId && outro.data === api.formatarData(data) && inicio < minutos(outro.hora) + outro.duracaoTotal && fim > minutos(outro.hora));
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
    function migrarAnterior(banco) {
        const salvo = localStorage.getItem('barberdeck_estado_v1');
        if (!salvo) return banco;
        try {
            const antigo = JSON.parse(salvo);
            if (antigo.cliente) banco.clientes[0] = { ...banco.clientes[0], ...antigo.cliente };
            for (const loja of antigo.barbearias || []) {
                const atual = banco.barbearias.find(item => item.id === loja.id);
                if (atual) Object.assign(atual, loja);
            }
            if (antigo.horariosFuncionamento) banco.barbearias[0].horarios = antigo.horariosFuncionamento;
            for (const tabela of ['servicos', 'barbeiros']) {
                if (Array.isArray(antigo[tabela])) banco[tabela] = [...banco[tabela].filter(item => item.barbeariaId !== 1), ...antigo[tabela]];
            }
            if (Array.isArray(antigo.agendamentos)) banco.agendamentos = antigo.agendamentos.map(item => ({ ...item, servicosIds: item.servicosIds || banco.servicos.filter(servico => servico.barbeariaId === item.barbeariaId && item.servicos.includes(servico.nome)).map(servico => servico.id) }));
            if (Array.isArray(antigo.bloqueiosAgenda)) banco.bloqueiosAgenda = antigo.bloqueiosAgenda.map(item => ({ ...item, barbeariaId: banco.barbeiros.find(barbeiro => barbeiro.id === item.barbeiroId)?.barbeariaId || 1 }));
        } catch { /* A cópia anterior permanece intacta na chave v1. */ }
        banco.sessao = visitante();
        return banco;
    }

    const api = {
        ...window.UtilitariosBarberDeck,
        // Lê uma cópia dos dados que estão salvos neste navegador.
        obterEstado() {
            return JSON.parse(localStorage.getItem(CHAVE));
        },
        // Grava a alteração e avisa as partes da tela que usam esses dados.
        salvarEstado(estado) {
            try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
            catch { throw new Error('Não foi possível salvar os dados. Libere espaço no navegador ou use uma foto menor.'); }
            window.dispatchEvent(new CustomEvent('barberdeck:estado-atualizado'));
        },
        // Cada alteração só é gravada depois que as regras da operação passam.
        alterar(acao) {
            const estado = api.obterEstado();
            const resultado = acao(estado);
            api.salvarEstado(estado);
            return resultado;
        },
        // Uma barbearia nova recebe uma cópia do expediente de exemplo.
        obterHorariosPadrao() { return copiar(exemplos.barbearias[0].horarios); }
    };

    // As telas aguardam esta Promise para não ler um banco que ainda não carregou.
    api.pronto = (async () => {
        const resposta = await fetch('../dados/banco.json');
        exigir(resposta.ok, 'Não foi possível ler o banco de testes.');
        exemplos = await resposta.json();
        const salvo = localStorage.getItem(CHAVE);
        const base = prepararExemplos(exemplos);
        const estado = salvo ? JSON.parse(salvo) : migrarAnterior(copiar(base));
        // Acrescenta o novo histórico de exemplo sem apagar dados nem repetir registros.
        const novos = base.agendamentos.filter(item =>
            item.id.startsWith('ag-demo-painel-') && !estado.agendamentos.some(atual => atual.id === item.id)
        );
        estado.agendamentos.push(...novos);
        if (!salvo || novos.length) api.salvarEstado(estado);
        return true;
    })().catch(erro => {
        console.error('Erro ao iniciar o banco de testes:', erro);
        const mostrar = () => { const aviso = document.createElement('p'); aviso.setAttribute('role', 'alert'); aviso.textContent = `${erro.message} Execute o site em um servidor local e confira o arquivo banco.json.`; document.body.prepend(aviso); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mostrar);
        else mostrar();
        return false;
    });

    // Uma mudança feita em outra aba também precisa chegar à interface atual.
    window.addEventListener('storage', evento => {
        if (evento.key === CHAVE) window.dispatchEvent(new CustomEvent('barberdeck:estado-atualizado'));
    });
    return api;
})();
