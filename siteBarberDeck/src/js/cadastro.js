// Cadastro de cliente e barbearia em passos, usando as mesmas regras de dados.
/* Recebe: evento de DOMContentLoaded, sem usar seu parâmetro.
 * Faz: Prepara os perfis e as etapas do cadastro.
 * Retorna: Promise sem valor. */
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
    /* Recebe: nenhum argumento.
     * Faz: Mostra o perfil e a etapa atuais e atualiza os indicadores do cadastro.
     * Retorna: nenhum valor; altera a interface. */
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
            perfil.etapas.forEach(/* Recebe: elemento da etapa do formulário; posição do item na lista.
             * Faz: Mostra ou esconde o elemento conforme o estado da tela.
             * Retorna: booleano; forEach ignora esse retorno. */ (etapa, indice) => etapa.hidden = indice !== perfil.passo);
            perfil.voltar.hidden = perfil.passo === 0;
            perfil.avancar.textContent = perfil.passo === perfil.etapas.length - 1 ? 'Criar conta' : 'Próximo Passo';
        }
        indicadores.forEach(/* Recebe: elemento que indica a etapa; posição do item na lista.
         * Faz: Atualiza classes e atributos visuais do item conforme a seleção.
         * Retorna: nenhum valor. */ (indicador, indice) => {
            indicador.hidden = indice >= atual.etapas.length;
            indicador.querySelector('span').textContent = atual.rotulos[indice] || '';
            indicador.classList.toggle('ativo', indice === atual.passo);
            indicador.classList.toggle('concluido', indice < atual.passo);
            if (indice === atual.passo) indicador.setAttribute('aria-current', 'step');
            else indicador.removeAttribute('aria-current');
        });
    }

    // Lê os campos do perfil escolhido e pede à camada de dados para salvar.
    /* Recebe: nenhum argumento.
     * Faz: Lê os campos visíveis, pede o cadastro e abre a página do perfil criado.
     * Retorna: nenhum valor; muda a página ou mostra a mensagem de erro. */
    function criarConta() {
        const campos = perfilAtual === 'cliente'
            ? ['nome', 'whatsapp', 'cidade', 'email', 'senha']
            : ['nome', 'cnpj', 'whatsapp', 'cep', 'cidade', 'bairro', 'logradouro', 'email', 'senha'];
        // Monta um objeto com o nome e o valor de cada campo deste perfil.
        const entrada = {};
        for (const campo of campos) {
            entrada[campo] = document.getElementById(`${perfilAtual}-${campo}`).value;
        }
        entrada.confirmarSenha = document.getElementById(`${perfilAtual}-confirmar-senha`).value;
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
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Troca o perfil escolhido e atualiza a interface do cadastro.
         * Retorna: nenhum valor. */
        perfil.botao.addEventListener('click', () => {
            perfilAtual = tipo;
            atualizarInterface();
        });
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Volta uma etapa do cadastro e atualiza os controles.
         * Retorna: nenhum valor. */
        perfil.voltar.addEventListener('click', () => {
            perfil.passo = Math.max(0, perfil.passo - 1);
            atualizarInterface();
        });
        /* Recebe: evento de submit.
         * Faz: Avança o cadastro ou cria a conta quando chega à última etapa.
         * Retorna: nenhum valor. */
        perfil.formulario.addEventListener('submit', (evento) => {
            evento.preventDefault();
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
