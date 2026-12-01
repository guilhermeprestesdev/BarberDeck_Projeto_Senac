# BarberDeck

Site de estudo com HTML, CSS e JavaScript. Um JSON fornece os dados iniciais, e as alterações ficam salvas no navegador. Não precisa instalar pacotes nem configurar banco de dados.

## Executar

No terminal, na raiz desta pasta:

```powershell
node iniciar.cjs
```

Abra [http://127.0.0.1:8000/](http://127.0.0.1:8000/). Use `Ctrl+C` para encerrar o servidor.

Também funciona com Live Server, acessando `siteBarberDeck/src/html/index.html`. Use um servidor local porque o site carrega o JSON e os componentes por `fetch`.

## Testar pelas telas do site

Clique em **Entrar**. Você pode preencher uma conta de exemplo pelos botões do próprio formulário ou usar:

| Perfil | E-mail | Senha inicial |
| --- | --- | --- |
| Cliente | `joao.silva@email.com` | `12345678` |
| Barbearia | `contato@navalhadeouro.com.br` | `12345678` |

Como cliente, teste a busca, os agendamentos, a edição, o cancelamento, as avaliações e o perfil. Como barbearia, teste a agenda, os atendimentos de balcão, os bloqueios, os serviços, os profissionais e os horários de funcionamento.

Também é possível cadastrar novas contas. Uma barbearia nova começa com catálogo vazio: cadastre os serviços e depois os profissionais que os realizam.

## Código e dados

- `siteBarberDeck/src/dados/banco.json`: exemplos iniciais de contas, serviços e agendamentos.
- `siteBarberDeck/src/js/dados.js`: leitura do JSON, armazenamento e preparação dos exemplos.
- `siteBarberDeck/src/js/contas.js`: login, cadastro, perfil, senha e plano.
- `siteBarberDeck/src/js/agendamentos.js`: disponibilidade, reservas, cancelamentos, conclusão, avaliações e bloqueios.
- `siteBarberDeck/src/js/catalogo.js`: serviços, profissionais e expediente.
- `siteBarberDeck/src/js/relatorios.js`: indicadores e serviços realizados no mês.
- `siteBarberDeck/src/js/utilitarios.js`: datas, moeda, máscaras e funções pequenas compartilhadas.
- `siteBarberDeck/src/js/validacoes.js`: validação nativa dos formulários e regras compartilhadas de senha.
- `siteBarberDeck/src/js/componentes.js`: cabeçalho, rodapé, login e funções comuns da interface.
- Os demais arquivos JavaScript cuidam de cada página.

O JSON é lido no primeiro uso, e as alterações ficam em `localStorage`, na chave `barberdeck_estado_v2`. O arquivo original não é reescrito. Os dados já salvos continuam disponíveis usando o mesmo endereço e a mesma porta.

Esta versão serve para testar a interface. A recuperação de senha usa um código exibido na tela; não há envio real de mensagens nem cobrança.

Os formulários seguem um único padrão: validação nativa com HTML5 e Constraint Validation API. O arquivo `validacoes.js` confere os campos visíveis antes do envio e mostra as mensagens. O atributo `novalidate` evita uma segunda validação automática antes dessa conferência, inclusive nos cadastros em etapas. As telas cuidam apenas de executar a ação quando o formulário está válido. Não há jQuery.

As verificações de tamanho e confirmação de senha são compartilhadas entre cadastro, troca e recuperação. Regras do sistema, como e-mail repetido, senha atual e conflito de horários, continuam nos arquivos responsáveis por essas operações.

O login continua sendo uma simulação local com senhas fictícias. Não foram criados cookies nem tokens de autenticação: trocar `localStorage` por um cookie acessível ao JavaScript não cria autenticação segura. Em uma versão com backend, o servidor deve armazenar hashes das senhas e validar a sessão; um cookie `HttpOnly`, `Secure` e `SameSite` pode transportar o identificador da sessão. Senhas não devem ser colocadas nesse cookie. Referências: [armazenamento de senhas](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) e [sessões e cookies](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

As observações da professora permanecem em [NOTAS-PROF.md](NOTAS-PROF.md).

## Recursos das aulas

Há tabela no resumo, CSS nesting, formatação com Intl, validação por campo, sugestões de cidades e um gráfico no painel. O visual é somente escuro. O filtro da agenda usa `sessionStorage`, separado por conta.

Cada função dos arquivos JavaScript próprios, incluindo funções anônimas, servidor e testes, tem comentários no mesmo padrão: **Recebe** explica as entradas, **Faz** explica a ação e **Retorna** explica o resultado ou informa que não há valor de retorno. O JSON não recebe comentários porque esse formato não os aceita; suas listas representam clientes, barbearias, profissionais, serviços, agendamentos e bloqueios.

O [roteiro de apresentação](ROTEIRO.html) está atualizado com os comentários das funções, os novos números das linhas, os arquivos separados, a validação nativa e a explicação sobre cookies. Ele abre com dois cliques e inclui falas, imagens do código atual, caminhos com linhas e os 35 itens dos checklists. O item de jQuery do texto original está identificado como adaptado à orientação posterior de usar apenas validação nativa. Os [créditos das imagens](siteBarberDeck/src/images/README.md) registram sua origem. Os PDFs de documentação antiga descrevem o planejamento de uma versão com servidor; o código atual é a demonstração local descrita aqui.

Fonte Inter e Chart.js entram por CDN e precisam de internet. A validação é nativa e funciona sem biblioteca externa; os números do painel também continuam disponíveis sem o gráfico. Referências: [Inter](https://rsms.me/inter/) e [Chart.js](https://www.chartjs.org/docs/latest/getting-started/integration.html).

## Verificações do código

```powershell
node --test tests/dados.test.cjs
python tests/verificar_projeto.py
```
