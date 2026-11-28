// Servidor falso compatível com a API do llama-server, usado só nos testes.
// Uso: node llama-falso.mjs --port 9000 --nome raciocinio --log eventos.log
import { createServer } from 'node:http';
import { appendFileSync } from 'node:fs';

const arg = name => process.argv[process.argv.indexOf(name) + 1];
const port = Number(arg('--port'));
const name = arg('--nome');
const log = arg('--log');
const record = event => appendFileSync(log, JSON.stringify({ event, name, at: Date.now() }) + '\n');

const server = createServer(async (request, response) => {
  if (request.url === '/health') return response.end('{"status":"ok"}');
  let body = '';
  for await (const chunk of request) body += chunk;
  const { messages, response_format } = JSON.parse(body);
  const userContent = messages[1].content;
  const text = Array.isArray(userContent) ? userContent[0].text : userContent;
  const images = Array.isArray(userContent) ? userContent.length - 1 : 0;
  const input = JSON.parse(text);
  record('call:' + (response_format ? 'critico' : 'executor') + ':' + (input.name ?? input.pair) + ':img' + images);
  let content;
  if (response_format) {
    const keys = /exatamente estas chaves: ([^\n]+)\./.exec(messages[0].content)[1].split(', ');
    content = JSON.stringify(Object.fromEntries(keys.map(key => [key,
      { status: 'approve', criterio: 'geral', evidence: 'Entrega consistente.', suggestion: '' }])));
  } else {
    content = 'ok: ' + input.name;
  }
  response.setHeader('Content-Type', 'application/json');
  response.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content } }] }));
});

server.listen(port, '127.0.0.1', () => record('start'));
const stop = () => { record('stop'); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
