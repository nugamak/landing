'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Serve only the prototype and the exact assets it shares with the landing.
// Nothing else in the checkout (including root index.html) is routable.
const publicFiles = new Map();
function expose(root, names) {
  for (const name of names) publicFiles.set('/' + name, path.join(root, name));
}
expose(path.join(__dirname, 'site'), [
  'index.html', 'showcase.html', 'mobile.html', 'compare.js',
  'story.js', 'hive-env.js', 'robot.js', 'flight.css', 'journey.css',
  'vendor/three.module.min.js', 'media/bee.webm'
]);
expose(path.resolve(__dirname, '../..'), [
  'android-chrome-192x192.png', 'favicon-32x32.png', 'interactions.css',
  'headline-mesh.js', 'honey-buttons.js',
  'assets/fonts/inter-cyrillic.woff2', 'assets/fonts/inter-latin.woff2',
  'media/hive-env-mobile.mp4', 'media/hive-env.mp4',
  'media/hive-env-poster.webp', 'media/hive-env-mobile-poster.webp',
  ...Array.from({ length: 3 }, (_, i) => 'assets/phone-' + (i + 1) + '.webp'),
  ...Array.from({ length: 12 }, (_, i) => 'assets/slide-' + i + '.webp')
]);

const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2',
  '.png': 'image/png', '.webp': 'image/webp', '.webm': 'video/webm', '.mp4': 'video/mp4'
};

function serve(req, res) {
  if (!['GET', 'HEAD'].includes(req.method)) {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  const route = req.url.split('?', 1)[0];
  const file = publicFiles.get(route === '/' ? '/index.html' : route);
  if (!file) return res.writeHead(404).end();

  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return res.writeHead(404).end();
    const size = stat.size;
    const headers = {
      'Content-Type': mime[path.extname(file)],
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes'
    };
    // Browsers seek in the existing MP4s using single byte ranges.
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    let start = 0, end = size - 1;
    if (range) {
      start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
      if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
      if (start > end) {
        return res.writeHead(416, { 'Content-Range': 'bytes */' + size }).end();
      }
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
    }
    res.writeHead(range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') return res.end();
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  });
}

function start(port = 41983) {
  return http.createServer(serve).listen(port, '127.0.0.1');
}
module.exports = { start };
if (require.main === module) {
  const server = start(process.argv[2] ? Number(process.argv[2]) : undefined);
  server.on('listening', () => {
    console.log('http://127.0.0.1:' + server.address().port + '/showcase.html');
  });
}
