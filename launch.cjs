/** @file Launcher used by the Windows and macOS start files. */

const { spawn } = require('node:child_process');
const { createApp } = require('./server/src/app');

/**
 * Returns the command that opens a URL on the given platform.
 * @param {string} platform Value of process.platform.
 * @param {string} url
 * @returns {string[]} Command followed by its arguments.
 */
function browserCommand(platform, url) {
  if (platform === 'win32') return ['rundll32.exe', 'url.dll,FileProtocolHandler', url];
  if (platform === 'darwin') return ['/usr/bin/open', url];
  return ['xdg-open', url];
}

/** Starts the app on a free local port and opens it in the browser. */
function launch() {
  const server = createApp().listen(0, '127.0.0.1', () => {
    const url = 'http://127.0.0.1:' + server.address().port;
    console.log('Audience ready at ' + url + '\nKeep this window open. Press Control-C to stop.');
    const [command, ...args] = browserCommand(process.platform, url);
    const browser = spawn(command, args, { stdio: 'ignore', windowsHide: true });
    browser.on('error', () => console.log('Open the address above in your browser.'));
  });
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
}

if (require.main === module) launch();
module.exports = { browserCommand };
