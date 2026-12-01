// Datas, moeda, máscaras e pequenas funções usadas pelo sistema.
/* Recebe: nenhum argumento.
 * Faz: Organiza e entrega as funções de datas, máscaras e apoio.
 * Retorna: objeto com as funções utilitárias do sistema. */
window.UtilitariosBarberDeck = (() => {
    const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    // Intl cuida da apresentação; os cálculos continuam usando números e datas.
    const moedaBrasil = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    const dataBrasil = new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit', month: '2-digit', year: 'numeric'
    });
    // Este é o estado de quem ainda não entrou em uma conta.
    /* Recebe: nenhum argumento.
     * Faz: Cria a sessão de quem ainda não entrou em uma conta.
     * Retorna: objeto com perfil visitante e identificadores vazios. */
    const visitante = () => ({ tipo: 'visitante', usuarioId: null, barbeariaId: null });
    // A cópia evita mudar o objeto original antes de validar uma alteração.
    /* Recebe: objeto ou array com dados simples.
     * Faz: Copia os dados usando JSON, para não alterar o original.
     * Retorna: cópia independente dos dados recebidos. */
    const copiar = valor => JSON.parse(JSON.stringify(valor));
    // Padroniza campos de texto e remove espaços nas pontas.
    /* Recebe: valor que será usado como texto.
     * Faz: Converte o valor para string e remove espaços das pontas.
     * Retorna: string tratada; usa texto vazio para null ou undefined. */
    const texto = valor => String(valor ?? '').trim();
    // Telefone, CEP e CNPJ usam apenas os números na validação.
    /* Recebe: texto com números e outros caracteres.
     * Faz: Remove tudo que não é número.
     * Retorna: string contendo somente dígitos. */
    const digitos = valor => texto(valor).replace(/\D/g, '');
    // Uma regra que falhar interrompe a ação e chega ao catch do formulário.
    /* Recebe: condição e mensagem de erro.
     * Faz: Interrompe a operação quando a condição não é atendida.
     * Retorna: nenhum valor; lança um erro se a condição falhar. */
    const exigir = (condicao, mensagem) => { if (!condicao) throw new Error(mensagem); };
    // O identificador combina o tipo do registro com o instante e uma parte aleatória.
    /* Recebe: prefixo que identifica o tipo de registro.
     * Faz: Junta o prefixo, o instante atual e uma parte aleatória.
     * Retorna: identificador em formato de string. */
    const gerarId = prefixo => `${prefixo}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    // Lê a data sem alterar o dia por causa do fuso horário.
    /* Recebe: data em texto brasileiro, texto ISO ou objeto Date.
     * Faz: Lê ano, mês e dia e confere se formam uma data válida.
     * Retorna: objeto Date; lança erro para data inválida. */
    function dataLocal(valor) {
        if (valor instanceof Date) return new Date(valor.getFullYear(), valor.getMonth(), valor.getDate());
        const partes = texto(valor).split(/[/-]/).map(Number);
        const [ano, mes, dia] = String(partes[0]).length === 4 ? partes : [partes[2], partes[1], partes[0]];
        const data = new Date(ano, mes - 1, dia);
        exigir(partes.length === 3 && data.getFullYear() === ano && data.getMonth() === mes - 1 && data.getDate() === dia, 'Informe uma data válida.');
        return data;
    }

    // Converte uma hora em minutos para comparar intervalos.
    /* Recebe: horário em texto no formato HH:mm.
     * Faz: Valida a hora e converte horas e minutos em um total.
     * Retorna: número de minutos desde o início do dia. */
    function minutos(hora) {
        exigir(/^([01]\d|2[0-3]):[0-5]\d$/.test(hora), 'Informe um horário válido.');
        const [h, m] = hora.split(':').map(Number);
        return h * 60 + m;
    }

    return {
        DIAS, visitante, copiar, texto, digitos, exigir, gerarId, dataLocal, minutos,
        // Apresenta a data no padrão brasileiro usando Intl.
        /* Recebe: data em texto ou objeto Date; usa hoje quando não recebe valor.
         * Faz: Formata a data no padrão brasileiro com Intl.
         * Retorna: string no formato dia/mês/ano. */
        formatarData(valor = new Date()) {
            return dataBrasil.format(dataLocal(valor));
        },
        // Gera o formato ano-mês-dia usado pelos campos de data e pelas comparações.
        /* Recebe: data em texto ou objeto Date; usa hoje por padrão.
         * Faz: Organiza a data no formato aceito pelos campos de data.
         * Retorna: string no formato ano-mês-dia. */
        dataISO(valor = new Date()) {
            const data = dataLocal(valor);
            const ano = data.getFullYear();
            const mes = String(data.getMonth() + 1).padStart(2, '0');
            const dia = String(data.getDate()).padStart(2, '0');
            return `${ano}-${mes}-${dia}`;
        },
        // Transforma uma quantidade de minutos em hora e minuto.
        /* Recebe: total de minutos.
         * Faz: Separa o total em hora e minuto com dois dígitos.
         * Retorna: string no formato HH:mm. */
        minutosParaHora(valor) { return `${String(Math.floor(valor / 60)).padStart(2, '0')}:${String(valor % 60).padStart(2, '0')}`; },
        // Apresenta um número como valor em reais.
        /* Recebe: valor numérico ou texto que pode ser convertido em número.
         * Faz: Formata o número como moeda brasileira.
         * Retorna: string com o valor em reais. */
        formatarMoeda(valor) {
            return moedaBrasil.format(Number(valor || 0));
        },
        // Mantém só os dígitos permitidos e formata telefone com DDD.
        /* Recebe: telefone com ou sem formatação.
         * Faz: Mantém até 11 dígitos e aplica a máscara enquanto a pessoa digita.
         * Retorna: string do telefone formatado ou parcialmente preenchido. */
        aplicarMascaraTelefone(valor) {
            const numero = digitos(valor).slice(0, 11);
            if (numero.length <= 2) return numero;
            if (numero.length <= 6) return `(${numero.slice(0, 2)}) ${numero.slice(2)}`;
            const corte = numero.length <= 10 ? 6 : 7;
            return `(${numero.slice(0, 2)}) ${numero.slice(2, corte)}-${numero.slice(corte)}`;
        },
        // Formata o CNPJ enquanto o usuário digita.
        /* Recebe: CNPJ com ou sem pontuação.
         * Faz: Limita a 14 dígitos e coloca os separadores.
         * Retorna: string do CNPJ formatado ou parcialmente preenchido. */
        aplicarMascaraCNPJ(valor) { const d = digitos(valor).slice(0, 14); return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2'); },
        // Limita o CEP a oito dígitos e coloca o hífen.
        /* Recebe: CEP com ou sem separadores.
         * Faz: Mantém oito dígitos e insere o hífen.
         * Retorna: string do CEP formatado ou parcialmente preenchido. */
        aplicarMascaraCEP(valor) { return digitos(valor).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2'); },
    };
})();
