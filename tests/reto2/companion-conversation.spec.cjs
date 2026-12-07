const {test,expect}=require('./browser-fixture.cjs');
const AxeBuilder=require('@axe-core/playwright').default;
const {randomUUID}=require('node:crypto');
test('Goti consulta el catálogo desde la mascota y olvida el contexto al cambiar de modo',async({page})=>{
 await page.goto('/catalogo.html');
 const pet=page.locator('farmacia-mascota');
 await pet.locator('#launcher').click();
 const mode=pet.getByRole('combobox',{name:'Modo'});
 await mode.selectOption('consulta');
 const ask=async text=>{
   const response=page.waitForResponse(r=>r.url().endsWith('/api/goti/consulta'));
   await pet.locator('#input').fill(text);
   await pet.getByRole('button',{name:'Enviar consulta'}).click();
   const result=await response;
   expect(result.status()).toBe(200);
   const {data}=await result.json();
   await expect(pet.locator('#messages')).toContainText(data.texto);
   return result.request().postDataJSON();
 };
 expect((await ask('¿Cuál es el horario?')).historial).toEqual([]);
 expect((await ask('¿Y el domingo?')).historial).toEqual(['horario']);
 await mode.selectOption('local');
 await mode.selectOption('consulta');
 expect((await ask('¿Tienen Eucerin Photoaging?')).historial).toEqual([]);
 expect((await ask('¿cuánto vale?')).referencia).toBe('solar');
 expect((await ask('¿tienen de 500?')).referencia).toBe('solar');
 await expect(pet.locator('#messages')).toContainText('¿Qué unidad acompaña a 500');
});
async function fixture(page){await page.goto('/cuenta.html');await page.locator('#login-email').fill('admin-browser@example.ec');await page.locator('#login-password').fill('AdminBrowser2026!');await page.locator('#login-form button[type=submit]').click();await expect(page).toHaveURL(/admin.html$/);const headers={Origin:'http://localhost:3300','X-Farmacia-Web':'1'};const r=await page.request.post('/api/productos',{headers,data:{nombre:'Gel conversación '+randomUUID().slice(0,8),precio:8,stock:15,categoria:'cuidado',descripcion:'Producto sintético para comprobar confirmaciones.',imagen:'assets/images/producto-vitaminas.jpg',alt:'Gel sintético',tipoProducto:'cuidado',ivaCategoria:'general'}});expect(r.status()).toBe(201);return {product:(await r.json()).data,headers};}
async function send(pet,text){await pet.locator('#input').fill(text);await pet.locator('#form button[type=submit]').click();}
test('zonas: selecciona la cobertura y confirma la tarifa antes de guardarla',async({page})=>{
 const {product,headers}=await fixture(page);const created=await page.request.post('/api/admin/zonas-entrega',{headers,data:{nombre:'Zona '+product.nombre,provincia:'Pichincha',canton:'Puerto Quito',tarifaCentavos:125,ivaCategoria:'general',fundamentoIva:null,activa:true}});expect(created.status()).toBe(201);const zone=(await created.json()).data;
 const pet=page.locator('farmacia-admin-companion');await pet.locator('#launcher').click();await send(pet,'actualizar');await pet.getByRole('button',{name:'Zonas y tarifas'}).click();await pet.getByLabel('Zonas de cobertura').selectOption(zone.id);await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();await pet.getByLabel('Tarifa de envío en USD').fill('1.75');await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();const before=(await (await page.request.get('/api/admin/zonas-entrega',{headers})).json()).data.find(item=>item.id===zone.id);expect(before.tarifaCentavos).toBe(125);await pet.getByRole('button',{name:'Sí, confirmar'}).click();await expect(pet.locator('#messages')).toContainText('Tarifa de zona actualizada');const after=(await (await page.request.get('/api/admin/zonas-entrega',{headers})).json()).data.find(item=>item.id===zone.id);expect(after.tarifaCentavos).toBe(175);
});
test('administrador selecciona, cancela, confirma y el cliente abierto recibe precio y promoción',async({page,browser})=>{
 const {product}=await fixture(page),errors=[];page.on('pageerror',e=>errors.push(e.message));const clientContext=await browser.newContext(),client=await clientContext.newPage();client.on('pageerror',e=>errors.push(e.message));
 try{await client.clock.install();await client.goto('/producto.html?id='+product.id);await expect(client.locator('#product-detail')).toContainText(product.nombre);await page.bringToFront();
 const pet=page.locator('farmacia-admin-companion');await pet.locator('#launcher').click();await send(pet,'actualizar algo');await pet.getByRole('button',{name:'Productos: precio y stock'}).click();await pet.getByLabel('Todos los productos disponibles').selectOption(product.id);await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();await pet.getByLabel('Precio en USD').fill('9.50');await pet.getByLabel('Stock',{exact:true}).fill('17');await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();
 expect(Number((await (await page.request.get('/api/productos/'+product.id)).json()).data.precio)).toBe(8);await pet.getByRole('button',{name:'No, cancelar'}).click();expect(Number((await (await page.request.get('/api/productos/'+product.id)).json()).data.precio)).toBe(8);
 await send(pet,`actualiza precio de "${product.nombre}" a 9.50 y stock a 17`);await pet.getByRole('button',{name:'Sí, confirmar'}).focus();await page.keyboard.press('Enter');await expect(pet.locator('#messages')).toContainText('Producto actualizado');
 await client.bringToFront();await client.clock.fastForward(30000);await expect(client.locator('#product-detail')).toContainText('9,50');await page.bringToFront();
 await send(pet,'poner en promocion');await pet.getByLabel('Todos los productos disponibles').selectOption(product.id);await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();await pet.getByLabel('Descuento (%)').fill('20');await pet.getByLabel('Válida hasta (Ecuador)').fill('2030-12-31');await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();await pet.getByRole('button',{name:'Sí, confirmar'}).click();await expect(pet.locator('#messages')).toContainText('Promoción publicada');
 await client.bringToFront();await client.clock.fastForward(30000);await expect(client.locator('.promotion-ribbon')).toContainText('20%');await expect(client.locator('#product-detail')).toContainText('7,60');expect(errors).toEqual([]);
 }finally{await clientContext.close();}
});
test('cliente busca, elige cantidad y confirma o cancela; controles accesibles sin compra automática',async({page,browser})=>{
 const {product}=await fixture(page);const context=await browser.newContext(),client=await context.newPage();
 try{await client.goto('/catalogo.html');const pet=client.locator('farmacia-mascota');await pet.locator('#launcher').click();await send(pet,'buscar '+product.nombre);await pet.getByLabel('Producto disponible').selectOption(product.id);await pet.getByLabel('Cantidad',{exact:true}).fill('2');await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();expect(await client.evaluate(()=>localStorage.getItem('farmacia-mvc-carrito'))).toBeNull();
 expect((await new AxeBuilder({page:client}).include('farmacia-mascota').withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze()).violations).toEqual([]);
 await pet.getByRole('button',{name:'No, cancelar'}).click();expect(await client.evaluate(()=>localStorage.getItem('farmacia-mvc-carrito'))).toBeNull();
 await send(pet,'buscar '+product.nombre);await pet.getByLabel('Producto disponible').selectOption(product.id);await pet.getByLabel('Cantidad',{exact:true}).fill('2');await pet.getByRole('button',{name:'Revisar antes de confirmar'}).click();await pet.getByRole('button',{name:'Sí, confirmar'}).click();await expect.poll(()=>client.evaluate(id=>JSON.parse(localStorage.getItem('farmacia-mvc-carrito')||'{}')[id],product.id)).toBe(2);expect(new URL(client.url()).pathname).toBe('/catalogo.html');
 }finally{await context.close();}
});
