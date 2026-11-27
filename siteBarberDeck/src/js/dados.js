// Banco de testes: lê o JSON inicial e grava as alterações no navegador.
// As páginas usam estas funções; nenhuma delas precisa conhecer PHP ou MySQL.
window.DadosBarberDeck = (() => {
    const CHAVE = 'barberdeck_estado_v2';
    const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    const visitante = () => ({ tipo: 'visitante', usuarioId: null, barbeariaId: null });
    const copiar = valor => JSON.parse(JSON.stringify(valor));
    const texto = valor => String(valor ?? '').trim();
    const digitos = valor => texto(valor).replace(/\D/g, '');
    const exigir = (condicao, mensagem) => { if (!condicao) throw new Error(mensagem); };
    const gerarId = prefixo => `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    let exemplos;

    function dataLocal(valor) {
        if (valor instanceof Date) return new Date(valor.getFullYear(), valor.getMonth(), valor.getDate());
        const partes = texto(valor).split(/[/-]/).map(Number);
        const [ano, mes, dia] = String(partes[0]).length === 4 ? partes : [partes[2], partes[1], partes[0]];
        const data = new Date(ano, mes - 1, dia);
        exigir(partes.length === 3 && data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia, 'Informe uma data válida.');
        return data;
    }

    function minutos(hora) {
        exigir(/^([01]\d|2[0-3]):[0-5]\d$/.test(hora), 'Informe um horário válido.');
        const [h, m] = hora.split(':').map(Number);
        return h * 60 + m;
    }

    function contaAtual(estado, tipo) {
        const sessao = estado.sessao;
        exigir(sessao.tipo !== 'visitante' && (!tipo || tipo === sessao.tipo), tipo ? `Entre com uma conta de ${tipo}.` : 'Entre na sua conta para continuar.');
        const contas = sessao.tipo === 'cliente' ? estado.clientes : estado.barbearias;
        const conta = contas.find(item => item.id === sessao.usuarioId);
        exigir(conta, 'A conta da sessão não foi encontrada. Entre novamente.');
        return conta;
    }

    function alterar(acao) {
        const estado = api.obterEstado();
        const resultado = acao(estado);
        api.salvarEstado(estado);
        return resultado;
    }

    function validarConta(estado, conta, tipo) {
        for (const campo of tipo === 'cliente' ? ['nome', 'cidade', 'email'] : ['nome', 'cidade', 'bairro', 'logradouro', 'email']) {
            conta[campo] = texto(conta[campo]);
            exigir(conta[campo], 'Preencha todos os campos obrigatórios.');
        }
        conta.email = conta.email.toLowerCase();
        exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(conta.email), 'Informe um e-mail válido.');
        exigir(![...estado.clientes, ...estado.barbearias].some(item => item !== conta && item.email.toLowerCase() === conta.email), 'Este e-mail já possui uma conta.');
        exigir([10, 11].includes(digitos(conta.whatsapp).length), 'Informe um telefone com DDD.');
        conta.whatsapp = api.aplicarMascaraTelefone(conta.whatsapp);
        if (tipo === 'barbearia') {
            exigir(digitos(conta.cnpj).length === 14, 'O CNPJ deve ter 14 dígitos.');
            exigir(!estado.barbearias.some(item => item !== conta && digitos(item.cnpj) === digitos(conta.cnpj)), 'Este CNPJ já está cadastrado.');
            exigir(digitos(conta.cep).length === 8, 'O CEP deve ter 8 dígitos.');
            conta.cnpj = api.aplicarMascaraCNPJ(conta.cnpj);
            conta.cep = api.aplicarMascaraCEP(conta.cep);
        }
    }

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

    function agendamentoPermitido(estado, id) {
        const conta = contaAtual(estado);
        const item = estado.agendamentos.find(agendamento => agendamento.id === id);
        exigir(item && (estado.sessao.tipo === 'cliente' ? item.clienteId === conta.id : item.barbeariaId === conta.id), 'Agendamento não encontrado para esta conta.');
        return item;
    }

    function prepararExemplos(banco) {
        const copia = copiar(banco);
        for (const item of [...copia.agendamentos, ...copia.bloqueiosAgenda]) {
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
        obterEstado() {
            return JSON.parse(localStorage.getItem(CHAVE));
        },
        salvarEstado(estado) {
            try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
            catch { throw new Error('Não foi possível salvar os dados. Libere espaço no navegador ou use uma foto menor.'); }
            window.dispatchEvent(new CustomEvent('barberdeck:estado-atualizado'));
        },
        obterSessao() { return this.obterEstado().sessao; },
        obterClienteAtual(estado = this.obterEstado()) {
            return estado.clientes.find(item => item.id === estado.sessao.usuarioId && estado.sessao.tipo === 'cliente') || null;
        },
        obterBarbeariaPrincipal(estado = this.obterEstado()) {
            return estado.barbearias.find(item => item.id === estado.sessao.barbeariaId && estado.sessao.tipo === 'barbearia') || null;
        },
        obterBarbeariaPorId(id, estado = this.obterEstado()) { return estado.barbearias.find(item => item.id === Number(id)) || null; },
        obterHorarios(id, estado = this.obterEstado()) { return this.obterBarbeariaPorId(id, estado)?.horarios || {}; },
        listarServicos(id, apenasAtivos = true, estado = this.obterEstado()) {
            return estado.servicos.filter(item => item.barbeariaId === Number(id) && !item.excluido && (!apenasAtivos || item.ativo));
        },
        listarBarbeiros(id, apenasAtivos = true, estado = this.obterEstado()) {
            return estado.barbeiros.filter(item => item.barbeariaId === Number(id) && !item.excluido && (!apenasAtivos || item.ativo));
        },
        entrar(email, senha) {
            return alterar(estado => {
                const endereco = texto(email).toLowerCase();
                let tipo = 'cliente';
                let conta = estado.clientes.find(item => item.email.toLowerCase() === endereco);
                if (!conta) { tipo = 'barbearia'; conta = estado.barbearias.find(item => item.email.toLowerCase() === endereco); }
                exigir(conta && conta.senha === senha, 'E-mail ou senha incorretos.');
                estado.sessao = { tipo, usuarioId: conta.id, barbeariaId: tipo === 'barbearia' ? conta.id : null };
                return estado.sessao;
            });
        },
        sair() { alterar(estado => { estado.sessao = visitante(); }); },
        cadastrarConta(tipo, entrada) {
            exigir(['cliente', 'barbearia'].includes(tipo), 'Tipo de conta inválido.');
            return alterar(estado => {
                const tabela = tipo === 'cliente' ? estado.clientes : estado.barbearias;
                const campos = tipo === 'cliente' ? ['nome', 'email', 'whatsapp', 'cidade'] : ['nome', 'email', 'whatsapp', 'cidade', 'cnpj', 'cep', 'bairro', 'logradouro'];
                const conta = {};
                for (const campo of campos) conta[campo] = entrada[campo];
                validarConta(estado, conta, tipo);
                exigir(typeof entrada.senha === 'string' && entrada.senha.length >= 8, 'A senha deve ter no mínimo 8 caracteres.');
                Object.assign(conta, { id: Math.max(0, ...tabela.map(item => item.id)) + 1, senha: entrada.senha });
                if (tipo === 'cliente') conta.foto = '../images/imagem-topo-client.jpg';
                else Object.assign(conta, { descricao: '', fotoCapa: '../images/imagem-topo-client.jpg', fotoPerfil: '../images/imagem-topo-client.jpg', aberta: true, nota: 0, totalAvaliacoes: 0, nova: true, destaque: false, plano: ['inicial', 'pro', 'elite'].includes(entrada.plano) ? entrada.plano : 'inicial', horarios: copiar(exemplos.barbearias[0].horarios) });
                if (tipo === 'barbearia') conta.destaque = conta.plano !== 'inicial';
                tabela.push(conta);
                estado.sessao = { tipo, usuarioId: conta.id, barbeariaId: tipo === 'barbearia' ? conta.id : null };
                return conta;
            });
        },
        atualizarConta(entrada) {
            alterar(estado => {
                const conta = contaAtual(estado);
                const permitidos = estado.sessao.tipo === 'cliente' ? ['nome', 'email', 'whatsapp', 'cidade', 'foto'] : ['nome', 'email', 'whatsapp', 'cidade', 'cnpj', 'cep', 'bairro', 'logradouro', 'descricao', 'fotoPerfil', 'fotoCapa'];
                for (const campo of permitidos) if (campo in entrada) conta[campo] = entrada[campo];
                validarConta(estado, conta, estado.sessao.tipo);
                for (const item of estado.agendamentos) {
                    if (estado.sessao.tipo === 'cliente' && item.clienteId === conta.id) Object.assign(item, { clienteNome: conta.nome, clienteTelefone: conta.whatsapp });
                    if (estado.sessao.tipo === 'barbearia' && item.barbeariaId === conta.id) Object.assign(item, { barbeariaNome: conta.nome, enderecoBarbearia: `${conta.logradouro} - ${conta.bairro}, ${conta.cidade}` });
                }
            });
        },
        alterarSenha(atual, nova, confirmar) {
            alterar(estado => {
                const conta = contaAtual(estado);
                exigir(conta.senha === atual, 'A senha atual está incorreta.');
                exigir(nova.length >= 8, 'A nova senha deve ter no mínimo 8 caracteres.');
                exigir(nova === confirmar, 'A confirmação de senha não confere.');
                conta.senha = nova;
            });
        },
        solicitarRecuperacao(email) {
            return alterar(estado => {
                const conta = [...estado.clientes, ...estado.barbearias].find(item => item.email.toLowerCase() === texto(email).toLowerCase());
                exigir(conta, 'Não há uma conta com esse e-mail nesta demonstração.');
                const codigo = String(Math.floor(100000 + Math.random() * 900000));
                estado.recuperacoes = estado.recuperacoes.filter(item => item.email !== conta.email);
                estado.recuperacoes.push({ id: gerarId('recuperacao'), email: conta.email.toLowerCase(), codigo, expira: Date.now() + 15 * 60 * 1000 });
                return codigo;
            });
        },
        redefinirSenha(email, codigo, senha, confirmar) {
            alterar(estado => {
                const endereco = texto(email).toLowerCase();
                const pedido = estado.recuperacoes.find(item => item.email === endereco && item.codigo === texto(codigo) && item.expira > Date.now());
                exigir(pedido, 'Código inválido ou expirado. Solicite um novo código.');
                exigir(senha.length >= 8 && senha === confirmar, 'Use uma senha de pelo menos 8 caracteres e confirme a mesma senha.');
                const conta = [...estado.clientes, ...estado.barbearias].find(item => item.email.toLowerCase() === endereco);
                conta.senha = senha;
                estado.recuperacoes = estado.recuperacoes.filter(item => item.email !== endereco);
            });
        },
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
        cancelarAgendamento(id) { alterar(estado => { const item = agendamentoPermitido(estado, id); exigir(item.status === 'em-aberto', 'Este agendamento não está em aberto.'); item.status = 'cancelado'; }); },
        concluirAgendamento(id) { alterar(estado => { contaAtual(estado, 'barbearia'); const item = agendamentoPermitido(estado, id); exigir(item.status === 'em-aberto', 'Este agendamento já foi finalizado.'); item.status = 'concluido'; }); },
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
        removerBloqueio(id) { alterar(estado => { const loja = contaAtual(estado, 'barbearia'); exigir(estado.bloqueiosAgenda.some(item => item.id === id && item.barbeariaId === loja.id), 'Bloqueio não encontrado.'); estado.bloqueiosAgenda = estado.bloqueiosAgenda.filter(item => item.id !== id); }); },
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
                    exigir(Number.isFinite(entrada.preco) && entrada.preco > 0 && Number.isInteger(entrada.duracao) && entrada.duracao >= 5 && entrada.duracao % 5 === 0, 'Informe um preço positivo e uma duração múltipla de 5 minutos.');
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
        alterarStatus() { alterar(estado => { const loja = contaAtual(estado, 'barbearia'); loja.aberta = !loja.aberta; }); },
        alterarPlano(plano) { alterar(estado => { const loja = contaAtual(estado, 'barbearia'); exigir(['inicial', 'pro', 'elite'].includes(plano), 'Plano inválido.'); loja.plano = plano; loja.destaque = plano !== 'inicial'; }); },
        obterMetricas(id) {
            const agora = new Date();
            const concluidos = this.obterEstado().agendamentos.filter(item => item.barbeariaId === Number(id) && item.status === 'concluido');
            const doMes = deslocamento => concluidos.filter(item => { const data = dataLocal(item.data); const mes = new Date(agora.getFullYear(), agora.getMonth() + deslocamento, 1); return data.getMonth() === mes.getMonth() && data.getFullYear() === mes.getFullYear(); });
            const atuais = doMes(0), anteriores = doMes(-1);
            const faturamento = atuais.reduce((soma, item) => soma + item.valorTotal, 0);
            const anterior = anteriores.reduce((soma, item) => soma + item.valorTotal, 0);
            return { atendimentos: atuais.length, faturamento, ticketMedio: atuais.length ? faturamento / atuais.length : 0, diferencaAtendimentos: atuais.length - anteriores.length, crescimento: anterior ? ((faturamento - anterior) / anterior) * 100 : null };
        },
        formatarData(valor = new Date()) { const data = dataLocal(valor); return `${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}/${data.getFullYear()}`; },
        dataISO(valor = new Date()) { const data = dataLocal(valor); return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`; },
        minutosParaHora(valor) { return `${String(Math.floor(valor / 60)).padStart(2, '0')}:${String(valor % 60).padStart(2, '0')}`; },
        formatarMoeda(valor) { return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); },
        aplicarMascaraTelefone(valor) { const d = digitos(valor).slice(0, 11); if (d.length <= 2) return d; if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`; const corte = d.length <= 10 ? 6 : 7; return `(${d.slice(0, 2)}) ${d.slice(2, corte)}-${d.slice(corte)}`; },
        aplicarMascaraCNPJ(valor) { const d = digitos(valor).slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); },
        aplicarMascaraCEP(valor) { return digitos(valor).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2'); }
    };

    api.pronto = (async () => {
        const resposta = await fetch('../dados/banco.json');
        exigir(resposta.ok, 'Não foi possível ler o banco de testes.');
        exemplos = await resposta.json();
        const salvo = localStorage.getItem(CHAVE);
        if (!salvo) api.salvarEstado(migrarAnterior(prepararExemplos(exemplos)));
        return true;
    })().catch(erro => {
        console.error('Erro ao iniciar o banco de testes:', erro);
        const mostrar = () => { const aviso = document.createElement('p'); aviso.setAttribute('role', 'alert'); aviso.textContent = `${erro.message} Execute o site em um servidor local e confira o arquivo banco.json.`; document.body.prepend(aviso); };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mostrar);
        else mostrar();
        return false;
    });

    window.addEventListener('storage', evento => {
        if (evento.key === CHAVE) window.dispatchEvent(new CustomEvent('barberdeck:estado-atualizado'));
    });
    return api;
})();
