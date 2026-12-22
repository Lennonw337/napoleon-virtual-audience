/** @file Starts the server on this computer only. Reads PORT, CLIENT_ORIGIN and SCRIPT_FILE. */

const path = require('node:path');
const { createApp } = require('./app');

const script = process.env.SCRIPT_FILE ? require(path.resolve(process.env.SCRIPT_FILE)) : undefined;
const port = Number(process.env.PORT ?? 3001);
const server = createApp({ script, origin: process.env.CLIENT_ORIGIN }).listen(port, '127.0.0.1', () => {
  console.log('Open http://127.0.0.1:' + server.address().port);
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port in use. Try PORT=3002 npm start.' : error.message);
  process.exitCode = 1;
});
