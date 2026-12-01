// Login, cadastro, perfil, senha e plano das contas de demonstração.
/* Recebe: nenhum argumento.
 * Faz: Acrescenta as funções de contas ao objeto de dados.
 * Retorna: nenhum valor. */
(() => {
    const api = window.DadosBarberDeck;
    const { alterar, texto, digitos, exigir, gerarId, visitante } = api;
    const { validarSenha } = window.ValidacaoBarberDeck;

    // Confere qual conta está conectada e se ela pode realizar a ação.
    /* Recebe: estado do banco e tipo de conta opcional.
     * Faz: Confere a sessão e procura a conta conectada.
     * Retorna: objeto do cliente ou da barbearia; lança erro se a sessão não permitir. */
    function contaAtual(estado, tipo) {
        const sessao = estado.sessao;
        exigir(sessao.tipo !== 'visitante' && (!tipo || tipo === sessao.tipo), tipo ? `Entre com uma conta de ${tipo}.` : 'Entre na sua conta para continuar.');
        const contas = sessao.tipo === 'cliente' ? estado.clientes : estado.barbearias;
        const conta = contas.find(/* Recebe: objeto de um cliente ou barbearia.
         * Faz: Compara o identificador da conta com o da sessão.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === sessao.usuarioId);
        exigir(conta, 'A conta da sessão não foi encontrada. Entre novamente.');
        return conta;
    }

    // Confere os dados da conta e impede e-mail ou CNPJ repetidos.
    /* Recebe: estado do banco, dados da conta e tipo de perfil.
     * Faz: Confere campos, formatos e duplicidades e padroniza telefone e documentos.
     * Retorna: nenhum valor; ajusta a conta recebida ou lança erro. */
    function validarConta(estado, conta, tipo) {
        for (const campo of tipo === 'cliente' ? ['nome', 'cidade', 'email'] : ['nome', 'cidade', 'bairro', 'logradouro', 'email']) {
            conta[campo] = texto(conta[campo]);
            exigir(conta[campo], 'Preencha todos os campos obrigatórios.');
        }
        conta.email = conta.email.toLowerCase();
        exigir(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(conta.email), 'Informe um e-mail válido.');
        exigir(![...estado.clientes, ...estado.barbearias].some(/* Recebe: item da lista.
         * Faz: Confere se outra conta já usa o mesmo e-mail.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item !== conta && item.email.toLowerCase() === conta.email), 'Este e-mail já possui uma conta.');
        exigir([10, 11].includes(digitos(conta.whatsapp).length), 'Informe um telefone com DDD.');
        conta.whatsapp = api.aplicarMascaraTelefone(conta.whatsapp);
        if (tipo === 'barbearia') {
            exigir(digitos(conta.cnpj).length === 14, 'O CNPJ deve ter 14 dígitos.');
            exigir(!estado.barbearias.some(/* Recebe: item da lista.
             * Faz: Confere se outro cadastro já usa o mesmo CNPJ.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item !== conta && digitos(item.cnpj) === digitos(conta.cnpj)), 'Este CNPJ já está cadastrado.');
            exigir(digitos(conta.cep).length === 8, 'O CEP deve ter 8 dígitos.');
            conta.cnpj = api.aplicarMascaraCNPJ(conta.cnpj);
            conta.cep = api.aplicarMascaraCEP(conta.cep);
        }
    }

    Object.assign(api, {
        contaAtual,
        // Informa qual conta está usando esta demonstração.
        /* Recebe: nenhum argumento.
         * Faz: Lê a sessão no estado atual.
         * Retorna: objeto com tipo de perfil e identificadores da conta. */
        obterSessao() { return this.obterEstado().sessao; },
        // Procura os dados do cliente conectado.
        /* Recebe: estado do banco opcional.
         * Faz: Procura o cliente que pertence à sessão conectada.
         * Retorna: objeto do cliente ou null quando não há cliente conectado. */
        obterClienteAtual(estado = this.obterEstado()) {
            return estado.clientes.find(/* Recebe: objeto de um cliente.
             * Faz: Confere se o cliente pertence à sessão de cliente conectada.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === estado.sessao.usuarioId && estado.sessao.tipo === 'cliente') || null;
        },
        // Procura a barbearia da sessão; a URL não escolhe outra conta.
        /* Recebe: estado do banco opcional.
         * Faz: Procura a barbearia vinculada à sessão conectada.
         * Retorna: objeto da barbearia ou null quando o perfil não permite. */
        obterBarbeariaPrincipal(estado = this.obterEstado()) {
            return estado.barbearias.find(/* Recebe: objeto de uma barbearia.
             * Faz: Confere se a barbearia pertence à sessão de barbearia conectada.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === estado.sessao.barbeariaId && estado.sessao.tipo === 'barbearia') || null;
        },
        // Encontra a barbearia que foi escolhida na vitrine.
        /* Recebe: objeto de uma barbearia.
         * Faz: Compara o identificador da barbearia com o procurado.
         * Retorna: objeto da barbearia ou null se não encontrar. */
        obterBarbeariaPorId(id, estado = this.obterEstado()) { return estado.barbearias.find(/* Recebe: item da lista.
         * Faz: Compara os identificadores e as condições exigidas para selecionar o registro.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === Number(id)) || null; },
        // Confere o e-mail e a senha de teste e registra a sessão local.
        /* Recebe: e-mail e senha em texto.
         * Faz: Procura a conta, confere a senha de teste e grava a sessão local.
         * Retorna: objeto da sessão; lança erro se o acesso for inválido. */
        entrar(email, senha) {
            return alterar(/* Recebe: cópia do estado do banco.
             * Faz: Procura a conta, confere a senha de teste e grava a sessão local.
             * Retorna: objeto da sessão. */ estado => {
                const endereco = texto(email).toLowerCase();
                let tipo = 'cliente';
                let conta = estado.clientes.find(/* Recebe: item da lista.
                 * Faz: Compara o e-mail do registro com o e-mail procurado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email.toLowerCase() === endereco);
                if (!conta) { tipo = 'barbearia'; conta = estado.barbearias.find(/* Recebe: item da lista.
                 * Faz: Compara o e-mail do registro com o e-mail procurado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email.toLowerCase() === endereco); }
                exigir(conta && conta.senha === senha, 'E-mail ou senha incorretos.');
                estado.sessao = { tipo, usuarioId: conta.id, barbeariaId: tipo === 'barbearia' ? conta.id : null };
                return estado.sessao;
            });
        },
        // Volta ao modo visitante sem apagar os agendamentos.
        /* Recebe: nenhum argumento.
         * Faz: Troca a sessão conectada pelo perfil visitante sem apagar as reservas.
         * Retorna: nenhum valor; salva a sessão atualizada. */
        sair() { alterar(/* Recebe: cópia do estado do banco.
         * Faz: Troca a sessão conectada pelo perfil visitante sem apagar as reservas.
         * Retorna: nenhum valor. */ estado => { estado.sessao = visitante(); }); },
        // Valida e cria um cliente ou uma barbearia com catálogo próprio.
        /* Recebe: tipo de perfil e objeto com os dados do cadastro.
         * Faz: Valida os dados, cria a conta e registra a nova sessão.
         * Retorna: objeto da conta criada; lança erro se o cadastro for inválido. */
        cadastrarConta(tipo, entrada) {
            exigir(['cliente', 'barbearia'].includes(tipo), 'Tipo de conta inválido.');
            return alterar(/* Recebe: cópia do estado do banco.
             * Faz: Prepara e valida a nova conta e registra a sessão no estado.
             * Retorna: objeto da conta criada. */ estado => {
                const tabela = tipo === 'cliente' ? estado.clientes : estado.barbearias;
                const campos = tipo === 'cliente' ? ['nome', 'email', 'whatsapp', 'cidade'] : ['nome', 'email', 'whatsapp', 'cidade', 'cnpj', 'cep', 'bairro', 'logradouro'];
                const conta = {};
                for (const campo of campos) conta[campo] = entrada[campo];
                validarConta(estado, conta, tipo);
                validarSenha(entrada.senha, entrada.confirmarSenha);
                Object.assign(conta, { id: Math.max(0, ...tabela.map(/* Recebe: item da lista.
                 * Faz: Extrai o identificador do item ou localiza o cadastro correspondente.
                 * Retorna: identificador do registro. */ item => item.id)) + 1, senha: entrada.senha });
                if (tipo === 'cliente') conta.foto = '../images/imagem-topo-client.jpg';
                else Object.assign(conta, { descricao: '', fotoCapa: '../images/imagem-topo-client.jpg', fotoPerfil: '../images/imagem-topo-client.jpg', aberta: true, nota: 0, totalAvaliacoes: 0, nova: true, destaque: false, plano: ['inicial', 'pro', 'elite'].includes(entrada.plano) ? entrada.plano : 'inicial', horarios: api.obterHorariosPadrao() });
                if (tipo === 'barbearia') conta.destaque = conta.plano !== 'inicial';
                tabela.push(conta);
                estado.sessao = { tipo, usuarioId: conta.id, barbeariaId: tipo === 'barbearia' ? conta.id : null };
                return conta;
            });
        },
        // Atualiza os campos permitidos e mantém os nomes do histórico consistentes.
        /* Recebe: objeto com os campos que a pessoa quer alterar.
         * Faz: Atualiza os campos permitidos e mantém o histórico com os nomes corretos.
         * Retorna: nenhum valor; grava os dados ou lança erro. */
        atualizarConta(entrada) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Atualiza os campos permitidos e mantém o histórico com os nomes corretos.
             * Retorna: nenhum valor. */ estado => {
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
        /* Recebe: senha atual, nova senha e confirmação.
         * Faz: Confere a senha atual e usa a regra compartilhada para a nova senha.
         * Retorna: nenhum valor; salva a nova senha ou lança erro. */
        alterarSenha(atual, nova, confirmar) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere a senha atual e usa a regra compartilhada para a nova senha.
             * Retorna: nenhum valor. */ estado => {
                const conta = contaAtual(estado);
                exigir(conta.senha === atual, 'A senha atual está incorreta.');
                validarSenha(nova, confirmar);
                conta.senha = nova;
            });
        },
        // Gera um código local com validade de 15 minutos; não envia e-mail.
        /* Recebe: e-mail da conta.
         * Faz: Cria um código local com validade de 15 minutos.
         * Retorna: string do código de teste; lança erro se não encontrar a conta. */
        solicitarRecuperacao(email) {
            return alterar(/* Recebe: cópia do estado do banco.
             * Faz: Cria um código local com validade de 15 minutos.
             * Retorna: string. */ estado => {
                const conta = [...estado.clientes, ...estado.barbearias].find(/* Recebe: item da lista.
                 * Faz: Compara o e-mail do registro com o e-mail procurado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email.toLowerCase() === texto(email).toLowerCase());
                exigir(conta, 'Não há uma conta com esse e-mail nesta demonstração.');
                const codigo = String(Math.floor(100000 + Math.random() * 900000));
                estado.recuperacoes = estado.recuperacoes.filter(/* Recebe: objeto de um pedido de recuperação.
                 * Faz: Mantém apenas pedidos de recuperação de outros e-mails.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email !== conta.email);
                estado.recuperacoes.push({ id: gerarId('recuperacao'), email: conta.email.toLowerCase(), codigo, expira: Date.now() + 15 * 60 * 1000 });
                return codigo;
            });
        },
        // Confere o código, troca a senha e impede a reutilização desse código.
        /* Recebe: e-mail, código de recuperação, nova senha e confirmação.
         * Faz: Confere o código, troca a senha e invalida o código utilizado.
         * Retorna: nenhum valor; salva a troca ou lança erro. */
        redefinirSenha(email, codigo, senha, confirmar) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere o código, troca a senha e invalida o código utilizado.
             * Retorna: nenhum valor. */ estado => {
                const endereco = texto(email).toLowerCase();
                const pedido = estado.recuperacoes.find(/* Recebe: objeto de um pedido de recuperação.
                 * Faz: Confere e-mail, código e prazo de validade do pedido.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email === endereco && item.codigo === texto(codigo) && item.expira > Date.now());
                exigir(pedido, 'Código inválido ou expirado. Solicite um novo código.');
                validarSenha(senha, confirmar);
                const conta = [...estado.clientes, ...estado.barbearias].find(/* Recebe: item da lista.
                 * Faz: Compara o e-mail do registro com o e-mail procurado.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email.toLowerCase() === endereco);
                conta.senha = senha;
                estado.recuperacoes = estado.recuperacoes.filter(/* Recebe: objeto de um pedido de recuperação.
                 * Faz: Remove os pedidos de recuperação do e-mail que acabou de trocar a senha.
                 * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.email !== endereco);
            });
        },
        // Muda o plano da demonstração, sem fazer cobrança.
        /* Recebe: nome do plano escolhido.
         * Faz: Confere o plano e altera a assinatura somente na simulação.
         * Retorna: nenhum valor; atualiza a conta ou lança erro. */
        alterarPlano(plano) {
            alterar(/* Recebe: cópia do estado do banco.
             * Faz: Confere o plano e altera a assinatura somente na simulação.
             * Retorna: nenhum valor. */ estado => {
                const loja = contaAtual(estado, 'barbearia');
                exigir(['inicial', 'pro', 'elite'].includes(plano), 'Plano inválido.');
                loja.plano = plano;
                loja.destaque = plano !== 'inicial';
            });
        },
    });
})();
