const {body,param,query,validationResult,matchedData} = require('express-validator');
const {AppError} = require('./errors.cjs');
const {validImagePathAsync:validImagePath}=require('./imagevalidation.cjs');
const ec = require('../../src/models/ecuador.js');
const {ids:sectionIds}=require('../../src/models/catalog-sections.js');
async function validImage(value){if(!await validImagePath(value))throw new Error('Selecciona una imagen existente o una imagen subida desde el panel.');return true;}
const plain = value => typeof value==='string' ? value.normalize('NFC').replace(/<[^>]*>/g,'').replace(/[<>\x00-\x1f]/g,'').trim() : value;
const text = (field,min,max) => body(field).isString().bail().customSanitizer(plain).isLength({min,max});
const id = param('id').isString().matches(/^[a-z0-9][a-z0-9-]{0,79}$/);
const manufacturerCode=validation=>validation.isString().bail().trim().isLength({min:1,max:80}).bail().matches(/^[^<>\x00-\x1f\x7f]+$/);
const timestamp=(field,optional=false)=>{let rule=body(field);if(optional)rule=rule.optional();return rule.isString().bail().isISO8601({strict:true,strictSeparator:true}).bail().matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/).withMessage('Usa una fecha ISO válida con zona horaria.');};
function validated(req,res,next) {
  const errors=validationResult(req);
  if (!errors.isEmpty()) throw new AppError(422,'VALIDATION_ERROR','Revisa los datos de la solicitud.',errors.array({onlyFirstError:true}).map(error=>({field:error.path,message:error.msg})));
  req.input=matchedData(req,{includeOptionals:false});next();
}
const only = fields => (req,res,next)=> {
  if (!req.body || typeof req.body!=='object' || Array.isArray(req.body) || Object.keys(req.body).some(key=>!fields.includes(key))) throw new AppError(422,'UNEXPECTED_FIELDS','La solicitud contiene campos no permitidos.');
  next();
};
const password=body('password').isString().bail().custom(value=>Buffer.byteLength(value,'utf8')<=72 && value.length>=10 && /\p{L}/u.test(value) && /\d/.test(value)).withMessage('Usa al menos 10 caracteres, una letra y un número; máximo 72 bytes.');
const register=[only(['nombre','email','telefono','cedula','password']),text('nombre',2,80).custom(ec.validName),body('email').isString().bail().trim().toLowerCase().custom(ec.validEmail),body('telefono').isString().bail().custom(ec.normalizePhone).customSanitizer(ec.normalizePhone),body('cedula').isString().bail().trim().custom(ec.validCedula),password,validated];
function loginIdentifier(req,res,next){
  const fields=['email','username'].filter(key=>Object.hasOwn(req.body,key));
  if(fields.length!==1)throw new AppError(422,'VALIDATION_ERROR','Escribe un usuario o correo electrónico.',[{field:'email',message:'Completa un único identificador de acceso.'}]);
  req.body.email=req.body[fields[0]];
  delete req.body.username;
  next();
}
const login=[only(['email','username','password']),loginIdentifier,body('email').isString().bail().trim().toLowerCase().custom(value=>ec.validEmail(value)||ec.normalizeUsername(value)!==null).withMessage('Escribe un usuario o correo válido.'),body('password').isString().bail().isLength({min:1,max:128}).custom(value=>Buffer.byteLength(value,'utf8')<=72),validated];
const verifyEmail=[only(['token']),body('token').isString().bail().matches(/^[A-Za-z0-9_-]{43}$/),validated];
const resendVerification=[only(['email']),body('email').isString().bail().trim().toLowerCase().custom(ec.validEmail),validated];
const resetPassword=[only(['token','password']),body('token').isString().bail().matches(/^[A-Za-z0-9_-]{43}$/),password,validated];
const profile=[only(['nombre','telefono']),body('nombre').isString().bail().customSanitizer(plain).custom(ec.validName).withMessage('Usa un nombre de 2 a 80 caracteres con letras y espacios.'),body('telefono').isString().bail().custom(ec.normalizePhone).withMessage('Escribe un teléfono ecuatoriano válido.').customSanitizer(ec.normalizePhone),validated];
const pagination=[query('page').optional().isInt({min:1,max:100000}).toInt(),query('pageSize').optional().isInt({min:1,max:100}).toInt(),validated,(req,res,next)=>{req.input={page:1,pageSize:50,...req.input};next();}];
const auditPagination=[query('tipo').optional().isIn(['acciones','cambios']),...pagination];
const catalogScalars=(req,res,next)=>{
  const fields=['q','categoria','laboratorio','presentacion','sort','page','pageSize'];
  if(Object.entries(req.query).some(([key,value])=>fields.includes(key.split('[')[0]) && (key.includes('[') || typeof value!=='string')))throw new AppError(422,'VALIDATION_ERROR','Usa un único valor de texto por filtro.');
  next();
};
const catalogFilters=[query('categoria').optional().isString().bail().isIn(sectionIds),...['laboratorio','presentacion'].map(field=>query(field).optional().isString().bail().customSanitizer(plain).isLength({max:120}))];
const catalog=[catalogScalars,query('q').optional().isString().bail().customSanitizer(plain).isLength({max:100}),...catalogFilters,query('sort').optional().isString().bail().isIn(['recommended','low','high']),...pagination];
const suggestions=[catalogScalars,query('q').isString().bail().customSanitizer(plain).isLength({min:2,max:100}),...catalogFilters,validated];
const pharmacyFields=['descuentoPorcentaje','ivaCategoria','fundamentoIva','tipoProducto','codigoInterno','codigoBarras','laboratorio','principioActivo','concentracion','presentacion','registroSanitario','requiereReceta','controlado','biologico','cadenaFrio','stockMinimo','pvpMaximo'];
const supplierReference=()=>body('proveedorId').optional().custom(v=>v===null || typeof v==='string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(v));
const productFields=['proveedorId','nombre','precio','stock','categoria','descripcion','advertencias','imagen','alt','soloConsulta',...pharmacyFields];
function nullableText(field,max,min=1){return body(field).optional().custom(value=>value===null || typeof value==='string').bail().customSanitizer(plain).custom(value=>value===null || value.length>=min && value.length<=max);}
function validGtin(value){if(value===null)return true;if(typeof value!=='string' || !/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || /^(\d)\1+$/.test(value))return false;const digits=[...value].reverse().map(Number);const sum=digits.slice(1).reduce((total,digit,index)=>total+digit*(index%2===0?3:1),0);return (10-sum%10)%10===digits[0];}
const pharmacyRules=()=>[
 supplierReference(),
 ...['controlado','biologico','cadenaFrio','soloConsulta'].map(field=>body(field).optional().isBoolean({strict:true})),
 body('descuentoPorcentaje').optional().isInt({min:0,max:85}).bail().custom(v=>typeof v==='number').withMessage('El descuento debe ser un número entero entre 0 y 85 %.'),
 body('ivaCategoria').optional().isIn(['general','cero']),
 nullableText('fundamentoIva',300,8),
 body('fundamentoIva').custom((value,{req})=>req.body.ivaCategoria!=='cero' || typeof value==='string' && value.trim().length>=8).withMessage('Registra el fundamento legal de la tarifa de IVA 0 %.'),
 body('tipoProducto').optional().isIn(['medicamento','insumo','cuidado','suplemento']),
 body('codigoInterno').optional().custom(v=>v===null || typeof v==='string' && /^[A-Za-z0-9][A-Za-z0-9._-]{1,39}$/.test(v)).customSanitizer(v=>typeof v==='string'?v.toUpperCase():v),
 body('codigoBarras').optional().custom(validGtin).withMessage('Usa un código GTIN de 8, 12, 13 o 14 dígitos con verificador correcto.'),
 nullableText('laboratorio',120),nullableText('principioActivo',160),nullableText('concentracion',100),nullableText('presentacion',120),nullableText('registroSanitario',100),
 body('requiereReceta').optional().isBoolean({strict:true}),body('stockMinimo').optional().isInt({min:0,max:100000}).bail().custom(v=>typeof v==='number').withMessage('El stock mínimo debe ser un entero entre 0 y 100000.'),
 body('pvpMaximo').optional().custom(v=>v===null || typeof v==='number' && Number.isFinite(v) && v>0 && v<=100000 && Math.abs(v*100-Math.round(v*100))<1e-8).withMessage('El PVP máximo debe ser un valor positivo en USD con hasta dos decimales.'),
];
const productRules=()=>[text('nombre',2,120),body('precio').isFloat({min:0,max:100000}).bail().custom(value=>typeof value==='number' && Math.abs(value*100-Math.round(value*100))<1e-8).withMessage('El precio debe ser un número con máximo dos decimales.'),body('stock').isInt({min:0,max:100000}).bail().custom(value=>typeof value==='number').toInt(),body('categoria').isString().bail().isIn(sectionIds),text('descripcion',2,500),body('imagen').isString().bail().custom(validImage).withMessage('Selecciona una imagen local existente o una imagen subida desde el panel.'),text('alt',2,250),nullableText('advertencias',1000)];
const product=[only(productFields),...productRules(),...pharmacyRules()];
const productUpdate=[only([...productFields,'esperadoUpdatedAt']),...productRules(),...pharmacyRules(),timestamp('esperadoUpdatedAt',true)];
const productPatch=[only([...productFields,'esperadoUpdatedAt']),(req,res,next)=>{if(!Object.keys(req.body).some(key=>productFields.includes(key)))throw new AppError(422,'EMPTY_PATCH','Cambia al menos un campo del producto.');next();},...productRules().map(rule=>rule.optional()),...pharmacyRules().map(rule=>rule.optional()),timestamp('esperadoUpdatedAt')];
const orderStatus=[only(['estado','esperadoUpdatedAt']),body('estado').isIn(['confirmado','preparado','entregado','cancelado']),timestamp('esperadoUpdatedAt')];
const orderCancellation=[only(['esperadoUpdatedAt']),timestamp('esperadoUpdatedAt')];
const order=[only(['carrito','comprador','claveSolicitud','pago','esperadoTotalCentavos']),body('pago').optional().custom(value=>require('../models/pagos.cjs').validPractice(value)),body('esperadoTotalCentavos').optional().custom(value=>Number.isSafeInteger(value)&&value>0&&value<=2147483647),body('claveSolicitud').isUUID(),body('carrito').isArray({min:1,max:50}).bail().custom(items=>items.every(item=>item && !Array.isArray(item) && Object.keys(item).every(k=>['productoId','cantidad'].includes(k))) && new Set(items.map(item=>item.productoId)).size===items.length).withMessage('El carrito contiene duplicados o campos no permitidos.'),body('carrito.*.productoId').isString().matches(/^[a-z0-9][a-z0-9-]{0,79}$/),body('carrito.*.cantidad').isInt({min:1,max:99}).bail().custom(value=>typeof value==='number'),body('comprador').isObject({strict:true}).bail().custom(value=>Object.keys(value).every(key=>['name','email','phone','documentType','document','delivery','province','city','address','postalCode','zonaEntregaId','esperadoTarifaVersion','latitudEntrega','longitudEntrega','consienteUbicacion'].includes(key))).customSanitizer(value=>Object.fromEntries(Object.entries(value).map(([key,val])=>[key,plain(val)]))).custom(value=>require('./delivery-validation.cjs').validateBuyerDelivery(value)),validated];
const promotionFields=['titulo','descripcion','etiqueta','productoId','activa','vistaPrevia','orden','inicio','fin','descuentoPorcentaje','imagen','alt'];
const promotion=[only(promotionFields),text('titulo',2,120),text('descripcion',2,300),text('etiqueta',2,80),body('productoId').isString().matches(/^[a-z0-9][a-z0-9-]{0,79}$/),body('activa').isBoolean({strict:true}),body('vistaPrevia').isBoolean({strict:true}),body('orden').isInt({min:0,max:10000}).bail().custom(v=>typeof v==='number'),body('descuentoPorcentaje').optional().isInt({min:0,max:85}).bail().custom(value=>typeof value==='number'),body('imagen').optional().custom(value=>value===null || validImage(value)),body('alt').optional().custom(value=>value===null || typeof value==='string').bail().customSanitizer(plain).custom(value=>value===null || value.length>=2 && value.length<=250),body('alt').custom((value,{req})=>!req.body.imagen || typeof value==='string' && value.trim().length>=2).withMessage('Describe la imagen propia de la promoción.'),body('inicio').optional({values:'null'}).isISO8601({strict:true}).bail().matches(/(?:Z|[+-]\d{2}:\d{2})$/),body('fin').optional({values:'null'}).isISO8601({strict:true}).bail().matches(/(?:Z|[+-]\d{2}:\d{2})$/),body('fin').custom((value,{req})=>!value || !req.body.inicio || Date.parse(value)>Date.parse(req.body.inicio)).withMessage('El fin debe ser posterior al inicio.')];
const supplierFields=['nombre','ruc','email','telefono','direccion','activo'];
const supplier=[only(supplierFields),text('nombre',2,120),body('ruc').isString().bail().trim().custom(ec.validRuc),body('email').isString().bail().trim().toLowerCase().custom(ec.validEmail),body('telefono').isString().bail().custom(ec.normalizePhone).customSanitizer(ec.normalizePhone),text('direccion',8,200).custom(value=>/\p{L}/u.test(value)),body('activo').isBoolean({strict:true})];
const identifier=field=>body(field).isString().matches(/^[a-z0-9][a-z0-9-]{0,79}$/);
const quantity=body('cantidad').isInt({min:1,max:100000}).bail().custom(v=>typeof v==='number');
const realDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
const lotFields=['productoId','numero','loteFabricante','vencimiento','cantidad','costoUnitario'];
function lotRules(prefix=''){
 return [identifier(prefix+'productoId'),text(prefix+'numero',1,80).optional(),manufacturerCode(body(prefix+'loteFabricante').optional()),
  body(prefix+'vencimiento').isString().bail().custom(realDay).withMessage('Usa una fecha de vencimiento real.'),
  body(prefix+'cantidad').custom(v=>Number.isInteger(v) && v>=1 && v<=100000),
  body(prefix+'costoUnitario').custom(v=>typeof v==='number' && v>=0 && v<=100000 && Number(v.toFixed(2))===v)];
}
const lot=[only([...lotFields,'proveedorId']),...lotRules(),supplierReference()];
const purchase=[only(['claveSolicitud','proveedorId','fecha','comprobante','detalles']),body('claveSolicitud').isUUID(),identifier('proveedorId'),
 body('fecha').isString().bail().custom(realDay).bail().custom(v=>v<=require('../models/inventario.cjs').ecuadorDay()).withMessage('La fecha de compra no puede ser futura.'),
 manufacturerCode(body('comprobante').optional()).customSanitizer(v=>v.toUpperCase()),
 body('detalles').isArray({min:1,max:50}).bail().custom(lines=>lines.every(line=>line && typeof line==='object' && !Array.isArray(line) && Object.keys(line).every(key=>lotFields.includes(key)))),
 ...lotRules('detalles.*.'),validated];
const adjustment=[only(['productoId','loteId','tipo','cantidad','motivo']),identifier('productoId'),body('loteId').optional().custom(v=>v===null || typeof v==='string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(v)),body('tipo').isIn(['entrada','salida']),quantity,text('motivo',8,300)];
const purchasePrice=[query('productoId').isString().bail().matches(/^[a-z0-9][a-z0-9-]{0,79}$/),query('proveedorId').optional().isString().bail().matches(/^[a-z0-9][a-z0-9-]{0,79}$/),validated];
const inventoryPagination=[query('productoId').optional().isString().matches(/^[a-z0-9][a-z0-9-]{0,79}$/),...pagination];
const fiscal=[only(['tarifaGeneral','inicioVigencia','referenciaNormativa']),body('tarifaGeneral').isInt().bail().custom(v=>typeof v==='number' && [13,14,15].includes(v)),timestamp('inicioVigencia'),body('inicioVigencia').custom(v=>Date.parse(v)>=Date.parse('2024-04-01T05:00:00Z') && Date.parse(v)<=Date.now()+10*366*86400000).withMessage('Usa una vigencia desde abril de 2024 y dentro de los próximos diez años.'),text('referenciaNormativa',8,300)];
const ledgerFilter=[manufacturerCode(query('codigo')),query('tipo').optional().isIn(['referencia','fabricante']),validated];
const lotSupplier=[only(['proveedorId']),identifier('proveedorId'),validated];
module.exports={auditPagination,purchase,lotSupplier,ledgerFilter,register,login,resetPassword,verifyEmail,resendVerification,profile,id,pagination,catalog,suggestions,product,productUpdate,productPatch,productFields,order,orderStatus,orderCancellation,promotion,promotionFields,supplier,supplierFields,lot,adjustment,purchasePrice,inventoryPagination,fiscal,validated,plain,validGtin};
