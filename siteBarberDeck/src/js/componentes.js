// Cabeçalho, rodapé, login e comportamentos usados em várias páginas.
// A fonte externa é complementar e não bloqueia a abertura da página.
const fonteInter = document.querySelector('[data-fonte-inter]');
if (fonteInter) {
    /* Recebe: evento de load, sem usar seu parâmetro.
     * Faz: Ativa os estilos da fonte depois que o arquivo termina de carregar.
     * Retorna: string. */
    fonteInter.addEventListener('load', () => fonteInter.media = 'all');
    if (fonteInter.sheet) fonteInter.media = 'all';
}

window.InterfaceBarberDeck = {
    // Protege caracteres especiais quando um texto precisa entrar em um trecho de HTML.
    /* Recebe: valor que será inserido em um trecho de HTML.
     * Faz: Troca caracteres especiais por formas que não sejam interpretadas como tags.
     * Retorna: string com os caracteres protegidos. */
    escaparHTML(valor) {
        const caracteres = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(valor ?? '').replace(/[&<>"']/g, /* Recebe: caractere especial encontrado no texto.
         * Faz: Troca o caractere pela forma segura equivalente em HTML.
         * Retorna: string com a entidade HTML correspondente. */ caractere => caracteres[caractere]);
    },
    // Mostra um retorno de erro ou sucesso no espaço reservado da tela.
    /* Recebe: elemento, texto e tipo opcional de mensagem.
     * Faz: Exibe o texto e aplica o estilo de sucesso ou erro.
     * Retorna: nenhum valor; atualiza o elemento. */
    exibirMensagem(elemento, mensagem, tipo = 'erro') {
        elemento.textContent = mensagem;
        elemento.hidden = false;
        elemento.classList.toggle('erro', tipo === 'erro');
        elemento.classList.toggle('sucesso', tipo === 'sucesso');
    },
    // Direciona o visitante para o login e confere o perfil desta página.
    /* Recebe: tipo de perfil exigido, opcional.
     * Faz: Confere a sessão e direciona visitantes ou perfis não permitidos.
     * Retorna: true quando a página pode abrir; false quando redireciona. */
    exigirSessao(tipo) {
        const sessao = window.DadosBarberDeck.obterSessao();
        if (sessao.tipo === 'visitante') {
            const retorno = location.pathname.split('/').pop() + location.search;
            location.replace(`index.html?entrar=1&retorno=${encodeURIComponent(retorno)}`);
            return false;
        }
        if (tipo && sessao.tipo !== tipo) {
            location.replace(sessao.tipo === 'barbearia' ? 'dashboard.html' : 'agenda.html');
            return false;
        }
        document.querySelector('main').hidden = false;
        const identidade = JSON.stringify(sessao);
        /* Recebe: evento de barberdeck:estado-atualizado, sem usar seu parâmetro.
         * Faz: Volta à página inicial quando a identidade da sessão muda.
         * Retorna: nenhum valor. */
        window.addEventListener('barberdeck:estado-atualizado', () => {
            if (JSON.stringify(window.DadosBarberDeck.obterSessao()) !== identidade) location.replace('index.html');
        });
        return true;
    },
    // Lê uma foto de até 2 MB e entrega a imagem ao formulário que pediu o upload.
    /* Recebe: input de arquivo, função de salvar e elemento de mensagem.
     * Faz: Liga a leitura de uma imagem de até 2 MB e trata falhas.
     * Retorna: nenhum valor; prepara o evento de escolha da imagem. */
    selecionarImagem(campo, aoSalvar, mensagem) {
        /* Recebe: evento de change, sem usar seu parâmetro.
         * Faz: Confere o arquivo, lê a imagem e chama a função de salvar; mostra o erro se falhar.
         * Retorna: Promise sem valor. */
        campo.addEventListener('change', async () => {
            try {
                const arquivo = campo.files[0];
                if (!arquivo) return;
                if (!arquivo.type.startsWith('image/') || arquivo.size > 2 * 1024 * 1024) throw new Error('Escolha uma imagem de até 2 MB.');
                const imagem = await new Promise(/* Recebe: funções para concluir ou rejeitar a Promise.
                 * Faz: Prepara a leitura da imagem e liga os eventos de sucesso ou falha.
                 * Retorna: nenhum valor. */ (resolver, rejeitar) => {
                    const leitor = new FileReader();
                    /* Recebe: evento de leitura, sem usar seu parâmetro.
                     * Faz: Entrega o conteúdo da imagem para a Promise.
                     * Retorna: nenhum valor; resolve a leitura pendente. */
                    leitor.onload = () => resolver(leitor.result);
                    /* Recebe: evento de erro, sem usar seu parâmetro.
                     * Faz: Informa que a imagem não pôde ser lida.
                     * Retorna: nenhum valor; rejeita a Promise. */
                    leitor.onerror = () => rejeitar(new Error('Não foi possível ler a imagem.'));
                    leitor.readAsDataURL(arquivo);
                });
                aoSalvar(imagem);
            } catch (erro) { this.exibirMensagem(mensagem, erro.message); }
            campo.value = '';
        });
    },
    // Escolhe uma descrição útil para a imagem apresentada.
    /* Recebe: origem da imagem e nome opcional.
     * Faz: Escolhe uma descrição de imagem útil para o atributo alt.
     * Retorna: string com a descrição da imagem. */
    descreverImagem(origem, nome = '') {
        if (origem.includes('imagem-topo-client.jpg')) {
            return 'Interior de barbearia com cadeiras de couro, espelhos e paredes de tijolos.';
        }
        if (origem.includes('imagem-topo-barber.jpg')) {
            return 'Computadores e celular exibindo um painel de agendamentos em uma barbearia.';
        }
        return nome ? `Imagem do perfil de ${nome}` : 'Imagem da barbearia';
    },

    // A lista sugere cidades já cadastradas, mas não limita o que pode ser digitado.
    /* Recebe: nenhum argumento.
     * Faz: Reúne as cidades cadastradas, remove repetições e preenche o datalist.
     * Retorna: nenhum valor; atualiza as sugestões de cidades. */
    preencherCidades() {
        const lista = document.getElementById('sugestoes-cidades');
        if (!lista) return;
        const estado = window.DadosBarberDeck.obterEstado();
        const cidades = [...estado.barbearias, ...estado.clientes].map(/* Recebe: objeto de um cliente ou barbearia.
         * Faz: Extrai a cidade de cada conta para montar as sugestões.
         * Retorna: nome da cidade em texto. */ conta => conta.cidade).filter(Boolean);
        const unicas = [...new Set(cidades)].sort(/* Recebe: dois nomes de cidades em texto.
         * Faz: Compara os nomes das cidades usando a ordem do português.
         * Retorna: número negativo, zero ou positivo indicando a ordem. */ (a, b) => a.localeCompare(b, 'pt-BR'));
        lista.replaceChildren(...unicas.map(/* Recebe: nome da cidade em texto.
         * Faz: Transforma o dado em uma opção do campo select ou datalist.
         * Retorna: elemento option. */ cidade => new Option(cidade)));
    }
};

// As sugestões ficam prontas assim que o banco é carregado.
/* Recebe: evento de DOMContentLoaded, sem usar seu parâmetro.
 * Faz: Espera o banco carregar e preenche as sugestões de cidades.
 * Retorna: nenhum valor. */
document.addEventListener('DOMContentLoaded', () => {
    window.DadosBarberDeck.pronto.then(/* Recebe: resultado do carregamento dos dados.
     * Faz: Reúne as cidades cadastradas, remove repetições e preenche o datalist.
     * Retorna: nenhum valor. */ pronto => {
        if (pronto) window.InterfaceBarberDeck.preencherCidades();
    });
});

/* Recebe: evento de input.
 * Faz: Aplica a máscara de telefone, CNPJ ou CEP ao campo alterado.
 * Retorna: nenhum valor. */
document.addEventListener('input', (evento) => {
    const campo = evento.target;
    const mascaras = {
        telefone: 'aplicarMascaraTelefone',
        cnpj: 'aplicarMascaraCNPJ',
        cep: 'aplicarMascaraCEP'
    };
    const metodo = mascaras[campo.dataset.mascara];
    if (metodo) campo.value = window.DadosBarberDeck[metodo](campo.value);
});

// Todos os formulários usam a mesma validação nativa.
window.ValidacaoBarberDeck.iniciar();

/* Recebe: evento de click.
 * Faz: Fecha o diálogo pelo botão ou pelo clique fora do conteúdo.
 * Retorna: nenhum valor. */
document.addEventListener('click', (evento) => {
    const botao = evento.target.closest('.botao-fechar, .botao-cancelar-modal');
    if (botao) botao.closest('dialog')?.close();
    if (evento.target.matches('dialog')) evento.target.close();
});

// As setas, Home e End complementam Tab e Enter na navegação das abas.
/* Recebe: evento de keydown.
 * Faz: Muda a aba pelas setas, Home ou End e leva o foco à opção escolhida.
 * Retorna: nenhum valor. */
document.addEventListener('keydown', (evento) => {
    if (!evento.target.matches('[role="tab"]')) return;
    const lista = evento.target.closest('[role="tablist"]');
    if (!lista) return;
    const abas = [...lista.querySelectorAll('[role="tab"]')];
    const atual = abas.indexOf(evento.target);
    const posicoes = { ArrowRight: (atual + 1) % abas.length, ArrowLeft: (atual + abas.length - 1) % abas.length, Home: 0, End: abas.length - 1 };
    if (!(evento.key in posicoes)) return;
    evento.preventDefault();
    const aba = abas[posicoes[evento.key]];
    aba.click();
    aba.focus();
});

// Estes são componentes nativos do navegador. Cada um busca um fragmento HTML.
class ComponenteBarberDeck extends HTMLElement {
    /* Recebe: nenhum argumento.
     * Faz: Carrega o fragmento HTML e prepara o componente quando ele entra na página.
     * Retorna: Promise sem valor; mostra um aviso se o carregamento falhar. */
    async connectedCallback() {
        if (this.carregado) return;
        this.carregado = true;
        try {
            if (!await window.DadosBarberDeck.pronto) return;
            const resposta = await fetch(`../html/${this.constructor.arquivo}.html`);
            if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
            this.innerHTML = await resposta.text();
            this.aoCarregar();
        } catch (erro) {
            this.carregado = false;
            this.innerHTML = '<p role="alert">Não foi possível carregar a navegação. <a href="index.html">Voltar ao início</a></p>';
            console.error('Erro ao carregar componente:', erro);
        }
    }

    // O rodapé só precisa do HTML. O cabeçalho acrescenta suas ações neste método.
    /* Recebe: nenhum argumento.
     * Faz: Mantém o ponto de preparação para componentes que não precisam de ações extras.
     * Retorna: nenhum valor. */
    aoCarregar() {}
}

class CabecalhoBarberDeck extends ComponenteBarberDeck {
    static arquivo = 'header';

    // Prepara as ações depois que o HTML do cabeçalho foi recebido.
    /* Recebe: nenhum argumento.
     * Faz: Prepara as ações do componente depois do carregamento.
     * Retorna: nenhum valor; altera os controles e liga os eventos. */
    aoCarregar() {
        this.renderizarSessao();
        this.inicializarLogin();
        /* Recebe: nenhum argumento.
         * Faz: Atualiza os controles do cabeçalho quando a sessão muda.
         * Retorna: nenhum valor; refaz a identificação da conta. */
        this.atualizarSessao = () => this.renderizarSessao();
        window.addEventListener('barberdeck:estado-atualizado', this.atualizarSessao);
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Encerra a sessão e volta à página inicial.
         * Retorna: nenhum valor. */
        this.querySelector('#botao-sair-cabecalho').addEventListener('click', () => {
            window.DadosBarberDeck.sair();
            location.href = 'index.html';
        });

        const menu = this.querySelector('#alternar-menu');
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Abre ou fecha o menu e informa o estado em aria-expanded.
         * Retorna: nenhum valor. */
        menu.addEventListener('click', () => {
            menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
        });
        /* Recebe: evento de click.
         * Faz: Fecha o menu depois de clicar em um link da navegação.
         * Retorna: nenhum valor. */
        this.querySelector('.lista-navegacao').addEventListener('click', (evento) => {
            if (evento.target.closest('a')) menu.setAttribute('aria-expanded', 'false');
        });
        /* Recebe: evento de keydown.
         * Faz: Fecha o menu com Escape e devolve o foco ao botão do menu.
         * Retorna: nenhum valor. */
        this.addEventListener('keydown', (evento) => {
            if (evento.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
                menu.setAttribute('aria-expanded', 'false');
                menu.focus();
            }
        });
    }

    // Retira o listener quando o cabeçalho sai da página.
    /* Recebe: nenhum argumento.
     * Faz: Remove o listener do cabeçalho quando o componente sai da página.
     * Retorna: nenhum valor; evita manter um evento desnecessário. */
    disconnectedCallback() {
        window.removeEventListener('barberdeck:estado-atualizado', this.atualizarSessao);
    }

    // Mostra os links, a foto e as ações adequadas à conta conectada.
    /* Recebe: nenhum argumento.
     * Faz: Mostra nome, foto e navegação adequados à conta conectada.
     * Retorna: nenhum valor; atualiza o cabeçalho. */
    renderizarSessao() {
        const estado = window.DadosBarberDeck.obterEstado();
        const tipo = estado.sessao.tipo;
        this.querySelectorAll('[data-visivel-para]').forEach(/* Recebe: elemento com a indicação de perfis permitidos.
         * Faz: Mostra o item apenas para os perfis indicados no HTML.
         * Retorna: nenhum valor. */ (item) => {
            item.hidden = !item.dataset.visivelPara.split(' ').includes(tipo);
        });
        this.querySelector('#botao-abrir-modal').hidden = tipo !== 'visitante';
        const perfil = this.querySelector('#link-perfil-cabecalho');
        perfil.hidden = tipo === 'visitante';
        if (tipo !== 'visitante') {
            const pessoa = tipo === 'barbearia' ? window.DadosBarberDeck.obterBarbeariaPrincipal(estado) : window.DadosBarberDeck.obterClienteAtual(estado);
            perfil.href = `perfil.html?modo=${tipo}`;
            perfil.setAttribute('aria-label', `Abrir perfil de ${pessoa.nome}`);
            this.querySelector('#nome-usuario-cabecalho').textContent = pessoa.nome;
            const imagem = this.querySelector('#img-usuario-cabecalho');
            imagem.src = pessoa.foto || pessoa.fotoPerfil || pessoa.fotoCapa || '../images/imagem-topo-client.jpg';
            imagem.alt = window.InterfaceBarberDeck.descreverImagem(imagem.src, pessoa.nome);
        }
        const pagina = location.pathname.split('/').pop() || 'index.html';
        this.querySelectorAll('.lista-navegacao a, #link-perfil-cabecalho').forEach(/* Recebe: elemento de um link da navegação.
         * Faz: Marca o link da página atual e ajusta aria-current.
         * Retorna: nenhum valor. */ (link) => {
            const destino = new URL(link.href);
            const ativo = destino.pathname.endsWith('/' + pagina) && !destino.hash && !link.hidden && !link.closest('li')?.hidden;
            link.classList.toggle('ativo', ativo);
            if (ativo) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
    }

    // Liga os botões e os formulários de entrada e recuperação de senha.
    /* Recebe: nenhum argumento.
     * Faz: Prepara login, recuperação, preenchimento de teste e navegação após entrar.
     * Retorna: nenhum valor; liga os eventos dos formulários. */
    inicializarLogin() {
        const dados = window.DadosBarberDeck;
        const ui = window.InterfaceBarberDeck;
        const modal = this.querySelector('#modal-autenticacao');
        const formularioEntrar = this.querySelector('#formulario-entrar');
        const formularioRecuperar = this.querySelector('#formulario-recuperar-senha');
        const mensagemLogin = this.querySelector('#mensagem-login');
        const mensagemRecuperacao = this.querySelector('#mensagem-recuperacao');
        const camposRecuperacao = this.querySelector('#campos-redefinicao');
        const emailRecuperacao = this.querySelector('#recuperar-email');
        const enviarRecuperacao = formularioRecuperar.querySelector('[type="submit"]');

        /* Recebe: indicação opcional para mostrar a recuperação de senha.
         * Faz: Alterna login e recuperação e limpa os avisos da tentativa anterior.
         * Retorna: nenhum valor; ajusta os formulários do diálogo. */
        const alternarFormulario = (recuperar = false) => {
            formularioEntrar.hidden = recuperar;
            formularioRecuperar.hidden = !recuperar;
            mensagemLogin.hidden = true;
            mensagemRecuperacao.hidden = true;
            formularioRecuperar.reset();
            camposRecuperacao.hidden = true;
            camposRecuperacao.disabled = true;
            emailRecuperacao.readOnly = false;
            enviarRecuperacao.textContent = 'Gerar código de teste';
        };
        /* Recebe: nenhum argumento.
         * Faz: Prepara o formulário de login e abre o diálogo quando necessário.
         * Retorna: nenhum valor; abre a janela de entrada. */
        const abrir = () => { alternarFormulario(); if (!modal.open) modal.showModal(); };
        this.querySelector('#botao-abrir-modal').addEventListener('click', abrir);
        document.querySelectorAll('[data-abrir-login]').forEach(/* Recebe: elemento do botão.
         * Faz: Liga o evento e a ação do controle atual.
         * Retorna: nenhum valor. */ botao => botao.addEventListener('click', abrir));
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Mostra a recuperação de senha e leva o foco ao e-mail.
         * Retorna: nenhum valor. */
        this.querySelector('#botao-esqueci-senha').addEventListener('click', () => { alternarFormulario(true); emailRecuperacao.focus(); });
        /* Recebe: evento de click, sem usar seu parâmetro.
         * Faz: Volta ao formulário de login e limpa os avisos antigos.
         * Retorna: nenhum valor; ajusta os formulários do diálogo. */
        this.querySelector('#botao-voltar-login').addEventListener('click', () => alternarFormulario());

        /* Recebe: evento de submit.
         * Faz: Solicita o código de recuperação ou troca a senha usando o código informado.
         * Retorna: nenhum valor. */
        formularioRecuperar.addEventListener('submit', evento => {
            evento.preventDefault();
            try {
                if (camposRecuperacao.disabled) {
                    const codigo = dados.solicitarRecuperacao(emailRecuperacao.value);
                    camposRecuperacao.hidden = false;
                    camposRecuperacao.disabled = false;
                    emailRecuperacao.readOnly = true;
                    enviarRecuperacao.textContent = 'Redefinir senha';
                    ui.exibirMensagem(mensagemRecuperacao, `Código de teste: ${codigo}. Válido por 15 minutos.`, 'sucesso');
                    this.querySelector('#recuperar-codigo').focus();
                } else {
                    dados.redefinirSenha(emailRecuperacao.value, this.querySelector('#recuperar-codigo').value, this.querySelector('#recuperar-nova-senha').value, this.querySelector('#recuperar-confirmar-senha').value);
                    alternarFormulario();
                    ui.exibirMensagem(mensagemLogin, 'Senha redefinida. Entre com a nova senha.', 'sucesso');
                }
            } catch (erro) { ui.exibirMensagem(mensagemRecuperacao, erro.message); }
        });

        /* Recebe: evento de submit.
         * Faz: Confere o login, fecha o diálogo e abre uma página permitida ao perfil.
         * Retorna: nenhum valor. */
        formularioEntrar.addEventListener('submit', evento => {
            evento.preventDefault();
            try {
                const sessao = dados.entrar(this.querySelector('#entrar-email').value, this.querySelector('#entrar-senha').value);
                modal.close();
                const parametros = new URLSearchParams(location.search);
                const retorno = new URL(parametros.get('retorno') || (sessao.tipo === 'barbearia' ? 'dashboard.html' : 'agenda.html'), location.href);
                const pagina = retorno.pathname.split('/').pop();
                const permitido = sessao.tipo === 'barbearia' ? ['agenda.html','perfil.html','dashboard.html'] : ['agenda.html','perfil.html','agendamento.html'];
                location.href = retorno.origin === location.origin && permitido.includes(pagina) ? retorno.href : sessao.tipo === 'barbearia' ? 'dashboard.html' : 'agenda.html';
            } catch (erro) { ui.exibirMensagem(mensagemLogin, erro.message); }
        });
        this.querySelectorAll('[data-login-rapido]').forEach(/* Recebe: elemento do botão.
         * Faz: Liga o evento e a ação do controle atual.
         * Retorna: nenhum valor. */ botao => {
            /* Recebe: evento de click, sem usar seu parâmetro.
             * Faz: Preenche e-mail e senha com a conta de teste escolhida.
             * Retorna: nenhum valor. */
            botao.addEventListener('click', () => {
                this.querySelector('#entrar-email').value = botao.dataset.loginRapido === 'cliente' ? 'joao.silva@email.com' : 'contato@navalhadeouro.com.br';
                this.querySelector('#entrar-senha').value = '12345678';
                mensagemLogin.hidden = true;
            });
        });
        if (new URLSearchParams(location.search).get('entrar') === '1' && dados.obterSessao().tipo === 'visitante') abrir();
    }
}

class RodapeBarberDeck extends ComponenteBarberDeck {
    static arquivo = 'footer';
}

// Registra as duas tags usadas nas páginas HTML.
customElements.define('cabecalho-barberdeck', CabecalhoBarberDeck);
customElements.define('rodape-barberdeck', RodapeBarberDeck);
