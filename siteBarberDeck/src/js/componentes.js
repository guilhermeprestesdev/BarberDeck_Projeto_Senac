// Cabeçalho, rodapé, login e comportamentos usados em várias páginas.
// A fonte externa é complementar e não bloqueia a abertura da página.
const fonteInter = document.querySelector('[data-fonte-inter]');
if (fonteInter) {
    fonteInter.addEventListener('load', () => fonteInter.media = 'all');
    if (fonteInter.sheet) fonteInter.media = 'all';
}

window.InterfaceBarberDeck = {
    // Protege caracteres especiais quando um texto precisa entrar em um trecho de HTML.
    escaparHTML(valor) {
        const caracteres = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
        return String(valor ?? '').replace(/[&<>"']/g, caractere => caracteres[caractere]);
    },
    // Mostra um retorno de erro ou sucesso no espaço reservado da tela.
    exibirMensagem(elemento, mensagem, tipo = 'erro') {
        elemento.textContent = mensagem;
        elemento.hidden = false;
        elemento.classList.toggle('erro', tipo === 'erro');
        elemento.classList.toggle('sucesso', tipo === 'sucesso');
    },
    // Direciona o visitante para o login e confere o perfil desta página.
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
        window.addEventListener('barberdeck:estado-atualizado', () => {
            if (JSON.stringify(window.DadosBarberDeck.obterSessao()) !== identidade) location.replace('index.html');
        });
        return true;
    },
    // Lê uma foto de até 2 MB e entrega a imagem ao formulário que pediu o upload.
    selecionarImagem(campo, aoSalvar, mensagem) {
        campo.addEventListener('change', async () => {
            try {
                const arquivo = campo.files[0];
                if (!arquivo) return;
                if (!arquivo.type.startsWith('image/') || arquivo.size > 2 * 1024 * 1024) throw new Error('Escolha uma imagem de até 2 MB.');
                const imagem = await new Promise((resolver, rejeitar) => {
                    const leitor = new FileReader();
                    leitor.onload = () => resolver(leitor.result);
                    leitor.onerror = () => rejeitar(new Error('Não foi possível ler a imagem.'));
                    leitor.readAsDataURL(arquivo);
                });
                aoSalvar(imagem);
            } catch (erro) { this.exibirMensagem(mensagem, erro.message); }
            campo.value = '';
        });
    },
    // Escolhe uma descrição útil para a imagem apresentada.
    descreverImagem(origem, nome = '') {
        if (origem.includes('imagem-topo-client.jpg')) {
            return 'Interior de barbearia com cadeiras de couro, espelhos e paredes de tijolos.';
        }
        if (origem.includes('imagem-topo-barber.jpg')) {
            return 'Computadores e celular exibindo um painel de agendamentos em uma barbearia.';
        }
        return nome ? `Imagem do perfil de ${nome}` : 'Imagem da barbearia';
    },

    // Mostra o problema perto do campo, sem interromper a digitação com um popup.
    validarCampo(campo) {
        if (!campo.id || !campo.willValidate) return true;
        campo.setCustomValidity('');
        const outraSenha = document.getElementById(campo.dataset.confirmarCom);
        if (outraSenha && campo.value && campo.value !== outraSenha.value) {
            campo.setCustomValidity('As senhas digitadas não conferem.');
        }
        const valido = campo.checkValidity();
        campo.setAttribute('aria-invalid', String(!valido));
        let aviso = document.getElementById(`aviso-${campo.id}`);
        if (!aviso) {
            aviso = document.createElement('small');
            aviso.id = `aviso-${campo.id}`;
            aviso.className = 'aviso-campo';
            aviso.setAttribute('aria-live', 'polite');
            campo.insertAdjacentElement('afterend', aviso);
            const descricoes = (campo.getAttribute('aria-describedby') || '').split(' ').filter(Boolean);
            descricoes.push(aviso.id);
            campo.setAttribute('aria-describedby', descricoes.join(' '));
        }
        aviso.textContent = valido ? '' : campo.validationMessage;
        aviso.hidden = valido;
        return valido;
    },

    // A lista sugere cidades já cadastradas, mas não limita o que pode ser digitado.
    preencherCidades() {
        const lista = document.getElementById('sugestoes-cidades');
        if (!lista) return;
        const estado = window.DadosBarberDeck.obterEstado();
        const cidades = [...estado.barbearias, ...estado.clientes].map(conta => conta.cidade).filter(Boolean);
        const unicas = [...new Set(cidades)].sort((a, b) => a.localeCompare(b, 'pt-BR'));
        lista.replaceChildren(...unicas.map(cidade => new Option(cidade)));
    }
};

// O jQuery acompanha a saída do campo. A validação continua sendo a do navegador.
document.addEventListener('DOMContentLoaded', () => {
    const campos = 'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]), textarea, select';
    const aoSair = campo => {
        campo.dataset.validado = 'true';
        window.InterfaceBarberDeck.validarCampo(campo);
    };
    let usaJQuery = false;
    // Até a biblioteca chegar, o navegador já consegue cuidar do mesmo evento.
    document.addEventListener('blur', evento => {
        if (!usaJQuery && evento.target.matches(campos)) aoSair(evento.target);
    }, true);
    function ligarJQuery() {
        if (!window.jQuery || usaJQuery) return;
        window.jQuery(document).on('blur', campos, function () { aoSair(this); });
        usaJQuery = true;
    }
    document.querySelector('[data-biblioteca="jquery"]').addEventListener('load', ligarJQuery);
    ligarJQuery();
    window.DadosBarberDeck.pronto.then(pronto => {
        if (pronto) window.InterfaceBarberDeck.preencherCidades();
    });
});

document.addEventListener('input', (evento) => {
    const campo = evento.target;
    if ('setCustomValidity' in campo) campo.setCustomValidity('');
    const mascaras = {
        telefone: 'aplicarMascaraTelefone',
        cnpj: 'aplicarMascaraCNPJ',
        cep: 'aplicarMascaraCEP'
    };
    const metodo = mascaras[campo.dataset.mascara];
    if (metodo) campo.value = window.DadosBarberDeck[metodo](campo.value);
    if (campo.dataset.validado) window.InterfaceBarberDeck.validarCampo(campo);
    // Se a senha mudou, a confirmação já preenchida precisa ser conferida de novo.
    document.querySelectorAll('[data-confirmar-com]').forEach(confirmar => {
        if (confirmar.dataset.confirmarCom === campo.id && confirmar.dataset.validado) {
            window.InterfaceBarberDeck.validarCampo(confirmar);
        }
    });
});

// Ao limpar ou reabrir um formulário, também limpa as mensagens da tentativa anterior.
document.addEventListener('reset', evento => {
    evento.target.querySelectorAll('[data-validado]').forEach(campo => {
        delete campo.dataset.validado;
        campo.removeAttribute('aria-invalid');
        campo.setCustomValidity('');
    });
    evento.target.querySelectorAll('.aviso-campo').forEach(aviso => aviso.hidden = true);
});

document.addEventListener('click', (evento) => {
    const botao = evento.target.closest('.botao-fechar, .botao-cancelar-modal');
    if (botao) botao.closest('dialog')?.close();
    if (evento.target.matches('dialog')) evento.target.close();
});

// As setas, Home e End complementam Tab e Enter na navegação das abas.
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
    aoCarregar() {}
}

class CabecalhoBarberDeck extends ComponenteBarberDeck {
    static arquivo = 'header';

    // Prepara as ações depois que o HTML do cabeçalho foi recebido.
    aoCarregar() {
        this.renderizarSessao();
        this.inicializarLogin();
        this.atualizarSessao = () => this.renderizarSessao();
        window.addEventListener('barberdeck:estado-atualizado', this.atualizarSessao);
        this.querySelector('#botao-sair-cabecalho').addEventListener('click', () => {
            window.DadosBarberDeck.sair();
            location.href = 'index.html';
        });

        const menu = this.querySelector('#alternar-menu');
        menu.addEventListener('click', () => {
            menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
        });
        this.querySelector('.lista-navegacao').addEventListener('click', (evento) => {
            if (evento.target.closest('a')) menu.setAttribute('aria-expanded', 'false');
        });
        this.addEventListener('keydown', (evento) => {
            if (evento.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
                menu.setAttribute('aria-expanded', 'false');
                menu.focus();
            }
        });
    }

    // Retira o listener quando o cabeçalho sai da página.
    disconnectedCallback() {
        window.removeEventListener('barberdeck:estado-atualizado', this.atualizarSessao);
    }

    // Mostra os links, a foto e as ações adequadas à conta conectada.
    renderizarSessao() {
        const estado = window.DadosBarberDeck.obterEstado();
        const tipo = estado.sessao.tipo;
        this.querySelectorAll('[data-visivel-para]').forEach((item) => {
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
        this.querySelectorAll('.lista-navegacao a, #link-perfil-cabecalho').forEach((link) => {
            const destino = new URL(link.href);
            const ativo = destino.pathname.endsWith('/' + pagina) && !destino.hash && !link.hidden && !link.closest('li')?.hidden;
            link.classList.toggle('ativo', ativo);
            if (ativo) link.setAttribute('aria-current', 'page');
            else link.removeAttribute('aria-current');
        });
    }

    // Liga os botões e os formulários de entrada e recuperação de senha.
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
        const abrir = () => { alternarFormulario(); if (!modal.open) modal.showModal(); };
        this.querySelector('#botao-abrir-modal').addEventListener('click', abrir);
        document.querySelectorAll('[data-abrir-login]').forEach(botao => botao.addEventListener('click', abrir));
        this.querySelector('#botao-esqueci-senha').addEventListener('click', () => { alternarFormulario(true); emailRecuperacao.focus(); });
        this.querySelector('#botao-voltar-login').addEventListener('click', () => alternarFormulario());

        formularioRecuperar.addEventListener('submit', evento => {
            evento.preventDefault();
            if (!formularioRecuperar.reportValidity()) return;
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

        formularioEntrar.addEventListener('submit', evento => {
            evento.preventDefault();
            if (!formularioEntrar.reportValidity()) return;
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
        this.querySelectorAll('[data-login-rapido]').forEach(botao => {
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
