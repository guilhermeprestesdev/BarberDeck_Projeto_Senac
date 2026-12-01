// Validação nativa compartilhada por todos os formulários e regras de senha.
/* Recebe: nenhum argumento.
 * Faz: Publica a validação nativa compartilhada.
 * Retorna: nenhum valor. */
(() => {
    // Estas regras também são usadas ao cadastrar, trocar ou recuperar uma senha.
    /* Recebe: senha em texto e tamanho mínimo opcional.
     * Faz: Confere se a senha é texto e tem a quantidade mínima de caracteres.
     * Retorna: string vazia se estiver correta, ou mensagem explicando o erro. */
    function erroSenha(senha, minimo = 8) {
        return typeof senha === 'string' && senha.length >= minimo
            ? '' : `A senha deve ter no mínimo ${minimo} caracteres.`;
    }

    /* Recebe: senha original e confirmação.
     * Faz: Compara os dois textos.
     * Retorna: string vazia se forem iguais, ou mensagem de erro. */
    function erroConfirmacao(senha, confirmar) {
        return senha === confirmar ? '' : 'As senhas digitadas não conferem.';
    }

    /* Recebe: senha e confirmação opcional.
     * Faz: Reutiliza as regras de tamanho e confirmação.
     * Retorna: nenhum valor; lança erro quando a senha não atende às regras. */
    function validarSenha(senha, confirmar) {
        const erro = erroSenha(senha) || (confirmar === undefined ? '' : erroConfirmacao(senha, confirmar));
        if (erro) throw new Error(erro);
    }

    // As regras HTML cuidam dos tipos e limites. O JS acrescenta a confirmação.
    /* Recebe: input, select ou textarea da página.
     * Faz: Aplica as regras nativas, confere a confirmação e atualiza o aviso do campo.
     * Retorna: true para campo válido ou dispensado; false para campo inválido. */
    function validarCampo(campo) {
        if (!campo.id || !campo.willValidate) return true;
        campo.setCustomValidity('');
        let erro = '';
        if (campo.type === 'password' && campo.minLength > 0 && campo.value) {
            erro = erroSenha(campo.value, campo.minLength);
        }
        const original = document.getElementById(campo.dataset.confirmarCom);
        if (!erro && original && campo.value) erro = erroConfirmacao(original.value, campo.value);
        campo.setCustomValidity(erro);
        const valido = campo.checkValidity();
        campo.setAttribute('aria-invalid', String(!valido));
        let aviso = document.getElementById(`aviso-${campo.id}`);
        if (!aviso) {
            aviso = document.createElement('small');
            aviso.id = `aviso-${campo.id}`;
            aviso.className = 'aviso-campo';
            aviso.setAttribute('aria-live', 'polite');
            campo.insertAdjacentElement('afterend', aviso);
            const descricoes = new Set((campo.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
            descricoes.add(aviso.id);
            campo.setAttribute('aria-describedby', [...descricoes].join(' '));
        }
        aviso.textContent = valido ? '' : campo.validationMessage;
        aviso.hidden = valido;
        return valido;
    }

    // No cadastro em passos, confere apenas os campos da etapa que está visível.
    /* Recebe: elemento do formulário.
     * Faz: Valida os campos visíveis e mostra o primeiro erro encontrado.
     * Retorna: true quando os campos visíveis são válidos; false quando há erro. */
    function validarFormulario(formulario) {
        let primeiroInvalido = null;
        for (const campo of formulario.querySelectorAll('input, select, textarea')) {
            if (!campo.willValidate || campo.closest('[hidden]')) continue;
            campo.dataset.validado = 'true';
            if (!validarCampo(campo) && !primeiroInvalido) primeiroInvalido = campo;
        }
        if (!primeiroInvalido) return true;
        primeiroInvalido.reportValidity();
        return false;
    }

    // Eventos no documento também atendem aos formulários carregados no cabeçalho.
    /* Recebe: nenhum argumento.
     * Faz: Liga os eventos de validação compartilhada para todos os formulários.
     * Retorna: nenhum valor; deixa os eventos preparados. */
    function iniciar() {
        const campos = 'input:not([type="hidden"]):not([type="file"]), textarea, select';
        /* Recebe: evento de blur.
         * Faz: Marca o campo como conferido e mostra o resultado da validação.
         * Retorna: nenhum valor. */
        document.addEventListener('blur', evento => {
            if (!evento.target.matches(campos)) return;
            evento.target.dataset.validado = 'true';
            validarCampo(evento.target);
        }, true);

        /* Recebe: evento de input.
         * Faz: Limpa o erro antigo e revalida o campo e sua confirmação quando necessário.
         * Retorna: nenhum valor. */
        document.addEventListener('input', evento => {
            const campo = evento.target;
            if (!campo.matches(campos)) return;
            campo.setCustomValidity('');
            if (campo.dataset.validado) validarCampo(campo);
            // Alterar a senha original também atualiza a confirmação já preenchida.
            document.querySelectorAll('[data-confirmar-com]').forEach(/* Recebe: input de confirmação.
             * Faz: Revalida a confirmação que pertence ao campo original e já foi conferida.
             * Retorna: nenhum valor. */ confirmar => {
                if (confirmar.dataset.confirmarCom === campo.id && confirmar.dataset.validado) validarCampo(confirmar);
            });
        });

        // Cada envio passa por esta conferência uma única vez, antes da ação da tela.
        /* Recebe: evento de submit.
         * Faz: Confere o formulário antes da ação da tela e impede o envio quando há erro.
         * Retorna: nenhum valor. */
        document.addEventListener('submit', evento => {
            if (!validarFormulario(evento.target)) {
                evento.preventDefault();
                evento.stopImmediatePropagation();
            }
        }, true);

        /* Recebe: evento de reset.
         * Faz: Limpa avisos e estados de validação do formulário.
         * Retorna: nenhum valor. */
        document.addEventListener('reset', evento => {
            evento.target.querySelectorAll('input, select, textarea').forEach(/* Recebe: input, select ou textarea.
             * Faz: Limpa o estado e o erro de validação do campo.
             * Retorna: nenhum valor. */ campo => {
                delete campo.dataset.validado;
                campo.removeAttribute('aria-invalid');
                campo.setCustomValidity('');
            });
            evento.target.querySelectorAll('.aviso-campo').forEach(/* Recebe: elemento do aviso.
             * Faz: Esconde o aviso de validação depois de limpar o formulário.
             * Retorna: true; forEach ignora esse retorno. */ aviso => aviso.hidden = true);
        });
    }

    window.ValidacaoBarberDeck = {
        erroSenha, erroConfirmacao, validarSenha, validarCampo, validarFormulario, iniciar
    };
})();

