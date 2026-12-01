// Servidor estático para testar HTML, CSS, JavaScript e JSON, sem instalar pacotes.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

// Somente os arquivos do site são publicados pelo servidor local.
const raiz = path.resolve(__dirname, 'siteBarberDeck');
const porta = Number(process.env.PORT || 8000);
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

/* Recebe: pedido HTTP e objeto da resposta.
 * Faz: Localiza o arquivo solicitado e envia o conteúdo ou um erro HTTP.
 * Retorna: Promise sem valor; o conteúdo é enviado pela resposta HTTP. */
const servidor = http.createServer(async (pedido, resposta) => {
    try {
        // Este servidor só entrega arquivos. Ele não cria contas ou reservas.
        if (!['GET', 'HEAD'].includes(pedido.method)) { resposta.writeHead(405).end(); return; }
        const endereco = new URL(pedido.url, 'http://localhost');
        if (endereco.pathname === '/') {
            resposta.writeHead(302, { Location: '/src/html/index.html' }).end();
            return;
        }
        const arquivo = path.resolve(raiz, '.' + decodeURIComponent(endereco.pathname));
        // Evita que um caminho da URL saia da pasta do site.
        const relativo = path.relative(raiz, arquivo);
        if (relativo.startsWith('..') || path.isAbsolute(relativo)) { resposta.writeHead(403).end(); return; }
        // O tipo correto permite que o navegador interprete CSS, JS e JSON.
        const conteudo = await fs.readFile(arquivo);
        resposta.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        resposta.end(pedido.method === 'HEAD' ? undefined : conteudo);
    } catch (erro) {
        resposta.writeHead(erro instanceof URIError ? 400 : 404).end('Arquivo não encontrado.');
    }
});

// Explica erros comuns, como outra cópia já usando a porta.
/* Recebe: objeto do erro do servidor.
 * Faz: Mostra a causa da falha, como porta ocupada, e define o código de saída.
 * Retorna: nenhum valor. */
servidor.on('error', erro => {
    console.error(erro.code === 'EADDRINUSE' ? `A porta ${porta} já está em uso. Feche a outra instância ou escolha outra porta na variável PORT.` : erro.message);
    process.exitCode = 1;
});
/* Recebe: nenhum argumento.
 * Faz: Mostra o endereço do site e a instrução para encerrar o servidor.
 * Retorna: nenhum valor. */
servidor.listen(porta, '127.0.0.1', () => {
    console.log(`Site: http://127.0.0.1:${porta}/`);
    console.log('Pressione Ctrl+C para encerrar.');
});
