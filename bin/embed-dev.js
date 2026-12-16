// Serves project-embeds/*.html as plain scripts, so a Webflow site can load an
// embed from localhost while it is being worked on (no re-pasting; just refresh).
//
//   npm run dev:embeds
//   <script src="http://localhost:3001/locator-embed.js"></script>
//
// The file is read on every request. Before launch, replace the tag in Webflow
// with the contents of the embed file.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const PORT = 3001;
const DIR = fileURLToPath(new URL('../project-embeds/', import.meta.url));

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, `http://localhost:${PORT}`);
  const send = (status, type, body) => {
    res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store' });
    res.end(body);
  };
  try {
    if (pathname === '/') {
      const files = (await readdir(DIR)).filter((file) => file.endsWith('.html'));
      const tags = files.map(
        (file) => `<script src="http://localhost:${PORT}/${file.replace('.html', '.js')}"></script>`
      );
      return send(200, 'text/plain', `Embed dev server is running.\n\n${tags.join('\n')}\n`);
    }
    const name = pathname.match(/^\/([\w-]+)\.js$/)?.[1];
    if (!name) return send(404, 'text/plain', 'Not found');
    const html = await readFile(`${DIR}${name}.html`, 'utf8');
    // Join the inline scripts, leaving out the surrounding HTML
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    console.log(`${new Date().toLocaleTimeString()}  ${name}.js  ${req.headers.referer || ''}`);
    send(200, 'text/javascript', `console.info('[embed-dev] ${name} loaded from localhost');\n${scripts.join('\n')}`);
  } catch (error) {
    send(error.code === 'ENOENT' ? 404 : 500, 'text/plain', error.message);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
