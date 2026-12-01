// Testa as regras com uma cópia do banco, sem alterar os arquivos nem os dados do navegador.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const arquivos = ["utilitarios.js", "validacoes.js", "dados.js", "contas.js", "agendamentos.js", "catalogo.js", "relatorios.js"];
const codigo = arquivos.map(/* Recebe: nome ou objeto do arquivo.
 * Faz: Lê o código do arquivo que será executado pelos testes.
 * Retorna: string. */ arquivo => fs.readFileSync(path.resolve(__dirname, '../siteBarberDeck/src/js', arquivo), 'utf8')).join('\n');
const exemplo = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../siteBarberDeck/src/dados/banco.json'), 'utf8'));

// Simula localStorage e fetch para executar a mesma camada de dados usada no site.
/* Recebe: dados antigos opcionais, armazenamento de teste e relógio opcional.
 * Faz: Executa os arquivos do sistema com uma cópia do banco e serviços simulados.
 * Retorna: Promise com a API de dados e o armazenamento do teste. */
async function iniciar(legado, armazenamento = new Map(), relogio) {
    if (legado) armazenamento.set('barberdeck_estado_v1', JSON.stringify(legado));
    const contexto = {
        window: { /* Recebe: evento, ignorado pela simulação.
         * Faz: Substitui o aviso de mudança da página durante os testes.
         * Retorna: nenhum valor. */ dispatchEvent() {}, /* Recebe: nome do evento e função, ignorados na simulação.
         * Faz: Substitui o registro de eventos da janela durante os testes.
         * Retorna: nenhum valor. */ addEventListener() {} },
        localStorage: { /* Recebe: chave do armazenamento.
         * Faz: Lê o texto guardado no armazenamento de teste.
         * Retorna: string salva ou null quando a chave não existe. */ getItem: chave => armazenamento.get(chave) ?? null, /* Recebe: chave e texto do valor.
         * Faz: Guarda o texto no armazenamento de teste.
         * Retorna: próprio armazenamento atualizado; esse retorno não é usado. */ setItem: (chave, valor) => armazenamento.set(chave, valor) },
        /* Recebe: endereço da leitura, ignorado pela simulação.
         * Faz: Simula a resposta que carrega o JSON inicial.
         * Retorna: Promise com uma resposta de teste. */
        fetch: async () => ({ ok: true, /* Recebe: nenhum argumento.
         * Faz: Entrega uma cópia do banco inicial para o teste.
         * Retorna: Promise com o objeto do banco. */ json: async () => JSON.parse(JSON.stringify(exemplo)) }),
        CustomEvent: class {}, console, document: { readyState: 'complete' }
    };
    if (relogio) contexto.Date = relogio;
    vm.runInNewContext(codigo, contexto);
    const dados = contexto.window.DadosBarberDeck;
    assert.equal(await dados.pronto, true);
    return { dados, armazenamento };
}

/* Recebe: API de dados usada no teste.
 * Faz: Entra com a conta de exemplo de cliente.
 * Retorna: objeto da sessão do cliente. */
const cliente = dados => dados.entrar('joao.silva@email.com', '12345678');
/* Recebe: API de dados usada no teste.
 * Faz: Entra com a conta de exemplo da barbearia.
 * Retorna: objeto da sessão da barbearia. */
const dono = dados => dados.entrar('contato@navalhadeouro.com.br', '12345678');
// Escolhe um dia futuro que não dependa da data em que o teste for executado.
/* Recebe: API de dados usada no teste.
 * Faz: Escolhe um dia futuro de funcionamento para o agendamento.
 * Retorna: string de data no padrão brasileiro. */
function dataFutura(dados) {
    const data = new Date();
    data.setDate(data.getDate() + 4);
    while (data.getDay() === 0) data.setDate(data.getDate() + 1);
    return dados.formatarData(dados.dataISO(data.toLocaleDateString('pt-BR')));
}
// Monta uma reserva válida para cada teste variar apenas o ponto que está conferindo.
/* Recebe: API de dados e objeto opcional de alterações.
 * Faz: Monta as escolhas da reserva e procura um horário livre.
 * Retorna: objeto de entrada para criar ou editar o agendamento. */
function reserva(dados, extra = {}) {
    const entrada = { barbeariaId: 1, barbeiroId: 'barb-1', servicosIds: ['serv-1'], data: dataFutura(dados), ...extra };
    entrada.hora = dados.obterDisponibilidade(entrada).find(/* Recebe: objeto com a hora e a disponibilidade.
     * Faz: Confere a disponibilidade ou a hora da opção consultada.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.disponivel)?.hora;
    assert.ok(entrada.hora, 'É necessário um horário livre para o teste');
    return entrada;
}
const novaConta = { nome: 'Cliente novo', email: 'novo@exemplo.com', senha: 'nova12345', whatsapp: '54999887766', cidade: 'Erechim' };

test('cadastro usa a regra compartilhada de tamanho e confirmação da senha', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cadastro usa a regra compartilhada de tamanho e confirmação da senha.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.cadastrarConta('cliente', { ...novaConta, senha: 'curta' }), /mínimo 8/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.cadastrarConta('cliente', { ...novaConta, confirmarSenha: 'diferente' }), /não conferem/);
    assert.equal(dados.obterEstado().clientes.length, 2);
    assert.equal(dados.obterSessao().tipo, 'visitante');
    dados.cadastrarConta('cliente', { ...novaConta, confirmarSenha: novaConta.senha });
    assert.equal(dados.obterClienteAtual().email, novaConta.email);
});

test('troca de senha rejeita tamanho ou confirmação inválida sem alterar a senha atual', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: troca de senha rejeita tamanho ou confirmação inválida sem alterar a senha atual.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    cliente(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.alterarSenha('12345678', 'curta', 'curta'), /mínimo 8/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.alterarSenha('12345678', 'nova12345', 'outra12345'), /não conferem/);
    assert.equal(dados.obterClienteAtual().senha, '12345678');
    dados.alterarSenha('12345678', 'nova12345', 'nova12345');
    assert.equal(dados.obterClienteAtual().senha, 'nova12345');
});

test('recuperação mantém o código disponível quando a nova senha é inválida', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: recuperação mantém o código disponível quando a nova senha é inválida.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    const email = 'joao.silva@email.com';
    const codigo = dados.solicitarRecuperacao(email);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.redefinirSenha(email, codigo, 'curta', 'curta'), /mínimo 8/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.redefinirSenha(email, codigo, 'nova12345', 'outra12345'), /não conferem/);
    assert.equal(dados.obterEstado().recuperacoes.length, 1);
    dados.redefinirSenha(email, codigo, 'nova12345', 'nova12345');
    assert.equal(dados.obterEstado().recuperacoes.length, 0);
    dados.entrar(email, 'nova12345');
    assert.equal(dados.obterClienteAtual().id, 1);
});

// Fixa o dia para conferir os exemplos do painel inclusive na virada do mês e do ano.
/* Recebe: texto com o instante que o teste deve usar.
 * Faz: Cria uma versão de Date que mantém o instante informado como hoje.
 * Retorna: classe de data usada para controlar o relógio do teste. */
function relogioEm(instante) {
    return class extends Date {
        /* Recebe: componentes de uma data ou nenhum argumento.
         * Faz: Usa os componentes recebidos ou a data fixa da simulação.
         * Retorna: instância de data usada no teste. */
        constructor(...args) { super(...(args.length ? args : [instante])); }
        /* Recebe: nenhum argumento.
         * Faz: Consulta o instante fixo usado pela simulação.
         * Retorna: número de milissegundos do instante de teste. */
        static now() { return new Date(instante).getTime(); }
    };
}

test('histórico de exemplo preenche seis barras diferentes e indicadores coerentes', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: histórico de exemplo preenche seis barras diferentes e indicadores coerentes.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(null, new Map(), relogioEm('2026-11-29T12:00:00'));
    assert.deepEqual(JSON.parse(JSON.stringify(dados.obterServicosDoMes(1))), [
        { nome: 'Corte Degradê', quantidade: 8 },
        { nome: 'Barba Completa', quantidade: 7 },
        { nome: 'Corte Tradicional', quantidade: 6 },
        { nome: 'Sobrancelha', quantidade: 4 },
        { nome: 'Hidratação Capilar', quantidade: 3 },
        { nome: 'Cabelo + Barba', quantidade: 2 }
    ]);
    const indicadores = dados.obterMetricas(1);
    assert.equal(indicadores.atendimentos, 20);
    assert.equal(indicadores.faturamento, 1205);
    assert.equal(indicadores.ticketMedio, 60.25);
    assert.equal(indicadores.diferencaAtendimentos, 8);
    assert.ok(Math.abs(indicadores.crescimento - ((1205 - 595) / 595) * 100) < 0.001);
});

test('novo histórico preserva dados e sessão existentes e não duplica ao recarregar', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: novo histórico preserva dados e sessão existentes e não duplica ao recarregar.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados, armazenamento } = await iniciar();
    dono(dados);
    const estado = dados.obterEstado();
    estado.agendamentos = estado.agendamentos.filter(/* Recebe: item da lista.
     * Faz: Compara os identificadores e as condições exigidas para selecionar o registro.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => !item.id.startsWith('ag-demo-painel-'));
    estado.agendamentos.push({ ...estado.agendamentos[0], id: 'ag-do-usuario', clienteNome: 'Reserva criada pelo usuário' });
    estado.servicos[0].preco = 49;
    const reservas = JSON.stringify(estado.agendamentos);
    dados.salvarEstado(estado);
    const atualizado = (await iniciar(null, armazenamento)).dados.obterEstado();
    assert.equal(JSON.stringify(atualizado.agendamentos.filter(/* Recebe: item da lista.
     * Faz: Compara os identificadores e as condições exigidas para selecionar o registro.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => !item.id.startsWith('ag-demo-painel-'))), reservas);
    assert.equal(atualizado.servicos[0].preco, 49);
    assert.equal(atualizado.sessao.tipo, 'barbearia');
    assert.equal(atualizado.agendamentos.filter(/* Recebe: item da lista.
     * Faz: Compara os identificadores e as condições exigidas para selecionar o registro.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id.startsWith('ag-demo-painel-')).length, 31);
    const salvo = armazenamento.get('barberdeck_estado_v2');
    await iniciar(null, armazenamento);
    assert.equal(armazenamento.get('barberdeck_estado_v2'), salvo);
});

for (const instante of ['2026-11-01T12:00:00', '2027-01-01T12:00:00']) {
    test(`histórico continua no mês correto em ${instante.slice(0, 10)}`, /* Recebe: nenhum argumento.
     * Faz: Confere a regra do teste: undefined.
     * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
        const { dados } = await iniciar(null, new Map(), relogioEm(instante));
        const hoje = new Date(instante);
        const anterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
        const historico = dados.obterEstado().agendamentos.filter(/* Recebe: item da lista.
         * Faz: Compara os identificadores e as condições exigidas para selecionar o registro.
         * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id.startsWith('ag-demo-painel-'));
        for (const item of historico) {
            const esperado = item.id.includes('-atual-') ? hoje : anterior;
            assert.equal(dados.dataISO(item.data).slice(0, 7), dados.dataISO(esperado.toLocaleDateString('pt-BR')).slice(0, 7));
        }
        assert.equal(dados.obterServicosDoMes(1).length, 6);
        assert.equal(dados.obterMetricas(1).atendimentos, 19);
        assert.equal(dados.obterMetricas(1).faturamento, 1130);
    });
}

// O gráfico deve contar serviços, respeitando o mês, a barbearia e o status do atendimento.
test('resumo do gráfico conta serviços só dos atendimentos concluídos da própria loja no mês', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: resumo do gráfico conta serviços só dos atendimentos concluídos da própria loja no mês.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    const hoje = new Date();
    const mesAnterior = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1);
    const atual = hoje.toLocaleDateString('pt-BR');
    const anterior = mesAnterior.toLocaleDateString('pt-BR');
    const estado = dados.obterEstado();
    estado.agendamentos = [
        { barbeariaId: 1, status: 'concluido', data: atual, servicos: ['Corte', 'Barba'] },
        { barbeariaId: 1, status: 'concluido', data: atual, servicos: ['Corte'] },
        { barbeariaId: 1, status: 'em-aberto', data: atual, servicos: ['Corte'] },
        { barbeariaId: 1, status: 'cancelado', data: atual, servicos: ['Barba'] },
        { barbeariaId: 2, status: 'concluido', data: atual, servicos: ['Corte'] },
        { barbeariaId: 1, status: 'concluido', data: anterior, servicos: ['Corte'] }
    ];
    dados.salvarEstado(estado);
    assert.deepEqual(JSON.parse(JSON.stringify(dados.obterServicosDoMes(1))), [
        { nome: 'Corte', quantidade: 2 }, { nome: 'Barba', quantidade: 1 }
    ]);
});

test('inicia como visitante e converte as datas relativas do JSON', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: inicia como visitante e converte as datas relativas do JSON.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    assert.equal(dados.obterSessao().tipo, 'visitante');
    assert.equal(dados.obterEstado().clientes.length, 2);
    assert.match(dados.obterEstado().agendamentos[0].data, /^\d{2}\/\d{2}\/\d{4}$/);
});
test('login confere e-mail e senha e logout encerra a sessão', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: login confere e-mail e senha e logout encerra a sessão.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.entrar('joao.silva@email.com', 'errada'), /incorretos/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.entrar('contato@inexistente.com', '12345678'), /incorretos/);
    assert.equal(dados.obterSessao().tipo, 'visitante');
    dados.entrar(' JOAO.SILVA@EMAIL.COM ', '12345678');
    assert.equal(dados.obterClienteAtual().id, 1);
    dados.sair();
    assert.equal(dados.obterClienteAtual(), null);
});
test('cadastro cria outro cliente e rejeita e-mail repetido', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cadastro cria outro cliente e rejeita e-mail repetido.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    const conta = dados.cadastrarConta('cliente', novaConta);
    assert.equal(conta.id, 3);
    assert.equal(dados.obterEstado().clientes[0].nome, 'João Pedro da Silva');
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.cadastrarConta('cliente', { ...novaConta, email: 'NOVO@EXEMPLO.COM' }), /já possui/);
    assert.equal(dados.obterEstado().clientes.length, 3);
});
test('cadastro de barbearia cria agenda, horários e catálogo independente', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cadastro de barbearia cria agenda, horários e catálogo independente.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    const conta = dados.cadastrarConta('barbearia', { ...novaConta, email: 'nova@barbearia.com', cnpj: '11222333000181', cep: '99700000', bairro: 'Centro', logradouro: 'Rua A, 1', plano: 'elite' });
    assert.equal(conta.id, 7);
    assert.equal(conta.destaque, true);
    assert.equal(dados.listarServicos(conta.id).length, 0);
    assert.equal(dados.obterHorarios(conta.id).segunda.inicio, '09:00');
});
test('cada barbearia consulta apenas seu catálogo e sua equipe', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cada barbearia consulta apenas seu catálogo e sua equipe.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    assert.ok(dados.listarServicos(2).every(/* Recebe: objeto de um serviço ou profissional.
     * Faz: Confere se o cadastro pertence à segunda barbearia.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId === 2));
    assert.ok(dados.listarBarbeiros(2).every(/* Recebe: objeto de um serviço ou profissional.
     * Faz: Confere se o cadastro pertence à segunda barbearia.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.barbeariaId === 2));
    dono(dados);
    const estrangeiro = dados.listarServicos(2)[0];
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarItem('servico', estrangeiro, estrangeiro.id), /não encontrado/);
});
test('senha atual é conferida antes da troca de senha', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: senha atual é conferida antes da troca de senha.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.alterarSenha('errada', 'nova12345', 'nova12345'), /atual está incorreta/);
    dados.alterarSenha('12345678', 'nova12345', 'nova12345');
    dados.sair();
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => cliente(dados), /incorretos/);
    dados.entrar('joao.silva@email.com', 'nova12345');
});
test('recuperação exige código válido e não permite reutilizá-lo', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: recuperação exige código válido e não permite reutilizá-lo.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    const codigo = dados.solicitarRecuperacao('joao.silva@email.com');
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.redefinirSenha('joao.silva@email.com', '000000', 'nova12345', 'nova12345'), /inválido/);
    dados.redefinirSenha('joao.silva@email.com', codigo, 'nova12345', 'nova12345');
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.redefinirSenha('joao.silva@email.com', codigo, 'outra12345', 'outra12345'), /inválido/);
    dados.entrar('joao.silva@email.com', 'nova12345');
});
test('cadastro e edição de perfil validam duplicidade e preservam outras contas', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cadastro e edição de perfil validam duplicidade e preservam outras contas.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.atualizarConta({ email: 'maria@email.com' }), /já possui/);
    dados.atualizarConta({ nome: 'Nome atualizado', email: 'atualizado@email.com' });
    assert.equal(dados.obterEstado().clientes[1].email, 'maria@email.com');
    assert.ok(dados.obterEstado().agendamentos.filter(/* Recebe: objeto de um agendamento.
     * Faz: Seleciona os agendamentos do primeiro cliente.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.clienteId === 1).every(/* Recebe: objeto de um agendamento.
     * Faz: Confere se o nome foi atualizado no histórico do cliente.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.clienteNome === 'Nome atualizado'));
});
test('visitante não agenda, cliente não gerencia e dono não altera outra barbearia', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: visitante não agenda, cliente não gerencia e dono não altera outra barbearia.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento({}), /Entre/);
    cliente(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.alterarStatus(), /barbearia/);
    dono(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento(reserva(dados, { barbeariaId: 2, barbeiroId: 'barb-2-1', servicosIds: ['serv-2-1'] })), /própria agenda/);
});
test('agendamento calcula preço e duração pelo catálogo e impede sobreposição', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: agendamento calcula preço e duração pelo catálogo e impede sobreposição.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    const entrada = reserva(dados);
    const item = dados.salvarAgendamento({ ...entrada, valorTotal: 0, clienteId: 2 });
    assert.equal(item.valorTotal, 45);
    assert.equal(item.duracaoTotal, 45);
    assert.equal(item.clienteId, 1);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento(entrada), /conflita/);
    assert.equal(dados.obterDisponibilidade(entrada).find(/* Recebe: objeto com a hora e a disponibilidade.
     * Faz: Confere a disponibilidade ou a hora da opção consultada.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ horario => horario.hora === entrada.hora).disponivel, false);
});
test('rejeita data inválida, passada, profissional incompatível e fechamento', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: rejeita data inválida, passada, profissional incompatível e fechamento.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    const entrada = reserva(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento({ ...entrada, data: '31/02/2030' }), /data válida/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento({ ...entrada, data: '01/01/2020' }), /futuros/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento({ ...entrada, hora: '23:00' }), /funcionamento/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento({ ...entrada, barbeiroId: 'barb-4' }), /não realiza/);
});
test('cancelamento mantém histórico e libera o horário', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cancelamento mantém histórico e libera o horário.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    const entrada = reserva(dados);
    const item = dados.salvarAgendamento(entrada);
    dados.cancelarAgendamento(item.id);
    assert.equal(dados.obterEstado().agendamentos.find(/* Recebe: objeto de um agendamento.
     * Faz: Procura a reserva criada pelo teste.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ ag => ag.id === item.id).status, 'cancelado');
    assert.ok(dados.obterDisponibilidade(entrada).find(/* Recebe: objeto com a hora e a disponibilidade.
     * Faz: Confere a disponibilidade ou a hora da opção consultada.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ horario => horario.hora === entrada.hora).disponivel);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.avaliarAgendamento(item.id, 5, ''), /concluídos/);
});
test('cliente não pode editar ou cancelar atendimento de outro cliente', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: cliente não pode editar ou cancelar atendimento de outro cliente.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    const item = dados.salvarAgendamento(reserva(dados));
    dados.entrar('maria@email.com', '12345678');
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.cancelarAgendamento(item.id), /não encontrado/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento(item, item.id), /não encontrado/);
});
test('edição ignora a própria reserva e impede conflito com outra', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: edição ignora a própria reserva e impede conflito com outra.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    const item = dados.salvarAgendamento(reserva(dados));
    dados.salvarAgendamento(item, item.id);
    const outro = dados.salvarAgendamento(reserva(dados));
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarAgendamento({ ...item, hora: outro.hora }, item.id), /conflita/);
});
test('bloqueio valida intervalo, conflito, liberação e vínculo com a equipe', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: bloqueio valida intervalo, conflito, liberação e vínculo com a equipe.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); dono(dados);
    const entrada = reserva(dados);
    dados.salvarBloqueio({ barbeiroId: 'barb-1', data: entrada.data, inicio: entrada.hora, fim: dados.minutosParaHora(Number(entrada.hora.slice(0, 2)) * 60 + Number(entrada.hora.slice(3)) + 60), motivo: 'Pausa' });
    assert.equal(dados.obterDisponibilidade(entrada).find(/* Recebe: objeto com a hora e a disponibilidade.
     * Faz: Confere a disponibilidade ou a hora da opção consultada.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ horario => horario.hora === entrada.hora).disponivel, false);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarBloqueio({ barbeiroId: 'barb-1', data: entrada.data, inicio: '13:00', fim: '12:00', motivo: 'Pausa' }), /posterior/);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarBloqueio({ barbeiroId: 'barb-2-1', data: entrada.data, inicio: '12:00', fim: '13:00', motivo: 'Pausa' }), /sua equipe/);
    const bloqueio = dados.obterEstado().bloqueiosAgenda.find(/* Recebe: objeto de um bloqueio.
     * Faz: Procura o bloqueio de pausa criado pelo teste.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.motivo === 'Pausa');
    dados.removerBloqueio(bloqueio.id);
    assert.ok(dados.obterDisponibilidade(entrada).find(/* Recebe: objeto com a hora e a disponibilidade.
     * Faz: Confere a disponibilidade ou a hora da opção consultada.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ horario => horario.hora === entrada.hora).disponivel);
});
test('balcão registra cliente manual e não permite bloquear por cima do atendimento', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: balcão registra cliente manual e não permite bloquear por cima do atendimento.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); dono(dados);
    const entrada = reserva(dados);
    const item = dados.salvarAgendamento({ ...entrada, clienteNome: 'Cliente balcão', clienteTelefone: '54988887777' });
    assert.equal(item.clienteId, null);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarBloqueio({ barbeiroId: item.barbeiroId, data: item.data, inicio: item.hora, fim: '19:00', motivo: 'Pausa' }), /Já existe atendimento/);
});
test('conclusão atualiza métricas uma única vez; avaliação exige dono do atendimento', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: conclusão atualiza métricas uma única vez; avaliação exige dono do atendimento.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); cliente(dados);
    const item = dados.salvarAgendamento(reserva(dados));
    const quantidade = dados.obterEstado().agendamentos.filter(/* Recebe: objeto de um agendamento.
     * Faz: Seleciona os atendimentos concluídos para conferir a contagem.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ ag => ag.status === 'concluido').length;
    dono(dados); dados.concluirAgendamento(item.id);
    assert.equal(dados.obterEstado().agendamentos.filter(/* Recebe: objeto de um agendamento.
     * Faz: Seleciona os atendimentos concluídos para conferir a contagem.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ ag => ag.status === 'concluido').length, quantidade + 1);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.concluirAgendamento(item.id), /já foi finalizado/);
    cliente(dados); dados.avaliarAgendamento(item.id, 4, 'Ótimo');
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.avaliarAgendamento(item.id, 5, ''), /ainda não avaliados/);
});
test('CRUD de serviços e profissionais valida valores e vínculos', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: CRUD de serviços e profissionais valida valores e vínculos.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); dono(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarItem('servico', { nome: 'Serviço', preco: -1, duracao: 30 }), /positivo/);
    const servico = dados.salvarItem('servico', { nome: 'Serviço teste', descricao: 'Teste', preco: 20, duracao: 30, categoria: 'outros' });
    const profissional = dados.salvarItem('barbeiro', { nome: 'Profissional teste', especialidade: 'Teste', servicosIds: [servico.id] });
    assert.equal(profissional.barbeariaId, 1);
    dados.excluirItem('barbeiro', profissional.id);
    dados.excluirItem('servico', servico.id);
    assert.ok(!dados.listarBarbeiros(1, false).some(/* Recebe: objeto de um profissional.
     * Faz: Confere se o profissional excluído ainda aparece na listagem.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === profissional.id));
    assert.ok(!dados.listarServicos(1, false).some(/* Recebe: objeto de um serviço.
     * Faz: Confere se o serviço excluído ainda aparece na listagem.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.id === servico.id));
});
test('não exclui cadastro com agendamento em aberto e valida expediente', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: não exclui cadastro com agendamento em aberto e valida expediente.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar(); dono(dados);
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.excluirItem('barbeiro', 'barb-1'), /em aberto/);
    const horarios = dados.obterHorarios(1); horarios.segunda.inicio = '20:00';
    assert.throws(/* Recebe: nenhum argumento utilizado.
     * Faz: Executa a operação com os dados que este teste espera rejeitar.
     * Retorna: nenhum valor; a chamada deve lançar o erro esperado pelo teste. */ () => dados.salvarHorarios(horarios), /abertura/);
    assert.equal(dados.obterHorarios(1).segunda.inicio, '09:00');
});
test('dados e sessão persistem em uma nova inicialização', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: dados e sessão persistem em uma nova inicialização.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados, armazenamento } = await iniciar(); dados.cadastrarConta('cliente', novaConta);
    const recarregado = await iniciar(null, armazenamento);
    assert.equal(recarregado.dados.obterClienteAtual().email, novaConta.email);
});
test('migra v1 sem apagar a cópia anterior ou manter o login automático', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: migra v1 sem apagar a cópia anterior ou manter o login automático.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const legado = { cliente: { ...exemplo.clientes[0], nome: 'Nome antigo salvo' }, horariosFuncionamento: exemplo.barbearias[0].horarios };
    const { dados, armazenamento } = await iniciar(legado);
    assert.equal(dados.obterEstado().clientes[0].nome, 'Nome antigo salvo');
    assert.ok(armazenamento.has('barberdeck_estado_v1'));
    assert.equal(dados.obterSessao().tipo, 'visitante');
});
test('máscaras limitam os dígitos e mantêm entradas parciais', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: máscaras limitam os dígitos e mantêm entradas parciais.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    const { dados } = await iniciar();
    assert.equal(dados.aplicarMascaraTelefone('54999853855999'), '(54) 99985-3855');
    assert.equal(dados.aplicarMascaraCNPJ('12345678000190999'), '12.345.678/0001-90');
    assert.equal(dados.aplicarMascaraCNPJ('123'), '12.3');
    assert.equal(dados.aplicarMascaraCEP('99700000999'), '99700-000');
});

test('exemplos não se sobrepõem quando domingo transfere reservas para segunda-feira', /* Recebe: nenhum argumento.
 * Faz: Confere a regra do teste: exemplos não se sobrepõem quando domingo transfere reservas para segunda-feira.
 * Retorna: Promise sem valor; uma verificação incorreta faz o teste falhar. */ async () => {
    class Relogio extends Date {
        /* Recebe: componentes de uma data ou nenhum argumento.
         * Faz: Usa os componentes recebidos ou a data fixa da simulação.
         * Retorna: instância de data usada no teste. */
        constructor(...args) { super(...(args.length ? args : ['2026-11-28T10:00:00'])); }
        /* Recebe: nenhum argumento.
         * Faz: Consulta o instante fixo usado pela simulação.
         * Retorna: número de milissegundos do instante de teste. */
        static now() { return new Date('2026-11-28T10:00:00').getTime(); }
    }
    const { dados } = await iniciar(null, new Map(), Relogio);
    const abertos = dados.obterEstado().agendamentos.filter(/* Recebe: item da lista.
     * Faz: Confere o status do atendimento usado neste filtro.
     * Retorna: true quando a condição é atendida; false nos demais casos. */ item => item.status === 'em-aberto');
    /* Recebe: horário em texto no formato HH:mm.
     * Faz: Converte a hora e os minutos para comparar reservas.
     * Retorna: número de minutos desde o início do dia. */
    const minutos = hora => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3));
    for (const primeiro of abertos) for (const segundo of abertos) {
        if (primeiro.id === segundo.id || primeiro.barbeiroId !== segundo.barbeiroId || primeiro.data !== segundo.data) continue;
        assert.ok(minutos(primeiro.hora) >= minutos(segundo.hora) + segundo.duracaoTotal || minutos(segundo.hora) >= minutos(primeiro.hora) + primeiro.duracaoTotal);
    }
});
