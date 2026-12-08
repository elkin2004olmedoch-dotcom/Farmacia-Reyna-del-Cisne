const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const {precompile} = require('ember-source/dist/ember-template-compiler.js');

function build() {
  const src = path.resolve(__dirname, '../../src');
  const out = path.join(src, 'assets/reto3');
  const ember = path.dirname(require.resolve('ember-source/package.json'));
  const templates = path.join(__dirname, 'templates');
  const definitions = {};
  for (const relative of fs.readdirSync(templates, {recursive: true}).filter(file => file.endsWith('.hbs')).sort()) {
    const name = relative.replaceAll(path.sep, '/').slice(0, -4);
    definitions[name] = JSON.parse(precompile(fs.readFileSync(path.join(templates, relative), 'utf8'), {moduleName: name}));
  }
  fs.mkdirSync(out, {recursive: true});
  fs.copyFileSync(path.resolve(__dirname, '../config.js'), path.join(src, 'config.js'));
  const runtime = fs.readFileSync(path.join(ember, 'dist/ember.prod.js'), 'utf8');
  fs.writeFileSync(path.join(out, 'ember.js'), esbuild.transformSync(runtime, {minify: true, legalComments: 'inline'}).code);
  fs.copyFileSync(path.join(ember, 'LICENSE'), path.join(out, 'LICENSE.txt'));
  esbuild.buildSync({entryPoints: [path.join(__dirname, 'app.js')], outfile: path.join(out, 'proveedores.js'),
    bundle: true, minify: true, target: 'es2022', define: {TEMPLATES: JSON.stringify(definitions)}});
  fs.copyFileSync(path.join(__dirname, 'styles.css'), path.join(out, 'proveedores.css'));
  fs.copyFileSync(path.join(__dirname, 'index.html'), path.join(src, 'reto3.html'));
}

if (require.main === module) build();
module.exports = {build};
