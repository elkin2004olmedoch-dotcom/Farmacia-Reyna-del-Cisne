import {auth, sessionSignalKey} from '../../src/models/auth.js';
import {events} from '../../src/models/events.js';
import {AccessController, SessionController, SuppliersController} from './controllers.js';
import {suppliers} from './models/suppliers.mjs';

const {default: Application} = globalThis.require('@ember/application');
const {default: Router} = globalThis.require('@ember/routing/router');
const {default: Route} = globalThis.require('@ember/routing/route');
const {setProperties} = globalThis.require('@ember/object');
const {getOwner} = globalThis.require('@ember/owner');
const {createTemplateFactory} = globalThis.require('@ember/template-factory');
const {setComponentTemplate} = globalThis.require('@ember/component');
const {default: templateOnly} = globalThis.require('@ember/component/template-only');

class PharmacyRouter extends Router { location = 'hash'; }
PharmacyRouter.map(function () {
  this.route('acceso');
  this.route('restringido');
  this.route('proveedores');
});

class IndexRoute extends Route {
  beforeModel() { getOwner(this).lookup('service:router').replaceWith('proveedores'); }
}
class AccessRoute extends Route {
  resetController(controller, exiting) { if (exiting) controller.restart(); }
}
class SuppliersRoute extends Route {
  async beforeModel() {
    const router = getOwner(this).lookup('service:router');
    try {
      const user = await auth.restore();
      if (user?.role !== 'admin') router.replaceWith('restringido');
    } catch (error) {
      if (error.status !== 401) setProperties(this.controllerFor('acceso'), {error: error.message});
      router.replaceWith('acceso');
    }
  }
  async model() {
    try { return {page: await suppliers.list()}; }
    catch (error) { return {error: error.message}; }
  }
  setupController(controller, result) {
    controller.reset();
    setProperties(controller, {model: result.page, error: result.error || ''});
  }
  resetController(controller, exiting) { if (exiting) controller.reset(); }
}

class PharmacyApp extends Application {}
PharmacyApp.initializer({
  name: 'proveedores',
  initialize(app) {
    app.register('router:main', PharmacyRouter);
    app.register('route:index', IndexRoute);
    app.register('route:acceso', AccessRoute);
    app.register('route:proveedores', SuppliersRoute);
    app.register('controller:acceso', AccessController);
    app.register('controller:restringido', SessionController);
    app.register('controller:proveedores', SuppliersController);
    for (const [name, definition] of Object.entries(TEMPLATES)) {
      const template = createTemplateFactory(definition);
      if (name.startsWith('components/')) {
        app.register('component:' + name.slice(11), setComponentTemplate(template, templateOnly()));
      } else {
        app.register('template:' + name, template);
      }
    }
  }
});

PharmacyApp.instanceInitializer({
  name: 'sesion-web',
  initialize(instance) {
    const router = instance.lookup('service:router');
    window.document.getElementById('skip-content').addEventListener('click', event => {
      event.preventDefault();
      window.document.getElementById('reto3').focus();
    });
    events.addEventListener('session:expired', () => {
      auth.clear();
      if (router.currentRouteName === 'proveedores') router.replaceWith('acceso');
    });
    window.addEventListener('storage', event => {
      if (event.key === sessionSignalKey) window.location.reload();
    });
    window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
  }
});
// Todas las rutas, plantillas y componentes se registran arriba de forma explícita.
PharmacyApp.create({rootElement: '#reto3', Resolver: {create: () => null}});
