// Cadastro de cliente e barbearia em passos, usando as mesmas regras de dados.
document.addEventListener('DOMContentLoaded', async () => {
    if (!await window.DadosBarberDeck.pronto) return;
    const pagina = document.getElementById('container-pagina-cadastro');
    const indicadores = [...document.querySelectorAll('.item-passo-cadastro')];
    const parametros = new URLSearchParams(location.search);
    let perfilAtual = parametros.get('perfil') === 'barbearia' ? 'barbearia' : 'cliente';

    // Cada perfil tem seus próprios campos e guarda o passo em que o usuário está.
    const perfis = {};
    for (const tipo of ['cliente', 'barbearia']) {
        const formulario = document.getElementById(`formulario-cadastro-${tipo}`);
        perfis[tipo] = {
            formulario,
            etapas: [...formulario.querySelectorAll('.etapa-cadastro')],
            botao: document.getElementById(`botao-tipo-${tipo}`),
            voltar: document.getElementById(`botao-voltar-${tipo}`),
            avancar: document.getElementById(`botao-avancar-${tipo}`),
            rotulos: tipo === 'cliente' ? ['Dados Pessoais', 'Acesso'] : ['Empresa', 'Endereço', 'Acesso'],
            passo: 0
        };
    }

    // Mostra o perfil e o passo escolhidos e atualiza os indicadores.
    function atualizarInterface() {
        const atual = perfis[perfilAtual];
        pagina.dataset.perfil = perfilAtual;
        pagina.dataset.passo = String(atual.passo + 1);
        for (const [tipo, perfil] of Object.entries(perfis)) {
            const selecionado = tipo === perfilAtual;
            perfil.formulario.hidden = !selecionado;
            perfil.botao.classList.toggle('ativo', selecionado);
            perfil.botao.setAttribute('aria-selected', String(selecionado));
            perfil.botao.tabIndex = selecionado ? 0 : -1;
            perfil.etapas.forEach((etapa, indice) => etapa.hidden = indice !== perfil.passo);
            perfil.voltar.hidden = perfil.passo === 0;
            perfil.avancar.textContent = perfil.passo === perfil.etapas.length - 1 ? 'Criar conta' : 'Próximo Passo';
        }
        indicadores.forEach((indicador, indice) => {
            indicador.hidden = indice >= atual.etapas.length;
            indicador.querySelector('span').textContent = atual.rotulos[indice] || '';
            indicador.classList.toggle('ativo', indice === atual.passo);
            indicador.classList.toggle('concluido', indice < atual.passo);
            if (indice === atual.passo) indicador.setAttribute('aria-current', 'step');
            else indicador.removeAttribute('aria-current');
        });
    }

    // Confere apenas os campos do passo atual antes de avançar.
    function validarEtapa(perfil) {
        for (const campo of perfil.etapas[perfil.passo].querySelectorAll('input[required]')) {
            campo.setCustomValidity('');
            if (!campo.reportValidity()) return false;
        }
        if (perfil.passo !== perfil.etapas.length - 1) return true;
        const senha = document.getElementById(`${perfilAtual}-senha`);
        const confirmar = document.getElementById(`${perfilAtual}-confirmar-senha`);
        if (senha.value.length < 8) {
            senha.setCustomValidity('A senha deve ter no mínimo 8 caracteres.');
            return senha.reportValidity();
        }
        if (senha.value !== confirmar.value) {
            confirmar.setCustomValidity('As senhas digitadas não conferem.');
            return confirmar.reportValidity();
        }
        return true;
    }

    // Lê os campos do perfil escolhido e pede à camada de dados para salvar.
    function criarConta() {
        const campos = perfilAtual === 'cliente'
            ? ['nome', 'whatsapp', 'cidade', 'email', 'senha']
            : ['nome', 'cnpj', 'whatsapp', 'cep', 'cidade', 'bairro', 'logradouro', 'email', 'senha'];
        // Monta um objeto com o nome e o valor de cada campo deste perfil.
        const entrada = {};
        for (const campo of campos) {
            entrada[campo] = document.getElementById(`${perfilAtual}-${campo}`).value;
        }
        entrada.plano = parametros.get('plano') || 'inicial';
        try {
            window.DadosBarberDeck.cadastrarConta(perfilAtual, entrada);
            location.href = perfilAtual === 'cliente' ? 'agenda.html' : 'dashboard.html';
        } catch (erro) {
            const mensagem = document.getElementById('mensagem-cadastro');
            window.InterfaceBarberDeck.exibirMensagem(mensagem, erro.message);
            mensagem.focus();
        }
    }

    // Liga os botões de perfil, voltar e avançar aos mesmos formulários.
    for (const [tipo, perfil] of Object.entries(perfis)) {
        perfil.botao.addEventListener('click', () => {
            perfilAtual = tipo;
            atualizarInterface();
        });
        perfil.voltar.addEventListener('click', () => {
            perfil.passo = Math.max(0, perfil.passo - 1);
            atualizarInterface();
        });
        perfil.formulario.addEventListener('submit', (evento) => {
            evento.preventDefault();
            if (!validarEtapa(perfil)) return;
            if (perfil.passo === perfil.etapas.length - 1) criarConta();
            else {
                perfil.passo += 1;
                atualizarInterface();
                perfil.etapas[perfil.passo].querySelector('input').focus();
            }
        });
    }
    atualizarInterface();
});
