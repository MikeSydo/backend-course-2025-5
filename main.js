const { program} = require('commander');
const path = require('path');
const fs = require('fs').promises;
const http = require('http');

program
  .requiredOption('-h, --host <host>')
  .requiredOption('-p, --port <int>')
  .requiredOption('-c, --cache <path>');

program.parse(process.argv);
const options = program.opts();

async function ensureCacheDir() {
  try {
    await fs.access(options.cache);
  } catch {
    await fs.mkdir(options.cache, { recursive: true });
  }
}

const server = http.createServer((req, res) => { 
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("Server testing");
});

(async () => {
  await ensureCacheDir();
  server.listen(options.port, options.host, () => {
    console.log(`Server listening on http://${options.host}:${options.port}`);
    console.log(`Cache dir: ${options.cache}`);
  });
})();