// Bundle the upstream TypeScript modules and Box2D into one file for both Pages and file://.
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const root = 'node_modules/box2d-wasm/dist/umd/Box2D.simd';
const modules = new Map();
function compile(id) {
  if (modules.has(id) || id === 'box2d-wasm') return;
  const code = ts.transpileModule(read('src/' + id + '.ts'), {
    compilerOptions: {
      experimentalDecorators: true, target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.CommonJS, esModuleInterop: true,
    }
  }).outputText;
  modules.set(id, '');
  const output = code.replace(/require\("([^"]+)"\)/g, (_, spec) => {
    const key = spec.startsWith('.') ? path.posix.join(path.posix.dirname(id), spec) : spec;
    compile(key);
    return 'load(' + JSON.stringify(key) + ')';
  });
  modules.set(id, JSON.stringify(id) + ': function(exports,load){\n' + output + '\n}');
}
compile('roulette');
const runtime = [
  'const engine = (() => {',
  read(root + '.js'),
  'const binary=Uint8Array.from(atob("' + readFileSync(root+'.wasm').toString('base64') + '"), c=>c.charCodeAt(0));',
  'const factories={' + [...modules.values()].join(',\n') + '};',
  'const cache = new Map([["box2d-wasm", () => Box2D({wasmBinary:binary})]]);',
  'function load(key){ if(!cache.has(key)){const exports={};cache.set(key,exports);factories[key](exports,load)} return cache.get(key) }',
  'return { Roulette:load("roulette").Roulette, options:load("options").default };',
  '})();'
].join('\n');
const js = [runtime,read('ui/desktop.js')].join('\n');
if (/<\/script/i.test(js)) throw Error('Unexpected HTML in script');
const html = read('ui/layout.html')
  .replace('{{CSS}}', () => read('ui/layout.css'))
  .replace('{{JS}}', () => js)
  .replace('{{LICENSE}}', () => read('LICENSE') + '\nbox2d-wasm 7.0.0\n' + read('LICENSE.box2d-wasm.txt'));
writeFileSync('index.html', html);
console.log('Generated index.html from '+modules.size+' modules.');
