# HTML

### PONTOS POSITIVOS

- O conteúdo está bem estruturado, ficou ótimo.
- Ótimo uso de tag section.
- Ótimo uso de hierarquia e títulos.
- Vejo bastante classes, lembra de não usar tudo com tailwind depois, a ideia é que pratiquem o CSS depois.

### SUGESTÕES DE MELHORIAS

- Na meta tag de keyworks da página é ideal que ela possua palavras que representem o site, no seu caso seria da barbearia.

- Arquivos que forem importados como parte de uma página (header.html por exemplo) não precisam ter a estutura completa de HTML (como tags html, head, body e a estrutura base de uma página), você já está incluindo o componente em uma página base.

- Uma sugestão é você criar o código no mesmo idioma ao invés de misturar tendo partes do código em português e partes em inglês, por exemplo algumas classes ou atributos estão em português enquanto outros estão em inglês.

- Uma sugestão que poderia usar para incluir recursos diferentes no HTML é a tag details (ou similar), seria útil em casos de usar botões para alternar entre tabs ou opções.

- Há links no menu de navegação que referenciam uma seção que não existe na página.

- Alguns inputs não possuem label.

- Alt das imagens pode ser melhorado quando não descreve o que se vê na imagem.

- Lembrar que comentários em arquivos HTML não são identificados com //

- Bora completar essas páginas. Poderia existir um footer e outras páginas além dessa. Lembra de praticar, usa a IA para dúvidas.



# CSS

### PONTOS POSITIVOS

- Variáveis CSS bem organizadas
- Uso flexbox e grid
- Responsividade com media query muito boa
- Ótimo uso de pseudo classes e customização de checkbox
- Usou pseudo-elementos
- Usou alguns elementos de animaçõa e transição
- Inclui documentações e códigos bem organizados.


### SUGESTÕES DE MELHORIAS

- Tomar cuidado com as media query, às vezes ter muitos breakpoints de tamanho de tela pode ficar complexo demais. Estabelece alguns pontos padrão que fazem real diferença no uso, por exemplo, tamanho para mobile, tablet e desktop.

- Tem fontes sendo declaradas mas não importadas.

- Alguns seletores ficaram extensos e difíceis de ler e manter (exemplo: #container-agendamento[data-passo-atual="1"] #passo-2, #container-agendamento[data-passo-atual="1"] #passo-3 ...).
Tente utilizar CSS nesting para reduzir o código. Também é bastante válido reduzir usando classes para componentes com estilo comum ao invés de ID.

- Identificar componentes e códigos CSS que podem ser reusados, já que ficou bastante longo (por exemplo, css de botao há muito estilo separado para cada botão existente, se você pesquisar por `botao` verá que há uma quantidade enorme de css apenas para botões). Alguns casos o CSS nesting pode ajudar a reduzir código. Também, padronizar um ou dois estilos de botão para o site ajuda a definir com clareza os estilos possíveis, e ajuda na manutenção.



# JAVASCRIPT

### PONTOS POSITIVOS

- Uso de nullish coalescing e optional chaining, assim como ternário
- Bom uso de .map, .reduce e similares
- Formatação de datas e números
- Usou storage
- Bom reuso de funções
- Ótimo ter usado validações nos campos
- Uso de libs para gráficos
- Uso de promises

### SUGESTÕES DE MELHORIAS

- Procura usar um mesmo padrão para tudo, ou validação do navegador ou jQuery

- Existem validações repetidas, por exemplo na validação de senha

- O arquivo dados.js está bem grande e fazendo diversas funções, poderia ser separado em mais arquivos cada um com sua função mais específica.

- Poderia usar cookies para guardar tokens e senhas ao invés do localStorage
