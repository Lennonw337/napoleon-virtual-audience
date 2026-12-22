// Run the real Express app through Node's HTTP parser using an in-process
// connection. This keeps the integration suite runnable without a bound port.
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { Duplex } = require('node:stream');

function request(app) {
  function method(verb, path) {
    let payload = '';
    let type = 'application/json';
    return {
      type(value) { type = value === 'json' ? 'application/json' : value; return this; },
      send(value) { payload = typeof value === 'string' ? value : JSON.stringify(value); return this; },
      async expect(status) {
        const server = createServer(app);
        const received = [];
        const socket = new Duplex({
          read() {},
          write(chunk, _, done) { received.push(chunk); done(); },
        });
        Object.defineProperty(socket, 'remoteAddress', { value: '127.0.0.1' });
        await new Promise((resolve, reject) => {
          const timer = setTimeout(() => socket.destroy(new Error('HTTP response timed out')), 4000);
          socket.on('error', reject);
          socket.on('finish', resolve);
          socket.on('close', () => clearTimeout(timer));
          server.emit('connection', socket);
          const headers = [verb + ' ' + path + ' HTTP/1.0', 'Host: localhost',
            'Connection: close', 'Content-Type: ' + type, 'Content-Length: ' + Buffer.byteLength(payload)];
          socket.push(Buffer.from(headers.join('\r\n') + '\r\n\r\n' + payload));
        }).finally(() => socket.destroy());
        const raw = Buffer.concat(received);
        const separator = raw.indexOf('\r\n\r\n');
        const headers = raw.subarray(0, separator).toString();
        assert.equal(Number(headers.split(' ')[1]), status, verb + ' ' + path + '\n' + headers);
        const text = raw.subarray(separator + 4).toString();
        return { body: headers.toLowerCase().includes('content-type: application/json') ? JSON.parse(text) : text };
      },
    };
  }
  return {
    get: path => method('GET', path),
    post: path => method('POST', path),
    delete: path => method('DELETE', path),
  };
}
module.exports = request;
