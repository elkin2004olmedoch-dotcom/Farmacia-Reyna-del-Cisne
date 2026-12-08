const {test,expect}=require('./browser-fixture.cjs');
test('Goti consulta las existencias de la ficha abierta y enlaza la ubicación',async({page})=>{
  await page.goto('/producto.html?id=solar');
  const {data:product}=await (await page.request.get('/api/productos/solar')).json();
  const goti=page.locator('farmacia-mascota');
  await goti.locator('#launcher').click();
  const input=goti.locator('#input');
  await input.fill('Eucerin pa q sirve?');
  await input.press('Enter');
  await expect(goti.getByRole('log')).toContainText('proteger la piel del rostro del sol');
  await expect(goti.locator('#form [type=submit]')).toBeEnabled();
  await input.fill('¿Cuántas unidades hay?');
  await input.press('Enter');
  await expect(goti.getByRole('log')).toContainText(product.stock+' '+(product.stock===1?'unidad disponible.':'unidades disponibles.'));
  await expect(goti.locator('.companion-card').first()).toContainText(product.nombre);
  await expect(goti.locator('#form [type=submit]')).toBeEnabled();
  await input.fill('¿Dónde está la tienda?');
  await input.press('Enter');
  await expect(goti.getByRole('log')).toContainText('Puerto Quito');
  await expect(goti.getByRole('link',{name:'Ver ubicación'})).toHaveAttribute('href','index.html#ubicacion');
});
test('Goti responde a una pregunta coloquial en la tienda y conserva las órdenes locales',async({page})=>{
  await page.goto('/catalogo.html');
  const goti=page.locator('farmacia-mascota');
  await goti.locator('#launcher').click();
  await expect(goti.getByRole('combobox',{name:'Modo',exact:true})).toHaveCount(0);
  await expect(goti.locator('#panel')).not.toContainText(/Gemini|Google/i);
  await goti.locator('#input').fill('bro, ¿hasta qué hora atienden?');
  await goti.locator('#input').press('Enter');
  await expect(goti.getByRole('log')).toContainText('19:00');
  await goti.locator('#input').fill('¿Tienen Eucerim?');await goti.locator('#input').press('Enter');
  await expect(goti.locator('.companion-card').first()).toContainText('Eucerin');
  await goti.locator('#input').fill('Cuéntame un chiste');await goti.locator('#input').press('Enter');
  await expect(goti.getByRole('log')).toContainText('fuera de mis límites');
  await goti.locator('#input').fill('hola');await goti.locator('#input').press('Enter');
  await expect(goti.getByRole('log')).toContainText('Puedo guiarte');
  for(const [question,expected] of [['Gracias, pana','Con gusto'],['¿Atienden y hacen entregas a domicilio?','hacemos entregas'],['¿Y el domingo?','domingo queda fuera']]){
    await goti.locator('#input').fill(question);await goti.locator('#input').press('Enter');
    await expect(goti.getByRole('log')).toContainText(expected);
  }
});

test('prepara dos unidades, permite cancelar y añade sólo una vez al confirmar',async({page})=>{
  await page.goto('/catalogo.html');
  const goti=page.locator('farmacia-mascota');
  await goti.locator('#launcher').click();
  async function ask(text){await goti.locator('#input').fill(text);await goti.locator('#input').press('Enter');}
  await ask('ponme dos Eucerin al carrito porfa');
  const confirm=goti.getByRole('button',{name:'Sí, confirmar'});
  await expect(confirm).toBeVisible();
  await expect(goti.locator('.companion-card').last()).toContainText('Eucerin');
  await goti.getByRole('button',{name:'No, cancelar'}).click();
  await ask('mi carrito');await expect(goti.getByRole('log')).toContainText('Tu carrito está vacío');
  await ask('agrégame dos de ese');await expect(confirm).toBeVisible();await confirm.click();
  await expect(goti.getByRole('log')).toContainText(/Añadido: 2 × .*Eucerin/i);
  await expect(page.locator('#cart-drawer')).toBeVisible();await page.keyboard.press('Escape');
  await ask('confirmar');await expect(goti.getByRole('log')).toContainText('No hay acciones pendientes');
  await page.reload();await expect(page.getByRole('button',{name:'Carrito, 2 unidades',exact:true}).first()).toBeVisible();
});
