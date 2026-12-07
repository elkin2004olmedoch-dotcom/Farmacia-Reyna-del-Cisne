import {administration} from '../../../src/models/admin.js';
import {request} from '../../../src/models/api.js';

export function supplierPage(data) {
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  return {...data, pages, previous: data.page > 1 ? data.page - 1 : null, next: data.page < pages ? data.page + 1 : null};
}

export function supplierValues(form, record) {
  const values = {};
  for (const key of ['nombre', 'ruc', 'email', 'telefono', 'direccion']) {
    values[key] = String(form.get(key) ?? '').trim();
  }
  values.activo = form.has('activo');
  if (record) values.esperadoUpdatedAt = record.updatedAt;
  return values;
}

export const suppliers = {
  async list(page = 1) { return supplierPage(await administration.table('proveedores', page)); },
  save: (values, record) => administration.saveSupplier(values, record?.id),
  remove: record => request('/admin/proveedores/' + encodeURIComponent(record.id), {
    method: 'DELETE', body: {esperadoUpdatedAt: record.updatedAt}
  })
};
