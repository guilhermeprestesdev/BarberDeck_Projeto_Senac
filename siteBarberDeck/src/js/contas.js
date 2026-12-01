// Login, cadastro, perfil, senha e plano das contas de demonstração.
(() => {
    const api = window.DadosBarberDeck;
    const { alterar, texto, digitos, exigir, gerarId, visitante } = api;
    const { validarSenha } = window.ValidacaoBarberDeck;

    // Confere qual conta está conectada e se ela pode realizar a ação.
    function contaAtual(estado, tipo) {
        const sessao = estado.sessao;
        exigir(sessao.tipo !== 'visitante' && (!tipo || tipo === sessao.tipo), tipo ? `Entre com uma conta de ${tipo}.` : 'Entre na sua conta para continuar.');
        const contas = sessao.tipo === 'cliente' ? estado.clientes : estado.barbearias;
        const conta = contas.find(item => item.id === sessao.usuarioId);
        exigir(conta, 'A conta da sessão não foi encontrada. Entre novamente.');
        return conta;
    }

    // Confere os dados da conta e impede e-mail ou CNPJ repetidos.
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

    Object.assign(api, {
        contaAtual,
        // Informa qual conta está usando esta demonstração.
        obterSessao() { return this.obterEstado().sessao; },
        // Procura os dados do cliente conectado.
        obterClienteAtual(estado = this.obterEstado()) {
            return estado.clientes.find(item => item.id === estado.sessao.usuarioId && estado.sessao.tipo === 'cliente') || null;
        },
        // Procura a barbearia da sessão; a URL não escolhe outra conta.
        obterBarbeariaPrincipal(estado = this.obterEstado()) {
            return estado.barbearias.find(item => item.id === estado.sessao.barbeariaId && estado.sessao.tipo === 'barbearia') || null;
        },
        // Encontra a barbearia que foi escolhida na vitrine.
        obterBarbeariaPorId(id, estado = this.obterEstado()) { return estado.barbearias.find(item => item.id === Number(id)) || null; },
        // Confere o e-mail e a senha de teste e registra a sessão local.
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
        // Volta ao modo visitante sem apagar os agendamentos.
        sair() { alterar(estado => { estado.sessao = visitante(); }); },
        // Valida e cria um cliente ou uma barbearia com catálogo próprio.
        cadastrarConta(tipo, entrada) {
            exigir(['cliente', 'barbearia'].includes(tipo), 'Tipo de conta inválido.');
            return alterar(estado => {
                const tabela = tipo === 'cliente' ? estado.clientes : estado.barbearias;
                const campos = tipo === 'cliente' ? ['nome', 'email', 'whatsapp', 'cidade'] : ['nome', 'email', 'whatsapp', 'cidade', 'cnpj', 'cep', 'bairro', 'logradouro'];
                const conta = {};
                for (const campo of campos) conta[campo] = entrada[campo];
                validarConta(estado, conta, tipo);
                validarSenha(entrada.senha, entrada.confirmarSenha);
                Object.assign(conta, { id: Math.max(0, ...tabela.map(item => item.id)) + 1, senha: entrada.senha });
                if (tipo === 'cliente') conta.foto = '../images/imagem-topo-client.jpg';
                else Object.assign(conta, { descricao: '', fotoCapa: '../images/imagem-topo-client.jpg', fotoPerfil: '../images/imagem-topo-client.jpg', aberta: true, nota: 0, totalAvaliacoes: 0, nova: true, destaque: false, plano: ['inicial', 'pro', 'elite'].includes(entrada.plano) ? entrada.plano : 'inicial', horarios: api.obterHorariosPadrao() });
                if (tipo === 'barbearia') conta.destaque = conta.plano !== 'inicial';
                tabela.push(conta);
                estado.sessao = { tipo, usuarioId: conta.id, barbeariaId: tipo === 'barbearia' ? conta.id : null };
                return conta;
            });
        },
        // Atualiza os campos permitidos e mantém os nomes do histórico consistentes.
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
        // Exige a senha atual e confere a confirmação antes da troca.
        alterarSenha(atual, nova, confirmar) {
            alterar(estado => {
                const conta = contaAtual(estado);
                exigir(conta.senha === atual, 'A senha atual está incorreta.');
                validarSenha(nova, confirmar);
                conta.senha = nova;
            });
        },
        // Gera um código local com validade de 15 minutos; não envia e-mail.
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
        // Confere o código, troca a senha e impede a reutilização desse código.
        redefinirSenha(email, codigo, senha, confirmar) {
            alterar(estado => {
                const endereco = texto(email).toLowerCase();
                const pedido = estado.recuperacoes.find(item => item.email === endereco && item.codigo === texto(codigo) && item.expira > Date.now());
                exigir(pedido, 'Código inválido ou expirado. Solicite um novo código.');
                validarSenha(senha, confirmar);
                const conta = [...estado.clientes, ...estado.barbearias].find(item => item.email.toLowerCase() === endereco);
                conta.senha = senha;
                estado.recuperacoes = estado.recuperacoes.filter(item => item.email !== endereco);
            });
        },
        // Muda o plano da demonstração, sem fazer cobrança.
        alterarPlano(plano) {
            alterar(estado => {
                const loja = contaAtual(estado, 'barbearia');
                exigir(['inicial', 'pro', 'elite'].includes(plano), 'Plano inválido.');
                loja.plano = plano;
                loja.destaque = plano !== 'inicial';
            });
        },
    });
})();
