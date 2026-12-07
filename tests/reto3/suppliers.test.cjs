const {test} = require('node:test');
const assert = require('node:assert/strict');

test('la paginación respeta los límites incluso sin proveedores', async () => {
  const {supplierPage} = await import('../../frontend/reto3/models/suppliers.mjs');
  const page = (current, total) => supplierPage({items: [], page: current, pageSize: 20, total});
  assert.deepEqual([page(1, 0).previous, page(1, 0).next, page(1, 0).pages], [null, null, 1]);
  assert.deepEqual([page(2, 41).previous, page(2, 41).next, page(2, 41).pages], [1, 3, 3]);
  assert.equal(page(3, 41).next, null);
});

test('la edición usa la versión leída y sólo permite campos del proveedor', async () => {
  const {supplierValues} = await import('../../frontend/reto3/models/suppliers.mjs');
  const form = new FormData();
  Object.entries({nombre: '  Distribuidora  ', ruc: '0102030418001', email: 'a@example.ec',
    telefono: '0991234567', direccion: 'Calle sintética 42', activo: 'on', role: 'admin'}).forEach(([key, value]) => form.set(key, value));
  const created = supplierValues(form);
  assert.equal(created.nombre, 'Distribuidora');
  assert.equal(created.activo, true);
  assert.ok(!('role' in created || 'esperadoUpdatedAt' in created));
  form.delete('activo');
  const updated = supplierValues(form, {updatedAt: '2026-11-01T00:00:00.000Z'});
  assert.equal(updated.activo, false);
  assert.equal(updated.esperadoUpdatedAt, '2026-11-01T00:00:00.000Z');
});
