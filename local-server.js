const http = require('http');
const os = require('os');
const handleRequest = require('./lib/handler');

const START_PORT = Number(process.env.PORT) || 8080;

function getLanIPs() {
    const nets = os.networkInterfaces();
    const ips = [];
    for (const [name, list] of Object.entries(nets)) {
        for (const info of list || []) {
            if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
                ips.push({ name, address: info.address });
            }
        }
    }
    return ips;
}

const server = http.createServer((req, res) => {
    Promise.resolve(handleRequest(req, res)).catch((err) => {
        console.error(err);
        if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        res.end('Internal Server Error');
    });
});

function startListening(port) {
    server.once('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            startListening(port + 1);
        } else {
            console.error(err);
            process.exit(1);
        }
    });

    server.listen(port, '0.0.0.0', () => {
        const lanIPs = getLanIPs();
        console.log('====================================================');
        console.log(' ABDULLAH KHAN Protected Server Running (Admin Auth)');
        console.log('====================================================');
        console.log(` Localhost (This PC):  http://localhost:${port}/`);
        lanIPs.forEach(({ name, address }) => {
            console.log(` Wi-Fi / LAN (${name}): http://${address}:${port}/`);
        });
        if (lanIPs.length) {
            const ip = lanIPs[0].address;
            console.log('\n Protected Page Links (login required):');
            console.log(`  Portal:      http://${ip}:${port}/index.html`);
            console.log(`  Quotation:   http://${ip}:${port}/quotation.html`);
            console.log(`  Bill:        http://${ip}:${port}/bill.html`);
            console.log(`  Particulars: http://${ip}:${port}/particulars.html`);
        }
        console.log('\nPress Ctrl+C to stop the server.');
    });
}

startListening(START_PORT);
