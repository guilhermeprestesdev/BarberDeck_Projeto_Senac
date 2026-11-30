// Busca de barbearias e preenchimento dos cartões da página inicial.
document.addEventListener('DOMContentLoaded', async () => {
    if (!await window.DadosBarberDeck.pronto) return;
    const formulario = document.getElementById('form-busca-barbearias');
    const campoNome = document.getElementById('nome-barbearia');
    const campoCidade = document.getElementById('cidade-barbearia');
    const aviso = document.getElementById('aviso-filtro-busca');
    const resultado = document.getElementById('texto-resultado-busca');
    const destaque = document.getElementById('grade-barbearias-destaque');
    const novas = document.getElementById('grade-barbearias-novas');
    const modelo = document.getElementById('modelo-cartao-barbearia');

    // A busca ignora espaços extras, maiúsculas e acentos.
    const normalizar = (texto = '') => texto.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    // Clona o modelo HTML e preenche uma barbearia por vez.
    function criarCartao(barbearia) {
        const cartao = modelo.content.firstElementChild.cloneNode(true);
        cartao.dataset.barbeariaId = barbearia.id;
        const status = cartao.querySelector('.selo-status');
        status.classList.add(barbearia.aberta ? 'aberto' : 'fechado');
        status.textContent = barbearia.aberta ? 'aberto' : 'fechado';
        const imagem = cartao.querySelector('img');
        imagem.src = barbearia.fotoCapa || '../images/imagem-topo-client.jpg';
        imagem.alt = window.InterfaceBarberDeck.descreverImagem(imagem.src, barbearia.nome);
        cartao.querySelector('h3').textContent = barbearia.nome;
        cartao.querySelector('.localizacao').textContent = `${barbearia.bairro}, ${barbearia.cidade}`;
        cartao.querySelector('.nota-cartao').textContent = `★ ${Number(barbearia.nota ?? 5).toFixed(1)}`;
        cartao.querySelector('.qtd-avaliacoes-cartao').textContent = `(${barbearia.totalAvaliacoes || 0})`;
        cartao.querySelector('a').href = `agendamento.html?barbearia=${barbearia.id}`;
        return cartao;
    }

    // Filtra as barbearias pelo texto digitado e atualiza os resultados.
    function renderizarVitrine() {
        const todas = window.DadosBarberDeck.obterEstado().barbearias;
        const nome = normalizar(campoNome.value);
        const cidade = normalizar(campoCidade.value);
        const temFiltro = Boolean(nome || cidade);
        aviso.hidden = !temFiltro;
        document.getElementById('barbearias-novas').hidden = temFiltro;
        document.getElementById('divisor-barbearias-novas').hidden = temFiltro;
        const filtradas = temFiltro ? todas.filter((barbearia) =>
            (!nome || normalizar(`${barbearia.nome} ${barbearia.descricao}`).includes(nome)) &&
            (!cidade || normalizar(`${barbearia.cidade} ${barbearia.bairro}`).includes(cidade))
        ) : todas.filter(barbearia => barbearia.destaque || !barbearia.nova).slice(0, 3);
        destaque.replaceChildren(...filtradas.map(criarCartao));
        novas.replaceChildren(...todas.filter(barbearia => barbearia.nova).slice(-3).reverse().map(criarCartao));
        resultado.textContent = `Encontradas ${filtradas.length} barbearia(s) para sua pesquisa.`;
        if (filtradas.length === 0) {
            const vazio = document.createElement('div');
            vazio.className = 'estado-vazio-busca';
            vazio.innerHTML = '<p>Não encontramos barbearias para os termos pesquisados.</p><button type="button" class="botao botao-primario">Ver todas as barbearias</button>';
            vazio.querySelector('button').addEventListener('click', limparBusca);
            destaque.append(vazio);
        }
    }

    // Apaga os filtros e volta a mostrar a vitrine inicial.
    function limparBusca() {
        formulario.reset();
        renderizarVitrine();
    }

    // Buscar e digitar usam o mesmo filtro, sem recarregar a página.
    formulario.addEventListener('submit', (evento) => {
        evento.preventDefault();
        renderizarVitrine();
        document.getElementById('barbearias-destaque').scrollIntoView({ behavior: 'smooth' });
    });
    formulario.addEventListener('input', renderizarVitrine);
    document.getElementById('botao-limpar-busca').addEventListener('click', limparBusca);
    window.addEventListener('barberdeck:estado-atualizado', renderizarVitrine);
    renderizarVitrine();
});
