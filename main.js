const { program} = require('commander');
const path = require('path');
const fs = require('fs').promises;
const http = require('http');
const superagent = require('superagent');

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

async function fetchFromHttpCat(statusCode) {
    const response = await superagent.get(`https://http.cat/${statusCode}`).responseType('blob');
    return response.body;
}

function getCachePath(statusCode) {
  return path.join(options.cache, `${statusCode}.jpg`);
}

async function handleGet(res, statusCode, cachePath) {
    try {
        const data = await fs.readFile(cachePath);
        res.writeHead(200, { 'Content-Type': 'image/jpeg' });
        res.end(data);
    } catch {
        try {
            const imageData = await fetchFromHttpCat(statusCode);
            await fs.writeFile(cachePath, imageData);
            res.writeHead(200, { 'Content-Type': 'image/jpeg' });
            res.end(imageData);
        } catch {   
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('Not Found');
        }
    }
}

async function handlePut(req, res, cachePath) {
    const chunks = [];
  
    req.on('data', chunk => {
        chunks.push(chunk);
    });   
    
    req.on('end', async () => {
        try {
        const imageData = Buffer.concat(chunks);
        await fs.writeFile(cachePath, imageData);
        res.writeHead(201, { 'Content-Type': 'text/plain' });
        res.end();
        } catch {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal Server Error');
        }
    });
}

async function handleDelete(res, cachePath) {
    try {
        await fs.unlink(cachePath);
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end();
    } catch {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');   
    }
}

const server = http.createServer(async (req, res) => {
    const url = req.url;
    const method = req.method;
    
    const statusCode = url.substring(1);
    
    if (!statusCode) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Bad Request');
        return;
    }
    
    const cachePath = getCachePath(statusCode);
    
    switch (method) {
        case 'GET':
            await handleGet(res, statusCode, cachePath);
            break;
        case 'PUT':
            await handlePut(req, res, cachePath);
            break;
        case 'DELETE':
            await handleDelete(res, cachePath);
            break;
        default:
            res.writeHead(405, { 'Content-Type': 'text/plain' });
            res.end('Method Not Allowed');
    }
});

(async () => {
    await ensureCacheDir();
    server.listen(options.port, options.host, () => {
        console.log(`Server listening on http://${options.host}:${options.port}`);
    });
})();