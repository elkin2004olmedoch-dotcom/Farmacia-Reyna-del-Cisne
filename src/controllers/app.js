import {auth} from '../models/auth.js';
import {layoutController} from './layout.js';
import {contactController} from './contact.js';
import {message} from '../views/common.js';
import {retireInstallations} from './install.js';
// Native module imports keep each screen's dependencies out of unrelated pages.
const controllers={
  home:()=>import('./catalog.js').then(module=>module.homeController()),
  catalog:()=>import('./catalog.js').then(module=>module.catalogController()),
  product:()=>import('./catalog.js').then(module=>module.productController()),
  compare:()=>import('./catalog.js').then(module=>module.compareController()),
  account:()=>import('./account.js').then(module=>module.accountController()),
  checkout:()=>import('./checkout.js').then(module=>module.checkoutController()),
  orders:()=>import('./checkout.js').then(module=>module.ordersController()),
  admin:()=>import('./admin.js').then(module=>module.adminController()),
  deliveries:()=>import('./deliveries.js').then(module=>module.deliveriesController()),
  tracking:()=>import('./deliveries.js').then(module=>module.trackingController()),
  payments:()=>import('./payments.js').then(module=>module.paymentsController()),
  'password-reset':()=>import('./password-reset.js').then(module=>module.passwordResetController()),
  'email-verification':()=>import('./email-verification.js').then(module=>module.emailVerificationController())
};
async function renderPage(page){
  try{
    if(Object.hasOwn(controllers,page))await controllers[page]();
    const controls=document.getElementById('screen-controls');
    if(controls)controls.disabled=false;
    const main=document.getElementById('contenido');
    const waitingForContent=main.inert&&location.hash==='#contenido'&&
      (document.activeElement===document.body||document.activeElement?.matches('a.skip-link'));
    main.inert=false;
    if(waitingForContent)main.focus();
    else if(page==='admin' && new URLSearchParams(location.search).has('registro')){
      main.querySelector('[data-companion-record]')?.focus();
    }
  }catch(error){message(error.message,true,true);document.querySelectorAll('[data-loading]').forEach(el=>el.textContent='No se pudieron cargar los datos. Intenta nuevamente.');}
}
async function initialize() {
  const page=document.body.dataset.page;
  if(page==='password-reset'){layoutController();await renderPage(page);return;}
  let updateSession;
  if(['home','email-verification'].includes(page)){
    document.body.dataset.sessionPending='';updateSession=layoutController();if(page==='home')contactController();void renderPage(page);
  }
  try{await auth.restore();delete document.body.dataset.sessionPending;}catch(error){if(error.status===401){auth.clear();delete document.body.dataset.sessionPending;}else message(error.message,true);}
  if(auth.isAdmin && ['checkout','orders'].includes(page)){location.replace(page==='orders'?'admin.html?tabla=pedidos':'admin.html');return;}
  if(auth.isCourier && ['checkout','orders','admin','payments'].includes(page)){location.replace('cuenta.html');return;}
  if(updateSession)updateSession();else{layoutController();contactController();}
  if(!['admin','deliveries','tracking'].includes(page) && !auth.isStaff && !document.body.hasAttribute('data-session-pending'))import('./mascota.js').then(({mascotaController})=>mascotaController()).catch(()=>{});
  if(!['home','email-verification'].includes(page))await renderPage(page);
}
void retireInstallations();
initialize();
