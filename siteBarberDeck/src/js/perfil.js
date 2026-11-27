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
            const agendamentos = estado.agendamentos.filter(item => item.clienteId === conta.id);
            document.getElementById('estatistica-cliente-abertos').textContent = agendamentos.filter(item => item.status === 'em-aberto').length;
            document.getElementById('estatistica-cliente-concluidos').textContent = agendamentos.filter(item => item.status === 'concluido').length;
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

    formulario.addEventListener('submit', evento => {
        evento.preventDefault();
        if (!formulario.reportValidity()) return;
        try {
            dados.atualizarConta(Object.fromEntries(campos.map(campo => [campo, document.getElementById(`perfil-${tipo}-${campo}`).value])));
            renderizar();
            ui.exibirMensagem(mensagem, 'Dados atualizados com sucesso.', 'sucesso');
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });

    ui.selecionarImagem(document.getElementById(`selecao-foto-${tipo}`), imagem => {
        dados.atualizarConta({ [tipo === 'cliente' ? 'foto' : 'fotoPerfil']: imagem });
        renderizar();
        ui.exibirMensagem(mensagem, 'Imagem atualizada.', 'sucesso');
    }, mensagem);
    if (tipo === 'barbearia') {
        ui.selecionarImagem(document.getElementById('selecao-capa-barbearia'), imagem => {
            dados.atualizarConta({ fotoCapa: imagem });
            renderizar();
            ui.exibirMensagem(mensagem, 'Capa atualizada.', 'sucesso');
        }, mensagem);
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
    formularioSenha.addEventListener('submit', evento => {
        evento.preventDefault();
        if (!formularioSenha.reportValidity()) return;
        try {
            dados.alterarSenha(document.getElementById(`${tipo}-senha-atual`).value, document.getElementById(`${tipo}-nova-senha`).value, document.getElementById(`${tipo}-confirmar-nova-senha`).value);
            formularioSenha.reset();
            ui.exibirMensagem(mensagemSenha, 'Senha atualizada. Use a nova senha no próximo login.', 'sucesso');
        } catch (erro) { ui.exibirMensagem(mensagemSenha, erro.message); }
    });
    document.getElementById(`botao-sair-${tipo}`).addEventListener('click', () => {
        dados.sair();
        location.href = 'index.html';
    });
    renderizar();
});
