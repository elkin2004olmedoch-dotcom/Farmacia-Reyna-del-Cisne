const {test,expect,apiToken}=require('./browser-fixture.cjs');
const {randomUUID}=require('node:crypto');

const product='/producto.html?id=solar';
const admin={email:'admin-browser@example.ec',password:'AdminBrowser2026!'};

// Never jump focus in these journeys. The controls must be reachable in document order.
async function reach(page,target,{back=false,limit=180}={}){
  const control=typeof target==='string'?page.locator(target).first():target;
  await expect(control).toBeVisible();
  for(let n=0;n<=limit;n++){
    if(await control.evaluate(node=>node.matches(':focus')))return n;
    if(n<limit)await page.keyboard.press(back?'Shift+Tab':'Tab');
  }
  throw Error('No se alcanzó '+control+' después de '+limit+' pasos de teclado');
}
async function activate(page,target,options){
  await reach(page,target,options);
  await page.keyboard.press('Enter');
}
async function start(page,route){
  await page.goto(route);
  if(!route.startsWith('/reto3'))await expect(page.locator('#menu-button')).toBeEnabled();
}
async function skip(page){
  await activate(page,'.skip-link');
  await expect(page.locator('#contenido')).toBeFocused();
}
async function mobile(page){await page.setViewportSize({width:375,height:850});}
async function session(page,token){
  const r=await page.request.post('/api/auth/web/exchange',{headers:{Authorization:'Bearer '+token,Origin:'http://localhost:3300','X-Farmacia-Web':'1'},data:{}});
  expect(r.status()).toBe(200);
}
async function seller(page){
  await session(page,await apiToken(page.request,admin.email,admin.password));
}
async function addOne(page){
  await start(page,product);await skip(page);await activate(page,'#detail-add-button');
  await expect(page.locator('#cart-drawer')).toBeVisible();
}
async function help(page){
  const pet=page.locator('farmacia-mascota');
  await expect(pet.locator('#launcher')).toBeVisible();
  const shortcut=page.getByRole('button',{name:'Consultar a Goti',exact:true});
  await activate(page,await shortcut.count()?shortcut:pet.locator('#launcher'),{limit:8});
  await expect(pet.locator('#input')).toBeFocused();return pet;
}

test('Niño 1 · saltar la cabecera para explorar el catálogo',async({page})=>{
  await start(page,'/catalogo.html');await skip(page);
  await page.keyboard.press('Tab');
  expect(await page.evaluate(()=>document.querySelector('main').contains(document.activeElement))).toBe(true);
});
test('Niño 2 · abrir la primera pregunta de ayuda',async({page})=>{
  await start(page,'/ayuda.html');await skip(page);
  const summary=page.locator('main summary').first();await activate(page,summary);
  await expect(summary.locator('..')).not.toHaveAttribute('open','');await page.keyboard.press('Space');
  await expect(summary.locator('..')).toHaveAttribute('open','');
});
test('Niño 3 · ampliar la foto y volver al mismo producto',async({page})=>{
  await start(page,product);await skip(page);await activate(page,'#zoom-product');
  await expect(page.locator('#image-dialog')).toBeVisible();await page.keyboard.press('Escape');
  await expect(page.locator('#zoom-product')).toBeFocused();
});
test('Niño 4 · pedir ayuda a Goti desde el catálogo',async({page})=>{
  await start(page,'/catalogo.html');const pet=await help(page);
  await page.keyboard.insertText('¿Tienen Eucerim?');await page.keyboard.press('Enter');
  await expect(pet.locator('.companion-card').first()).toContainText('Eucerin');
});
test('Niño 5 · elegir Productos en el menú del teléfono',async({page})=>{
  await mobile(page);await start(page,'/index.html');await activate(page,'#menu-button');
  await expect(page.locator('#mobile-nav a').first()).toBeFocused();
  await activate(page,'#mobile-nav a[href="catalogo.html"]');await expect(page).toHaveURL(/catalogo.html/);
});
test('Adolescente 1 · elegir una sugerencia con flecha y Enter',async({page})=>{
  await start(page,'/catalogo.html');await skip(page);await reach(page,'#catalog-search');
  await page.keyboard.insertText('Eucerin');await expect(page.locator('[role=option]:visible').first()).toBeVisible();
  await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await expect(page).toHaveURL(/producto.html\?id=/);
});
test('Adolescente 2 · volver del buscador móvil con Escape',async({page})=>{
  await mobile(page);await start(page,'/index.html');await activate(page,'#search-toggle');
  await expect(page.locator('#global-search')).toBeFocused();await page.keyboard.press('Escape');
  await expect(page.locator('#search-toggle')).toBeFocused();
});
test('Adolescente 3 · cambiar la categoría del catálogo',async({page})=>{
  await start(page,'/catalogo.html');await skip(page);await reach(page,'#catalog-category');
  const old=await page.locator('#catalog-category').inputValue();await page.keyboard.press('ArrowDown');
  await expect(page.locator('#catalog-category')).not.toHaveValue(old);await expect(page).toHaveURL(/category=/);
});
test('Adolescente 4 · comparar una selección con Espacio',async({page})=>{
  await start(page,'/comparar.html');await skip(page);
  const pick=page.locator('#compare-picks [data-pick]').first();await reach(page,pick);
  const old=await pick.isChecked();await page.keyboard.press('Space');await expect(pick).toBeChecked({checked:!old});await expect(pick).toBeFocused();
});
test('Adolescente 5 · sumar una unidad en la ficha',async({page})=>{
  await start(page,product);await skip(page);await activate(page,'#product-detail [data-quantity]:last-of-type');
  await expect(page.locator('#detail-quantity')).toHaveValue('2');
});
test('Adulta 1 · añadir al carrito y comprobar el producto',async({page})=>{
  await addOne(page);await expect(page.locator('#cart-drawer [data-drawer-item=solar]')).toContainText('Eucerin');
  await expect(page.locator('#cart-drawer [data-cart-close]').first()).toBeFocused();
});
test('Adulta 2 · modificar las unidades en el carrito',async({page})=>{
  await addOne(page);await activate(page,'[data-drawer-plus=solar]');
  await expect(page.locator('#cart-drawer-count')).toContainText('2');await expect(page.locator('[data-drawer-plus=solar]')).toBeFocused();
});
test('Adulta 3 · pedir registro e identificar el primer campo',async({page})=>{
  await start(page,'/cuenta.html');await skip(page);await activate(page,'#show-register');
  await expect(page.locator('#register-nombre')).toBeFocused();
});
test('Adulta 4 · buscar un producto en el kárdex',async({page})=>{
  await seller(page);await start(page,'/admin.html?tabla=kardex');await skip(page);
  const search=page.getByLabel('Buscar producto en el kárdex',{exact:true});await reach(page,search);
  await page.keyboard.insertText('Eucerin');await expect(page.locator('#kardex-producto')).toHaveValue('solar');await expect(page.locator('#kardex-resumen')).toContainText('Stock');
});
test('Adulta 5 · revisar las condiciones y confirmar una compra para retiro',async({page})=>{
  await start(page,'/ayuda.html');await skip(page);
  const s=page.getByText('¿Cómo pago y recibo mi pedido?',{exact:true});await activate(page,s);
  await expect(s.locator('..')).toContainText(/retirar en tienda/i);await expect(s.locator('..')).toHaveAttribute('open','');
  const registered=await page.request.post('/api/auth/register',{data:{
    nombre:'Cliente de prueba',email:'teclado-'+randomUUID()+'@example.ec',
    telefono:'0991234567',cedula:'0102030400',password:'CompraTeclado2026!'
  }});
  expect(registered.status()).toBe(201);
  await session(page,(await registered.json()).data.token);
  await addOne(page);
  // Simula una conexión lenta sin alterar la respuesta real ni la base de datos.
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/api/pagos/checkout-configuracion',async route=>{await gate;await route.continue();});
  try{
    await activate(page,'#cart-drawer a[href="checkout.html"]');await expect(page).toHaveURL(/checkout\.html$/);
    await expect(page.locator('#contenido')).toHaveAttribute('inert','');
    await activate(page,'a.skip-link');await expect(page).toHaveURL(/#contenido$/);
  }finally{release();}
  await expect(page.locator('#contenido')).toBeFocused();
  await activate(page,'#checkout-next');await reach(page,'#checkout-document');
  await page.keyboard.press('ControlOrMeta+a');await page.keyboard.insertText('0102030400');
  await expect(page.locator('#checkout-pickup')).toBeChecked();
  const selected=page.locator('[name=paymentPreference]:checked');
  await reach(page,selected);
  await page.keyboard.press(await selected.inputValue()==='card'?'ArrowDown':'ArrowUp');
  await expect(page.locator('[name=paymentPreference][value=transfer]')).toBeChecked();
  await reach(page,'#checkout-terms');await page.keyboard.press('Space');
  await activate(page,page.getByRole('button',{name:'Confirmar pedido',exact:true}));
  await expect(page.locator('#order-confirmation')).toContainText('Tu pedido quedó registrado');
});
test('Experto 1 · entrar directamente al contenido de Ember',async({page})=>{
  await start(page,'/reto3.html');await expect(page).toHaveURL(/#\/acceso$/);await page.keyboard.press('Tab');
  await expect(page.getByRole('link',{name:'Saltar al contenido'})).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('#reto3')).toBeFocused();
  await expect(page).toHaveURL(/#\/acceso$/);
});
test('Experto 2 · abrir el formulario Ember con foco en Nombre',async({page})=>{
  await seller(page);await start(page,'/reto3.html#/proveedores');await activate(page,page.getByRole('button',{name:'Nuevo proveedor'}));
  await expect(page.getByLabel('Nombre',{exact:true})).toBeFocused();
});
test('Experto 3 · cancelar el formulario Ember y recuperar el disparador',async({page})=>{
  await seller(page);await start(page,'/reto3.html#/proveedores');const b=page.getByRole('button',{name:'Nuevo proveedor'});
  await activate(page,b);await activate(page,page.getByRole('button',{name:'Cancelar'}));await expect(b).toBeFocused();
  await activate(page,b);
  for(const [field,value] of Object.entries({Nombre:'Distribuidora Teclado',RUC:'0102030418001',Correo:'teclado@example.ec',Teléfono:'0991234567',Dirección:'Calle de prueba 123'})){
    await reach(page,page.getByLabel(field,{exact:true}));await page.keyboard.insertText(value);
  }
  await activate(page,page.getByRole('button',{name:'Guardar'}));await expect(b).toBeFocused();
  for(const label of ['Editar','Dar de baja']){
    const trigger=page.getByRole('button',{name:label,exact:true}).first();
    await activate(page,trigger);
    const cancel=page.getByRole('button',{name:'Cancelar'});
    await expect(label==='Editar'?page.getByLabel('Nombre',{exact:true}):cancel).toBeFocused();
    await activate(page,cancel);await expect(trigger).toBeFocused();
  }
});
test('Experto 4 · recorrer el carrito modal en ambos sentidos',async({page})=>{
  await addOne(page);for(const key of ['Shift+Tab','Shift+Tab','Tab','Tab','Tab']){
    await page.keyboard.press(key);
    expect(await page.evaluate(()=>document.activeElement===document.body||document.querySelector('#cart-drawer').contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press('Escape');await expect(page.locator('#detail-add-button')).toBeFocused();
});
test('Experto 5 · cambiar entre acciones y cambios de tablas',async({page})=>{
  await seller(page);await start(page,'/admin.html?tabla=auditoria');await skip(page);
  const view=page.getByLabel('Ver historial de');await reach(page,view);await page.keyboard.press('End');
  await expect(page.getByRole('columnheader',{name:'Tabla',exact:true})).toBeVisible();await expect(view).toBeFocused();
});
test('Mayor 1 · consultar ayuda en pantalla estrecha con texto ampliado',async({page})=>{
  await page.setViewportSize({width:320,height:720});await start(page,'/ayuda.html');await page.evaluate(()=>{document.documentElement.style.fontSize='125%';});
  await skip(page);const s=page.locator('main summary').first();await activate(page,s);
  await expect(s).toBeFocused();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('Mayor 2 · cerrar Goti y volver al acceso que lo abrió',async({page})=>{
  await start(page,'/ayuda.html');const pet=await help(page);await page.keyboard.press('Escape');
  await expect(pet.locator('#panel')).toBeHidden();await expect(page.getByRole('button',{name:'Consultar a Goti',exact:true})).toBeFocused();
});
test('Mayor 3 · volver del segundo campo al primero con Shift+Tab',async({page})=>{
  await start(page,'/cuenta.html');await skip(page);await reach(page,'#login-email');
  await page.keyboard.press('Tab');await expect(page.locator('#login-password')).toBeFocused();await page.keyboard.press('Shift+Tab');await expect(page.locator('#login-email')).toBeFocused();
});
test('Mayor 4 · cancelar el menú sin perder el foco',async({page})=>{
  await mobile(page);await start(page,'/catalogo.html');await activate(page,'#menu-button');await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-nav')).toBeHidden();await expect(page.locator('#menu-button')).toBeFocused();
});
test('Mayor 5 · identificar un dato obligatorio al iniciar sesión',async({page})=>{
  await start(page,'/cuenta.html');await skip(page);await activate(page,'#login-form [type=submit]');
  await expect(page.locator('#login-email')).toBeFocused();await expect(page.locator('#login-email')).toHaveAttribute('aria-invalid','true');
});
