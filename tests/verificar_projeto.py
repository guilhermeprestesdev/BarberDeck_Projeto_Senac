# Confere referências e cuidados básicos do HTML/CSS sem precisar abrir um navegador.
"""Confere referências locais e acessibilidade básica sem instalar dependências."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import re

RAIZ = Path(__file__).resolve().parents[1] / 'siteBarberDeck' / 'src'
ERROS = []


# Reúne tags, IDs, rótulos e campos para conferir as relações entre eles.
class Documento(HTMLParser):
    def __init__(self, arquivo):
        super().__init__()
        self.arquivo = arquivo
        self.elementos = []
        self.rotulos = set()
        self.rotulos_abertos = 0
        self.campos_sem_rotulo = []
        self.ids = set()
        self.feed(arquivo.read_text(encoding='utf-8'))

    def handle_starttag(self, tag, atributos):
        atributos = dict(atributos)
        self.elementos.append((tag, atributos))
        identificador = atributos.get('id')
        if identificador:
            if identificador in self.ids:
                ERROS.append(f'{self.arquivo.name}: ID duplicado: {identificador}')
            self.ids.add(identificador)
        if tag == 'label':
            self.rotulos_abertos += 1
            if 'for' in atributos:
                self.rotulos.add(atributos['for'])
        if tag in {'input', 'select', 'textarea'} and atributos.get('type') != 'hidden':
            if not self.rotulos_abertos and not (atributos.get('aria-label') or atributos.get('aria-labelledby')):
                self.campos_sem_rotulo.append(identificador)

    def handle_endtag(self, tag):
        if tag == 'label':
            self.rotulos_abertos -= 1


# Carrega todas as páginas, incluindo os fragmentos de cabeçalho e rodapé.
documentos = {arquivo.resolve(): Documento(arquivo) for arquivo in (RAIZ / 'html').glob('*.html')}
for arquivo, documento in documentos.items():
    fragmento = arquivo.stem in {'header', 'footer'}
    tags = {tag for tag, _ in documento.elementos}
    if fragmento:
        if tags & {'html', 'head', 'body', 'link'}:
            ERROS.append(f'{arquivo.name}: componente contém estrutura ou CSS de página completa')
    else:
        if not {'html', 'head', 'body', 'main'} <= tags:
            ERROS.append(f'{arquivo.name}: estrutura de página incompleta')
        palavras = [a.get('content', '') for t, a in documento.elementos if t == 'meta' and a.get('name') == 'keywords']
        if not palavras or 'barbearia' not in palavras[0]:
            ERROS.append(f'{arquivo.name}: palavras-chave fora do tema da barbearia')
        texto = arquivo.read_text(encoding='utf-8')
        if '<cabecalho-barberdeck>' not in texto or '<rodape-barberdeck>' not in texto:
            ERROS.append(f'{arquivo.name}: cabeçalho ou rodapé ausente')
        scripts = [a['src'] for t, a in documento.elementos if t == 'script' and 'src' in a]
        # Dados e componentes vêm antes da página. Bibliotecas externas podem aparecer entre eles.
        esperados = ['../js/utilitarios.js', '../js/validacoes.js', '../js/dados.js', '../js/contas.js', '../js/agendamentos.js', '../js/catalogo.js', '../js/relatorios.js', '../js/componentes.js'] + [f'../js/{arquivo.stem}.js']
        posicoes = [scripts.index(script) for script in esperados if script in scripts]
        if len(posicoes) != len(esperados) or posicoes != sorted(posicoes):
            ERROS.append(f'{arquivo.name}: ordem dos scripts compartilhados incorreta')
    for campo in documento.campos_sem_rotulo:
        if campo not in documento.rotulos:
            ERROS.append(f'{arquivo.name}: campo sem rótulo: {campo}')
    for rotulo in documento.rotulos:
        if rotulo not in documento.ids:
            ERROS.append(f'{arquivo.name}: label aponta para ID inexistente: {rotulo}')
    for tag, atributos in documento.elementos:
        if tag == 'img' and 'alt' not in atributos:
            ERROS.append(f'{arquivo.name}: imagem sem descrição alternativa')
        for chave in ['src', 'href']:
            referencia = atributos.get(chave)
            if not referencia:
                continue
            url = urlsplit(referencia)
            if url.scheme or url.netloc:
                continue
            destino = (arquivo.parent / unquote(url.path)).resolve() if url.path else arquivo
            if not destino.is_file():
                ERROS.append(f'{arquivo.name}: arquivo inexistente: {referencia}')
            elif url.fragment and destino.suffix == '.html' and url.fragment not in documentos[destino].ids:
                ERROS.append(f'{arquivo.name}: âncora inexistente: {referencia}')

# Confere variáveis, recursos locais e os tamanhos de adaptação combinados.
css = '\n'.join(arquivo.read_text(encoding='utf-8') for arquivo in (RAIZ / 'css').glob('*.css'))
declaradas = set(re.findall(r'(--[\w-]+)\s*:', css))
usadas = set(re.findall(r'var\((--[\w-]+)', css))
for variavel in usadas - declaradas:
    ERROS.append(f'CSS: variável não declarada: {variavel}')
if set(re.findall(r'max-width:\s*(\d+)px\)', css)) != {'768', '1024'}:
    ERROS.append('CSS: tamanhos de adaptação diferentes de 768px e 1024px')
for arquivo in (RAIZ / 'css').glob('*.css'):
    for referencia in re.findall(r'url\([\'\"]?([^\)\'\"]+)', arquivo.read_text(encoding='utf-8')):
        if not urlsplit(referencia).scheme and not (arquivo.parent / referencia).is_file():
            ERROS.append(f'{arquivo.name}: recurso CSS inexistente: {referencia}')

if ERROS:
    raise SystemExit('\n'.join(ERROS))
print(f'{len(documentos)} arquivos HTML e todas as folhas CSS verificados sem erros.')
