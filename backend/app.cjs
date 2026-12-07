const express=require('express');
const cors=require('cors');
const helmet=require('helmet');
const path=require('node:path');
const {rateLimit}=require('express-rate-limit');
const {AppError,errorHandler}=require('./middleware/errors.cjs');
module.exports=function createApp(settings=require('./config.cjs')()) {
  const app=express();app.disable('x-powered-by');
  if(settings.production && process.env.RENDER==='true')app.set('trust proxy',1);
  const cloudImages=require('./models/cloudimages.cjs');
  const imageOrigins=cloudImages.isCloudStorage()?[new URL(cloudImages.getPublicImageUrl('assets/uploads/00000000-0000-4000-8000-000000000000.webp')).origin]:[];
  app.use(require('./middleware/logger.cjs'));
  app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'"],imgSrc:["'self'",'data:','https://tile.openstreetmap.org',...imageOrigins],connectSrc:["'self'",...settings.origins],frameSrc:['https://www.google.com','https://www.openstreetmap.org'],objectSrc:["'none'"],baseUri:["'self'"],formAction:["'self'"],upgradeInsecureRequests:settings.production?[]:null}},strictTransportSecurity:settings.production?undefined:false}));
  app.use((req,res,next)=>{res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(self)');next();});
  // PayPhone validates the storefront origin; the URL and order query remain private.
  app.get(['/pagos.html','/entregas.html'],(req,res,next)=>{res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');next();});
  app.use('/api',(req,res,next)=>{res.setHeader('Cache-Control','no-store');next();},cors({origin(origin,callback){if(!origin || settings.origins.includes(origin))return callback(null,true);callback(new AppError(403,'CORS_FORBIDDEN','Origen no autorizado.'));},credentials:false,methods:['GET','POST','PUT','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization','X-Farmacia-Web']}));
  // Readiness has its own per-IP budget, independent of commercial traffic.
  app.get('/api/salud',rateLimit({windowMs:60*1000,limit:60,standardHeaders:'draft-8',legacyHeaders:false,handler:(req,res,next)=>next(new AppError(429,'HEALTH_RATE_LIMIT','Espera antes de comprobar la disponibilidad.'))}),require('./controllers/salud.cjs'));
  const apiLimit=process.env.NODE_ENV==='test' && !settings.production && Number.isInteger(settings.testApiLimit) && settings.testApiLimit>0?settings.testApiLimit:300;
  app.use('/api',rateLimit({windowMs:60*1000,limit:apiLimit,standardHeaders:'draft-8',legacyHeaders:false,handler:(req,res,next)=>next(new AppError(429,'RATE_LIMIT','Demasiadas solicitudes. Espera un minuto.'))}));
  app.locals.frontendRoot=settings.frontendRoot || path.join(__dirname,'../src');
  const {authenticate,roles}=require('./middleware/auth.cjs');
  app.post('/api/admin/imagenes',authenticate(settings),roles('admin'),rateLimit({windowMs:60*1000,limit:10,standardHeaders:'draft-8',legacyHeaders:false,handler:(req,res,next)=>next(new AppError(429,'IMAGE_RATE_LIMIT','Espera un minuto antes de subir más imágenes.'))}),express.json({limit:'3mb',strict:true}),require('./middleware/imagevalidation.cjs').imageValidation,require('./controllers/imagenes.cjs'));
  app.use('/api',require('./routes/sri.cjs')(settings));
  app.use('/api',express.json({limit:'32kb',strict:true}));
  app.post('/api/goti/consulta',rateLimit({windowMs:60000,limit:10,standardHeaders:'draft-8',legacyHeaders:false,handler:(req,res,next)=>next(new AppError(429,'GOTI_LIMIT','Espera un minuto para hacer otra consulta.'))}),require('./controllers/consulta-goti.cjs').createConsultation());
  app.use('/api',require('./routes/index.cjs')(settings));
  app.use('/api',require('./routes/entregas.cjs')(settings));
  app.use('/api',require('./routes/pagos.cjs')(settings));
  app.use('/api',(req,res,next)=>next(new AppError(404,'NOT_FOUND','La ruta solicitada no existe.')));
  // Solo las fotos públicas se comparten entre orígenes; API y documentos conservan CORP.
  app.use('/assets/uploads',helmet.crossOriginResourcePolicy({policy:'cross-origin'}));
  if(process.env.NODE_ENV==='test' && process.env.UPLOAD_DIR)app.use('/assets/uploads',express.static(require('./middleware/imagevalidation.cjs').uploadsDirectory(app.locals.frontendRoot),{dotfiles:'deny',maxAge:0}));
  if(cloudImages.isCloudStorage())app.get('/assets/uploads/:name',(req,res,next)=>{
    const url=cloudImages.getPublicImageUrl('assets/uploads/'+req.params.name);
    if(!url)return next(new AppError(404,'NOT_FOUND','La imagen solicitada no existe.'));
    res.setHeader('Cache-Control','public, max-age=86400');res.redirect(302,url);
  });
  app.get('/confirmar-correo',(req,res)=>{res.setHeader('Cache-Control','no-store');res.sendFile('confirmar-correo.html',{root:app.locals.frontendRoot});});
  app.get('/recuperar-cuenta',(req,res)=>{res.setHeader('Cache-Control','no-store');res.sendFile('recuperar-cuenta.html',{root:app.locals.frontendRoot});});
  app.locals.classroom=settings.classroom===true;
  if(app.locals.classroom){
    const root=path.resolve(__dirname,'..');
    const archive=express.Router();
    archive.get('/',(_req,res)=>res.redirect(302,'/reto1/index.html'));
    const pages=['index','catalogo','producto','comparar','checkout','cuenta','pedidos','ayuda'];
    for(const page of pages)archive.get('/'+page+'.html',(_req,res)=>res.sendFile(page+'.html',{root}));
    for(const dir of ['assets','js'])archive.use('/'+dir,express.static(path.join(root,dir),{dotfiles:'deny',index:false}));
    for(const file of ['productos.json','promociones.json','productos-local.js','promociones-local.js'])
      archive.get('/data/'+file,(_req,res)=>res.sendFile(file,{root:path.join(root,'data')}));
    app.use('/reto1',archive);
  }
  app.use(express.static(app.locals.frontendRoot,{dotfiles:'deny',index:'index.html',maxAge:0}));
  app.use((req,res,next)=>next(new AppError(404,'NOT_FOUND','La página solicitada no existe.')));
  app.use(errorHandler);return app;
};
