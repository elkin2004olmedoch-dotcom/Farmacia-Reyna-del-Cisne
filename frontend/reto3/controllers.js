import {auth} from '../../src/models/auth.js';
import {adminFormIssues} from '../../src/models/admin.js';
import {suppliers, supplierValues} from './models/suppliers.mjs';

const {default: Controller} = globalThis.require('@ember/controller');
const {setProperties} = globalThis.require('@ember/object');
const {getOwner} = globalThis.require('@ember/owner');
const {schedule} = globalThis.require('@ember/runloop');

function focusAfterRender(id, fallback) {
  schedule('afterRender', () => {
    const control = window.document.getElementById(id) || window.document.getElementById(fallback);
    control?.focus();
  });
}

export class AccessController extends Controller {
  enter = async event => {
    event.preventDefault();
    if (this.busy) return;
    const data = new FormData(event.currentTarget);
    setProperties(this, {busy: true, error: ''});
    try {
      const user = this.challenge ? await auth.mfaLogin(this.challenge, data.get('code')) :
        await auth.login({email: data.get('email').trim(), password: data.get('password')});
      if (user.mfaRequired) {
        setProperties(this, {challenge: user.challenge});
        return;
      }
      setProperties(this, {challenge: null});
      this.navigate(user.role === 'admin' ? 'proveedores' : 'restringido');
    } catch (error) {
      setProperties(this, {error: error.message});
    } finally {
      setProperties(this, {busy: false});
    }
  };
  restart = () => setProperties(this, {error: '', challenge: null});
  navigate(route) { getOwner(this).lookup('service:router').replaceWith(route); }
}

export class SessionController extends Controller {
  logout = async () => {
    if (this.busy) return;
    setProperties(this, {busy: true, error: ''});
    try {
      await auth.logout();
      getOwner(this).lookup('service:router').replaceWith('acceso');
    } catch (error) {
      setProperties(this, {error: error.message});
    } finally {
      setProperties(this, {busy: false});
    }
  };
}

export class SuppliersController extends SessionController {
  newRecord = () => this.openEditor(null);
  edit = record => this.openEditor(record);
  openEditor(record) {
    this.returnTo = record ? 'supplier-edit-' + record.id : 'supplier-new';
    setProperties(this, {editing: true, record, active: record?.activo ?? true, deleting: null, conflict: false, error: '', notice: ''});
    focusAfterRender('supplier-name');
  }
  restoreFocus() {
    if (this.returnTo) focusAfterRender(this.returnTo, 'supplier-new');
    this.returnTo = null;
  }
  close = () => {
    setProperties(this, {editing: false, record: null, deleting: null, conflict: false, error: ''});
    if (!this.busy) this.restoreFocus();
  };
  askRemove = record => {
    this.returnTo = 'supplier-remove-' + record.id;
    setProperties(this, {deleting: record, editing: false, error: '', notice: ''});
    focusAfterRender('supplier-cancel-removal');
  };

  // Un cambio de ruta invalida respuestas que aún pertenezcan a la sesión anterior.
  reset() {
    this.returnTo = null;
    this.generation = (this.generation || 0) + 1;
    setProperties(this, {model: null, busy: false, editing: false, record: null, deleting: null, conflict: false, error: '', notice: ''});
  }

  async run(operation) {
    if (this.busy) return;
    const generation = this.generation;
    setProperties(this, {busy: true, error: '', notice: ''});
    try {
      await operation(() => generation === this.generation);
    } catch (error) {
      if (generation === this.generation) setProperties(this, {error: error.message, conflict: error.code === 'SUPPLIER_CHANGED'});
    } finally {
      if (generation === this.generation) {
        setProperties(this, {busy: false});
        if (!this.editing && !this.deleting) this.restoreFocus();
      }
    }
  }

  load = (page = 1) => this.run(async current => {
    const model = await suppliers.list(page);
    if (current()) {
      this.close();
      setProperties(this, {model});
    }
  });
  retry = () => this.load(this.model?.page || 1);
  save = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const issues = Object.entries(adminFormIssues(form));
    if (issues.length) {
      const [field, message] = issues[0];
      form.elements.namedItem(field)?.focus();
      setProperties(this, {error: message});
      return;
    }
    const record = this.record;
    const values = supplierValues(new FormData(form), record);
    return this.mutate(() => suppliers.save(values, record), record ? 'Cambios guardados.' : 'Proveedor creado.');
  };
  remove = () => this.mutate(() => suppliers.remove(this.deleting), 'Proveedor dado de baja.');
  mutate(operation, message) {
    return this.run(async current => {
      await operation();
      if (!current()) return;
      this.close();
      setProperties(this, {notice: message});
      // La escritura ya se confirmó. Si falla el listado, se reintenta sólo la lectura.
      const model = await suppliers.list(this.model?.page || 1);
      if (current()) setProperties(this, {model});
    });
  }
}
