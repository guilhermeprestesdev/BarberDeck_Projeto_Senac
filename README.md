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
- `siteBarberDeck/src/js/dados.js`: funções usadas pelas telas para consultar e salvar os dados.
- `siteBarberDeck/src/js/componentes.js`: cabeçalho, rodapé, login e funções comuns da interface.
- Os demais arquivos JavaScript cuidam de cada página.

O JSON é lido no primeiro uso, e as alterações ficam em `localStorage`, na chave `barberdeck_estado_v2`. O arquivo original não é reescrito. Os dados já salvos continuam disponíveis usando o mesmo endereço e a mesma porta.

Esta versão serve para testar a interface. A recuperação de senha usa um código exibido na tela; não há envio real de mensagens nem cobrança.

As observações da professora permanecem em [NOTAS-PROF.md](NOTAS-PROF.md).

## Recursos das aulas

Há tabela no resumo, CSS nesting, formatação com Intl, validação por campo, sugestões de cidades e um gráfico no painel. O visual é somente escuro. O filtro da agenda usa `sessionStorage`, separado por conta.

Os comentários explicam os blocos e as funções dos arquivos próprios do projeto. O JSON não recebe comentários porque esse formato não os aceita; suas listas representam clientes, barbearias, profissionais, serviços, agendamentos e bloqueios.

O [guia em HTML](APRESENTACAO.html) abre com dois cliques no navegador. Há também versões em [Markdown](APRESENTACAO.md) e [texto](APRESENTACAO.txt), todas na raiz da pasta, com testes manuais, os 35 itens dos checklists e referências de arquivo/linha. Os [créditos das imagens](siteBarberDeck/src/images/README.md) registram sua origem. Os PDFs de documentação antiga descrevem o planejamento de uma versão com servidor; o código atual é a demonstração local descrita aqui.

Fonte Inter, jQuery e Chart.js entram por CDN e precisam de internet. Sem as bibliotecas, a validação nativa e os números do painel continuam disponíveis. Referências: [Inter](https://rsms.me/inter/), [jQuery](https://api.jquery.com/on/) e [Chart.js](https://www.chartjs.org/docs/latest/getting-started/integration.html).

## Verificações do código

```powershell
node --test tests/dados.test.cjs
python tests/verificar_projeto.py
```
