// Edição da conta conectada, fotos, senha e plano de demonstração.
/* Recebe: evento de DOMContentLoaded, sem usar seu parâmetro.
 * Faz: Prepara a edição de dados, fotos, senha e plano da conta conectada.
 * Retorna: Promise sem valor. */
document.addEventListener('DOMContentLoaded', async () => {
    const dados = window.DadosBarberDeck;
    const ui = window.InterfaceBarberDeck;
    if (!await dados.pronto || !ui.exigirSessao()) return;
    const tipo = dados.obterSessao().tipo;
    document.getElementById('container-pagina-perfil').dataset.modoPerfil = tipo;
    document.getElementById('visao-perfil-cliente').hidden = tipo !== 'cliente';
    document.getElementById('visao-perfil-barbearia').hidden = tipo !== 'barbearia';

    const campos = tipo === 'cliente' ? ['nome', 'whatsapp', 'cidade', 'email'] : ['nome', 'cnpj', 'whatsapp', 'email', 'descricao', 'cep', 'cidade', 'bairro', 'logradouro'];
    const formulario = document.getElementById(`form-dados-${tipo}`);
    const mensagem = document.getElementById(`mensagem-dados-${tipo}`);
    const planos = {
        inicial: { nome: 'Plano Inicial', preco: 'R$ 0 / 15 dias de teste' },
        pro: { nome: 'Gestão Pro', preco: 'R$ 69,90 / mês' },
        elite: { nome: 'Elite e Destaque', preco: 'R$ 169,90 / mês' }
    };

    // Preenche o perfil e os totais usando os dados da conta conectada.
    /* Recebe: nenhum argumento.
     * Faz: Preenche os campos e os resumos do perfil conectado.
     * Retorna: nenhum valor; atualiza os dados mostrados na página. */
    function renderizar() {
        const estado = dados.obterEstado();
        const conta = tipo === 'cliente' ? dados.obterClienteAtual(estado) : dados.obterBarbeariaPrincipal(estado);
        for (const campo of campos) document.getElementById(`perfil-${tipo}-${campo}`).value = conta[campo] || '';
        const imagem = document.getElementById(`previa-foto-${tipo}`);
        imagem.src = tipo === 'cliente' ? conta.foto : conta.fotoPerfil;
        imagem.alt = ui.descreverImagem(imagem.src, conta.nome);
        if (tipo === 'cliente') {
            document.getElementById('resumo-nome-cliente').textContent = conta.nome;
            document.getElementById('resumo-cidade-cliente').textContent = conta.cidade;
            const agendamentos = estado.agendamentos.filter(/* Recebe: objeto de um agendamento.
             * Faz: Confere se o agendamento pertence ao cliente do perfil.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.clienteId === conta.id);
            document.getElementById('estatistica-cliente-abertos').textContent = agendamentos.filter(/* Recebe: objeto de um agendamento.
             * Faz: Seleciona os atendimentos em aberto do cliente.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.status === 'em-aberto').length;
            document.getElementById('estatistica-cliente-concluidos').textContent = agendamentos.filter(/* Recebe: objeto de um agendamento.
             * Faz: Seleciona os atendimentos concluídos do cliente.
             * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.status === 'concluido').length;
        } else {
            document.getElementById('resumo-nome-barbearia-perfil').textContent = conta.nome;
            document.getElementById('resumo-endereco-barbearia-perfil').textContent = `${conta.bairro} • ${conta.cidade}`;
            const capa = document.getElementById('previa-capa-barbearia');
            capa.src = conta.fotoCapa;
            capa.alt = ui.descreverImagem(capa.src, conta.nome);
            const plano = planos[conta.plano];
            document.getElementById('seletor-plano-barbearia').value = conta.plano;
            document.getElementById('selo-nome-plano-ativo').textContent = plano.nome;
            document.getElementById('texto-preco-plano-ativo').textContent = plano.preco;
        }
    }

    // Salva apenas os campos do perfil que está visível.
    /* Recebe: evento de submit.
     * Faz: Grava os dados permitidos do perfil e mostra sucesso ou erro.
     * Retorna: nenhum valor. */
    formulario.addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            const alteracoes = {};
            for (const campo of campos) {
                alteracoes[campo] = document.getElementById(`perfil-${tipo}-${campo}`).value;
            }
            dados.atualizarConta(alteracoes);
            renderizar();
            ui.exibirMensagem(mensagem, 'Dados atualizados com sucesso.', 'sucesso');
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });

    // Ao escolher a imagem, atualiza a conta e a prévia da tela.
    ui.selecionarImagem(document.getElementById(`selecao-foto-${tipo}`), /* Recebe: string da imagem lida como Data URL.
     * Faz: Salva a foto do perfil e atualiza a tela e a mensagem de sucesso.
     * Retorna: nenhum valor. */ imagem => {
        dados.atualizarConta({ [tipo === 'cliente' ? 'foto' : 'fotoPerfil']: imagem });
        renderizar();
        ui.exibirMensagem(mensagem, 'Imagem atualizada.', 'sucesso');
    }, mensagem);
    if (tipo === 'barbearia') {
        ui.selecionarImagem(document.getElementById('selecao-capa-barbearia'), /* Recebe: string da imagem lida como Data URL.
         * Faz: Salva a foto de capa e atualiza a tela e a mensagem de sucesso.
         * Retorna: nenhum valor. */ imagem => {
            dados.atualizarConta({ fotoCapa: imagem });
            renderizar();
            ui.exibirMensagem(mensagem, 'Capa atualizada.', 'sucesso');
        }, mensagem);
        /* Recebe: evento de change.
         * Faz: Altera o plano na simulação e atualiza o perfil e o aviso.
         * Retorna: nenhum valor. */
        document.getElementById('seletor-plano-barbearia').addEventListener('change', evento => {
            try {
                dados.alterarPlano(evento.target.value);
                renderizar();
                ui.exibirMensagem(mensagem, 'Plano alterado na simulação, sem cobrança.', 'sucesso');
            } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
        });
    }

    const formularioSenha = document.getElementById(`form-senha-${tipo}`);
    const mensagemSenha = document.getElementById(`mensagem-senha-${tipo}`);
    // A senha atual deve conferir antes de aceitar a nova senha.
    /* Recebe: evento de submit.
     * Faz: Pede a troca de senha e limpa o formulário quando ela dá certo.
     * Retorna: nenhum valor. */
    formularioSenha.addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            dados.alterarSenha(document.getElementById(`${tipo}-senha-atual`).value, document.getElementById(`${tipo}-nova-senha`).value, document.getElementById(`${tipo}-confirmar-nova-senha`).value);
            formularioSenha.reset();
            ui.exibirMensagem(mensagemSenha, 'Senha atualizada. Use a nova senha no próximo login.', 'sucesso');
        } catch (erro) { ui.exibirMensagem(mensagemSenha, erro.message); }
    });
    // Sair encerra a sessão, mas preserva os dados salvos.
    /* Recebe: evento de click, sem usar seu parâmetro.
     * Faz: Encerra a sessão e volta à página inicial.
     * Retorna: nenhum valor. */
    document.getElementById(`botao-sair-${tipo}`).addEventListener('click', () => {
        dados.sair();
        location.href = 'index.html';
    });
    renderizar();
});
