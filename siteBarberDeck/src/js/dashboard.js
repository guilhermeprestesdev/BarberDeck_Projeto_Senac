document.addEventListener('DOMContentLoaded', async () => {
    const dados = window.DadosBarberDeck;
    const ui = window.InterfaceBarberDeck;
    const escapar = ui.escaparHTML;
    if (!await dados.pronto || !ui.exigirSessao('barbearia')) return;
    const lojaId = dados.obterSessao().barbeariaId;
    const mensagem = document.getElementById('mensagem-painel');
    const formularioServico = document.getElementById('formulario-modal-servico');
    const formularioBarbeiro = document.getElementById('formulario-modal-barbeiro');
    let aba = new URLSearchParams(location.search).get('aba') === 'servicos' ? 'servicos' : 'barbeiros';
    let idEditado = null;
    let foto = '../images/imagem-topo-client.jpg';

    function mensagemFormulario(formulario) {
        let elemento = formulario.querySelector('.mensagem-modal');
        if (!elemento) { elemento = document.createElement('p'); elemento.className = 'mensagem-modal'; elemento.setAttribute('role', 'alert'); formulario.prepend(elemento); elemento.hidden = true; }
        return elemento;
    }

    function alternarAba() {
        for (const nome of ['barbeiros', 'servicos']) {
            const ativo = aba === nome;
            const botao = document.getElementById(`aba-${nome}`);
            botao.classList.toggle('ativo', ativo);
            botao.setAttribute('aria-selected', String(ativo));
            botao.tabIndex = ativo ? 0 : -1;
            document.getElementById(`secao-lista-${nome}`).hidden = !ativo;
        }
        document.getElementById('botao-adicionar-item').textContent = aba === 'barbeiros' ? '+ Adicionar Barbeiro' : '+ Adicionar Serviço';
    }
    for (const nome of ['barbeiros', 'servicos']) document.getElementById(`aba-${nome}`).addEventListener('click', () => { aba = nome; alternarAba(); });

    function controles(item, tipo) {
        return `<div class="controles-item-painel"><label class="chave-seletora" aria-label="Ativar ou desativar ${escapar(item.nome)}"><input type="checkbox" class="seletor-status-item" data-tipo="${tipo}" data-id="${escapar(item.id)}" ${item.ativo ? 'checked' : ''}><span class="trilho-chave"></span></label><div class="acoes-icone-painel">${['editar', 'excluir'].map(acao => `<button type="button" class="botao-icone-painel acao-${acao}" data-acao="${acao}" data-tipo="${tipo}" data-id="${escapar(item.id)}" aria-label="${acao} ${escapar(item.nome)}"><img src="../icons/icon-${acao}.svg" alt="" aria-hidden="true"></button>`).join('')}</div></div>`;
    }

    function renderizar() {
        const estado = dados.obterEstado();
        const loja = dados.obterBarbeariaPrincipal(estado);
        document.getElementById('titulo-nome-barbearia').textContent = loja.nome;
        document.getElementById('endereco-resumo-painel').textContent = `${loja.logradouro} - ${loja.bairro}, ${loja.cidade}`;
        document.getElementById('mes-ano-referencia').textContent = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
        const status = document.getElementById('botao-status-barbearia');
        status.classList.toggle('aberta', loja.aberta);
        status.classList.toggle('fechada', !loja.aberta);
        status.setAttribute('aria-pressed', String(loja.aberta));
        document.getElementById('texto-status-barbearia').textContent = loja.aberta ? 'Barbearia aberta' : 'Barbearia fechada';
        const metricas = dados.obterMetricas(lojaId);
        document.getElementById('metrica-faturamento').textContent = dados.formatarMoeda(metricas.faturamento);
        document.getElementById('metrica-atendimentos').textContent = metricas.atendimentos;
        document.getElementById('metrica-ticket-medio').textContent = dados.formatarMoeda(metricas.ticketMedio);
        const comparativos = document.querySelectorAll('.comparativo-metrica');
        comparativos[0].textContent = metricas.crescimento === null ? 'Sem base de comparação no mês anterior' : `${metricas.crescimento.toFixed(1)}% em relação ao mês anterior`;
        comparativos[1].textContent = `${metricas.diferencaAtendimentos >= 0 ? '+' : ''}${metricas.diferencaAtendimentos} em relação ao mês anterior`;
        comparativos[2].textContent = 'Calculado sobre os atendimentos concluídos do mês';
        const barbeiros = dados.listarBarbeiros(lojaId, false, estado);
        const servicos = dados.listarServicos(lojaId, false, estado);
        document.getElementById('lista-barbeiros-painel').innerHTML = barbeiros.map(item => {
            const atendimentos = estado.agendamentos.filter(ag => ag.barbeiroId === item.id && ag.status === 'concluido').length;
            return `<li class="item-lista-painel item-barbeiro ${item.ativo ? '' : 'item-inativo'}" data-id="${item.id}"><div class="bloco-esquerdo-barbeiro"><figure class="foto-barbeiro-painel"><img src="${escapar(item.foto)}" alt="${escapar(ui.descreverImagem(item.foto, item.nome))}"></figure><div class="dados-item-painel"><h3 class="titulo-item-painel">${escapar(item.nome)}</h3><p class="subtitulo-item-painel">${escapar(item.especialidade)}</p><span class="meta-item-painel">${atendimentos} atendimentos • ${item.servicosIds.filter(id => servicos.some(servico => servico.id === id)).length} serviço(s)</span></div></div>${controles(item, 'barbeiro')}</li>`;
        }).join('') || '<li class="estado-vazio-agenda">Cadastre os serviços e adicione os profissionais da sua equipe.</li>';
        document.getElementById('lista-servicos-painel').innerHTML = servicos.map(item => `<li class="item-lista-painel item-servico ${item.ativo ? '' : 'item-inativo'}" data-id="${item.id}"><div class="dados-item-painel"><div class="linha-titulo-servico"><h3 class="titulo-item-painel">${escapar(item.nome)}</h3><span class="etiqueta-categoria-servico">${escapar(item.categoria)}</span><span class="etiqueta-duracao-servico">${item.duracao} min</span></div><p class="subtitulo-item-painel">${escapar(item.descricao)}</p><strong class="preco-item-servico">${dados.formatarMoeda(item.preco)}</strong></div>${controles(item, 'servico')}</li>`).join('') || '<li class="estado-vazio-agenda">Adicione os serviços oferecidos pela sua barbearia.</li>';
    }

    function preencherHorarios() {
        const horarios = dados.obterHorarios(lojaId);
        document.querySelectorAll('.linha-dia-funcionamento').forEach(linha => {
            const item = horarios[linha.dataset.dia];
            linha.querySelector('[type="checkbox"]').checked = item.ativo;
            linha.querySelector(`[name="inicio_${linha.dataset.dia}"]`).value = item.inicio;
            linha.querySelector(`[name="fim_${linha.dataset.dia}"]`).value = item.fim;
            linha.classList.toggle('dia-fechado', !item.ativo);
            linha.querySelector('.grupo-intervalo-horario').hidden = !item.ativo;
        });
    }
    document.querySelectorAll('.seletor-dia-funcionamento').forEach(campo => campo.addEventListener('change', () => {
        const linha = campo.closest('.linha-dia-funcionamento');
        linha.classList.toggle('dia-fechado', !campo.checked);
        linha.querySelector('.grupo-intervalo-horario').hidden = !campo.checked;
    }));
    document.getElementById('formulario-horarios').addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            const horarios = dados.obterHorarios(lojaId);
            document.querySelectorAll('.linha-dia-funcionamento').forEach(linha => Object.assign(horarios[linha.dataset.dia], { ativo: linha.querySelector('[type="checkbox"]').checked, inicio: linha.querySelector(`[name="inicio_${linha.dataset.dia}"]`).value, fim: linha.querySelector(`[name="fim_${linha.dataset.dia}"]`).value }));
            dados.salvarHorarios(horarios);
            ui.exibirMensagem(mensagem, 'Horários salvos.', 'sucesso');
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });
    document.getElementById('botao-status-barbearia').addEventListener('click', () => { dados.alterarStatus(); renderizar(); });

    function abrirEditor(tipo, item = null) {
        idEditado = item?.id || null;
        const formulario = tipo === 'servico' ? formularioServico : formularioBarbeiro;
        formulario.reset();
        mensagemFormulario(formulario).hidden = true;
        document.getElementById(`titulo-modal-${tipo}`).textContent = `${item ? 'Editar' : 'Adicionar'} ${tipo === 'servico' ? 'Serviço' : 'Barbeiro'}`;
        if (tipo === 'servico') {
            for (const campo of ['nome', 'descricao', 'categoria', 'duracao']) document.getElementById(`campo-${campo}-servico`).value = item?.[campo] ?? (campo === 'duracao' ? 30 : campo === 'categoria' ? 'corte' : '');
            document.getElementById('campo-preco-servico').value = item ? item.preco.toFixed(2).replace('.', ',') : '';
        } else {
            document.getElementById('campo-nome-barbeiro').value = item?.nome || '';
            document.getElementById('campo-especialidade-barbeiro').value = item?.especialidade || '';
            foto = item?.foto || '../images/imagem-topo-client.jpg';
            const previa = document.getElementById('previa-foto-modal-barbeiro');
            previa.src = foto;
            previa.alt = ui.descreverImagem(foto, item?.nome);
            document.getElementById('opcoes-servicos-barbeiro').innerHTML = dados.listarServicos(lojaId, false).map(servico => `<label class="item-chk-servico-barbeiro"><input type="checkbox" value="${servico.id}" ${!item || item.servicosIds.includes(servico.id) ? 'checked' : ''}><span>${escapar(servico.nome)}</span></label>`).join('') || 'Adicione primeiro os serviços no painel.';
        }
        formulario.closest('dialog').showModal();
    }
    document.getElementById('botao-adicionar-item').addEventListener('click', () => abrirEditor(aba === 'servicos' ? 'servico' : 'barbeiro'));
    document.getElementById('container-pagina-painel').addEventListener('click', evento => {
        const botao = evento.target.closest('[data-acao]');
        if (!botao) return;
        const { acao, tipo, id } = botao.dataset;
        const item = (tipo === 'servico' ? dados.listarServicos(lojaId, false) : dados.listarBarbeiros(lojaId, false)).find(item => item.id === id);
        try {
            if (acao === 'editar') abrirEditor(tipo, item);
            else if (confirm(`Deseja excluir ${item.nome}?`)) { dados.excluirItem(tipo, id); renderizar(); }
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
    });
    document.addEventListener('change', evento => {
        if (!evento.target.matches('.seletor-status-item')) return;
        const { tipo, id } = evento.target.dataset;
        try {
            const estado = dados.obterEstado();
            const item = (tipo === 'servico' ? estado.servicos : estado.barbeiros).find(item => item.id === id);
            dados.salvarItem(tipo, { ...item, ativo: evento.target.checked }, id);
        } catch (erro) { ui.exibirMensagem(mensagem, erro.message); }
        renderizar();
    });
    ui.selecionarImagem(document.getElementById('selecao-foto-modal-barbeiro'), imagem => { foto = imagem; document.getElementById('previa-foto-modal-barbeiro').src = foto; }, mensagemFormulario(formularioBarbeiro));
    for (const [tipo, formulario] of [['servico', formularioServico], ['barbeiro', formularioBarbeiro]]) formulario.addEventListener('submit', evento => {
        evento.preventDefault();
        try {
            const entrada = { nome: document.getElementById(`campo-nome-${tipo}`).value };
            if (tipo === 'servico') {
                const valor = document.getElementById('campo-preco-servico').value.replace(/R\$|\s/g, '');
                Object.assign(entrada, { descricao: document.getElementById('campo-descricao-servico').value, categoria: document.getElementById('campo-categoria-servico').value, duracao: Number(document.getElementById('campo-duracao-servico').value), preco: Number(valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor) });
            } else Object.assign(entrada, { especialidade: document.getElementById('campo-especialidade-barbeiro').value, foto, servicosIds: [...document.querySelectorAll('#opcoes-servicos-barbeiro input:checked')].map(campo => campo.value) });
            dados.salvarItem(tipo, entrada, idEditado);
            formulario.closest('dialog').close();
            renderizar();
        } catch (erro) { ui.exibirMensagem(mensagemFormulario(formulario), erro.message); }
    });
    alternarAba();
    preencherHorarios();
    renderizar();
});
