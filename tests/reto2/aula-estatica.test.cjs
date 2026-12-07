const test=require('node:test');
const assert=require('node:assert/strict');
const request=require('supertest');
const createApp=require('../../backend/app.cjs');

test('el aula sirve el Reto 1 desde sus archivos públicos y mantiene las rutas MVC separadas',async()=>{
  const settings={production:false,origins:['http://localhost:3000'],jwtSecret:'synthetic-archive-key-local-test'.repeat(2)};
  const aula=request(createApp({...settings,classroom:true}));
  await aula.get('/reto1/').expect(302).expect('Location','/reto1/index.html');
  const home=await aula.get('/reto1/index.html').expect(200);
  assert.match(home.text,/assets\/styles\.css/);
  await aula.get('/reto1/data/productos.json').expect(200).expect('Content-Type',/json/);
  await aula.get('/reto1/js/repo.js').expect(200);
  await aula.get('/reto1/package.json').expect(404);
  await request(createApp(settings)).get('/reto1/index.html').expect(404);
});
