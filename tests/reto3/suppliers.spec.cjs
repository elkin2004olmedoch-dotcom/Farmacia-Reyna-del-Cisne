const {test, expect, apiToken} = require('../reto2/browser-fixture.cjs');
const {TOTP} = require('otpauth');
const {default: AxeBuilder} = require('@axe-core/playwright');
const admin = {email: 'admin-browser@example.ec', password: 'AdminBrowser2026!'};
const url = '/reto3.html#/proveedores';

async function login(page, {email, password}) {
  await page.getByLabel('Correo o usuario').fill(email);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', {name: 'Ingresar'}).click();
}

test('administra proveedores, conserva cambios y aplica la baja lógica', async ({page}, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await expect(page.getByRole('heading', {name: 'Acceso a proveedores'})).toBeVisible();
  await login(page, admin);
  await page.getByRole('button', {name: 'Nuevo proveedor'}).click();
  for (const [label, value] of Object.entries({
    Nombre: 'Distribuidora Académica', RUC: '0102030418001', Correo: 'proveedor@example.ec',
    Teléfono: '0991234567', Dirección: 'Calle Sintética 123 frente al parque'
  })) await page.getByLabel(label, {exact: true}).fill(value);
  await page.getByRole('button', {name: 'Guardar'}).click();
  await expect(page.getByRole('status')).toHaveText('Proveedor creado.');
  const row = page.getByRole('article').filter({hasText: 'Distribuidora Académica'});
  await row.getByRole('button', {name: 'Editar'}).click();
  await page.getByLabel('Nombre', {exact: true}).fill('Distribuidora Académica Editada');
  await page.getByRole('button', {name: 'Guardar'}).click();
  await expect(page.getByRole('status')).toHaveText('Cambios guardados.');
  await page.reload();
  await expect(row.getByRole('heading')).toHaveText('Distribuidora Académica Editada');
  await page.screenshot({path: testInfo.outputPath('proveedores.png'), fullPage: true});
  await row.getByRole('button', {name: 'Dar de baja'}).click();
  await page.getByRole('button', {name: 'Confirmar baja'}).click();
  await expect(row.getByText('Inactivo', {exact: true})).toBeVisible();
  const listing = await page.request.get('/api/admin/proveedores');
  const stored = (await listing.json()).data.items.find(item => item.ruc === '0102030418001');
  expect(stored).toMatchObject({nombre: 'Distribuidora Académica Editada', activo: false});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze()).violations).toEqual([]);
  await page.getByRole('button', {name: 'Cerrar sesión'}).click();
  await expect(page.getByRole('heading', {name: 'Acceso a proveedores'})).toBeVisible();
  await page.goto(url);
  await expect(page.getByRole('button', {name: 'Ingresar'})).toBeVisible();
  expect(errors).toEqual([]);
});

test('el cliente autenticado no puede abrir la ruta administrativa', async ({page, request}) => {
  const user = {email: 'cliente-reto3@example.ec', password: 'ClienteReto2026!'};
  const registration = await request.post('/api/auth/register', {data: {...user, nombre: 'Cliente Sintético', telefono: '0991234567', cedula: '0102030400'}});
  expect(registration.status()).toBe(201);
  await page.goto(url);
  await login(page, user);
  await expect(page.getByRole('heading', {name: 'Acceso restringido'})).toBeVisible();
  await page.goto(url);
  await expect(page.getByRole('heading', {name: 'Acceso restringido'})).toBeVisible();
  expect((await page.request.get('/api/admin/proveedores')).status()).toBe(403);
});

test('administrador con segundo factor regresa a proveedores', async ({page, request}) => {
  const token = await apiToken(request, admin.email, admin.password);
  const headers = {Authorization: 'Bearer ' + token};
  const setup = await request.post('/api/auth/mfa/setup', {headers, data: {password: admin.password}});
  expect(setup.status()).toBe(200);
  const otp = new TOTP({secret: (await setup.json()).data.secret});
  const enabled = await request.post('/api/auth/mfa/enable', {headers, data: {code: otp.generate()}});
  expect(enabled.status()).toBe(200);
  const recovery = (await enabled.json()).data.recoveryCodes[0];
  await page.goto(url);
  await login(page, admin);
  await page.getByLabel('Código de verificación o recuperación').fill(recovery);
  await page.getByRole('button', {name: 'Ingresar'}).click();
  await expect(page.getByRole('heading', {name: 'Proveedores', exact: true})).toBeVisible();
  await expect(page).toHaveURL(/#\/proveedores$/);
});

test('recupera un fallo de lectura y conserva la edición confirmada en otra sesión', async ({page, request}) => {
  const headers = {Authorization: 'Bearer ' + await apiToken(request, admin.email, admin.password)};
  const values = {nombre: 'Proveedor Original', ruc: '0102030418001', email: 'proveedor@example.ec',
    telefono: '0991234567', direccion: 'Calle Sintética 123 frente al parque', activo: true};
  const created = await request.post('/api/admin/proveedores', {headers, data: values});
  expect(created.status()).toBe(201);
  const supplier = (await created.json()).data;
  await page.route('**/api/admin/proveedores?*', route => route.abort(), {times: 1});
  await page.goto(url);
  await login(page, admin);
  await expect(page.getByRole('alert')).toContainText('conectar');
  await page.getByRole('button', {name: 'Actualizar listado'}).click();
  await page.getByRole('button', {name: 'Editar'}).click();
  const concurrent = await request.put('/api/admin/proveedores/' + supplier.id, {headers,
    data: {...values, nombre: 'Proveedor Actualizado', esperadoUpdatedAt: supplier.updatedAt}});
  expect(concurrent.status()).toBe(200);
  await page.getByLabel('Nombre', {exact: true}).fill('Edición Anterior');
  await page.getByRole('button', {name: 'Guardar'}).click();
  await expect(page.getByRole('alert')).toContainText('proveedor cambió');
  await page.getByRole('button', {name: 'Volver al listado actualizado'}).click();
  await expect(page.getByRole('heading', {name: 'Proveedor Actualizado'})).toBeVisible();
});
