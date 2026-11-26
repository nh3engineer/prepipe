// Baut die eigenständige Desktop-Datei dist/PrePipe.html (alle Bibliotheken eingebettet, offline lauffähig).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
// Inline-Skripte dürfen die Zeichenfolge "</script" nicht enthalten.
const safe = (js) => js.replace(/<\/script/gi, '<\\/script');

const libs = [
  'node_modules/pdfjs-dist/build/pdf.min.js',
  'node_modules/exceljs/dist/exceljs.min.js',
  'node_modules/jspdf/dist/jspdf.umd.min.js'
].map((p) => `<script>${safe(read(p))}</script>`).join('\n');

const worker = readFileSync(new URL('node_modules/pdfjs-dist/build/pdf.worker.min.js', import.meta.url)).toString('base64');
const app = ['src/data.js', 'src/calc.js', 'src/app.js', 'src/annot.js', 'src/drive.js', 'src/export.js'].map(read).join('\n;\n');

// Ersetzungen als Funktionen, damit "$" in den Bibliotheken nicht als Platzhalter interpretiert wird.
const html = read('src/index.html')
  .replace('/*__CSS__*/', () => read('src/styles.css'))
  .replace('<!--__LIBS__-->', () => `${libs}\n<script>window.__PDF_WORKER_B64__="${worker}";</script>`)
  .replace('/*__APP__*/', () => safe(app));

mkdirSync(new URL('dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('dist/PrePipe.html', import.meta.url), html);
console.log(`dist/PrePipe.html  ${(html.length / 1048576).toFixed(2)} MB`);
