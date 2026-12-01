// Validação nativa compartilhada por todos os formulários e regras de senha.
(() => {
    // Estas regras também são usadas ao cadastrar, trocar ou recuperar uma senha.
    function erroSenha(senha, minimo = 8) {
        return typeof senha === 'string' && senha.length >= minimo
            ? '' : `A senha deve ter no mínimo ${minimo} caracteres.`;
    }

    function erroConfirmacao(senha, confirmar) {
        return senha === confirmar ? '' : 'As senhas digitadas não conferem.';
    }

    function validarSenha(senha, confirmar) {
        const erro = erroSenha(senha) || (confirmar === undefined ? '' : erroConfirmacao(senha, confirmar));
        if (erro) throw new Error(erro);
    }

    // As regras HTML cuidam dos tipos e limites. O JS acrescenta a confirmação.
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
    function iniciar() {
        const campos = 'input:not([type="hidden"]):not([type="file"]), textarea, select';
        document.addEventListener('blur', evento => {
            if (!evento.target.matches(campos)) return;
            evento.target.dataset.validado = 'true';
            validarCampo(evento.target);
        }, true);

        document.addEventListener('input', evento => {
            const campo = evento.target;
            if (!campo.matches(campos)) return;
            campo.setCustomValidity('');
            if (campo.dataset.validado) validarCampo(campo);
            // Alterar a senha original também atualiza a confirmação já preenchida.
            document.querySelectorAll('[data-confirmar-com]').forEach(confirmar => {
                if (confirmar.dataset.confirmarCom === campo.id && confirmar.dataset.validado) validarCampo(confirmar);
            });
        });

        // Cada envio passa por esta conferência uma única vez, antes da ação da tela.
        document.addEventListener('submit', evento => {
            if (!validarFormulario(evento.target)) {
                evento.preventDefault();
                evento.stopImmediatePropagation();
            }
        }, true);

        document.addEventListener('reset', evento => {
            evento.target.querySelectorAll('input, select, textarea').forEach(campo => {
                delete campo.dataset.validado;
                campo.removeAttribute('aria-invalid');
                campo.setCustomValidity('');
            });
            evento.target.querySelectorAll('.aviso-campo').forEach(aviso => aviso.hidden = true);
        });
    }

    window.ValidacaoBarberDeck = {
        erroSenha, erroConfirmacao, validarSenha, validarCampo, validarFormulario, iniciar
    };
})();

