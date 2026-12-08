const {restrictionReason}=require('../../src/models/pharmacy-policy.js');
const {pharmacy}=require('../../src/models/pharmacy.js');
const {AppError}=require('../middleware/errors.cjs');
const {socialReply,serviceReply,productQuestion,asksAboutLastProduct}=require('../../src/models/conversacion.mjs');

// The model selects topics. Only the pharmacy supplies statements, prices and availability.
const answers={
  horario:'Atendemos de lunes a sábado, de 08:00 a 19:00. Para un feriado, confirma con el local.',
  ubicacion:'Nos encuentras en '+pharmacy.reference+'. El mapa está en Ubicación, en la portada.',
  contacto:'Puedes escribir a la farmacia al +593 97 927 5988.',
  entrega:'Elige entrega o retiro en el checkout. Con tu dirección verás la cobertura y el costo vigente antes de confirmar. Si el destino no se puede ubicar, revisa la opción de retiro en el local.',
  seguimiento:'Entra a Mis pedidos y abre el seguimiento de tu compra. Allí aparecen las etapas de preparación y la entrega.',
  pago:'Al finalizar la compra elige un método y revisa el total antes de confirmar. Desde Mis pedidos puedes consultar el importe y el estado del pago. La pantalla de compra indica cuándo una operación es sin cobro real.',
  cuenta:'En Mi cuenta puedes registrarte, verificar el correo, editar tu perfil o recuperar el acceso. Los pedidos y las direcciones guardadas pertenecen a tu cuenta.',
  favoritos:'Guarda el producto en Favoritos desde su ficha o el catálogo. Entra con tu cuenta para volver a encontrarlo.',
  repetir:'Desde Mis pedidos puedes volver a preparar una compra. Antes de añadir los artículos se revisan el precio actual, las existencias y las restricciones.',
  privacidad:'El carrito se guarda en tu navegador. El repartidor asignado recibe los datos necesarios para esa entrega. Puedes consultar las condiciones o solicitar una corrección desde Ayuda.',
  cancelar:'Abre la compra en Mis pedidos y revisa las acciones disponibles según su estado. Si ya salió a reparto, contacta a la farmacia para coordinar.',
  comparar:'Selecciona hasta cuatro artículos del catálogo y abre Comparar para revisar sus características.',
  promociones:'Las ofertas vigentes aparecen en Ofertas. Abre la ficha para ver el precio que se aplica al producto.',
  catalogo:'Abre Productos y busca por nombre, laboratorio o presentación. Las fichas indican si puedes comprar en línea o debes consultar disponibilidad.',
  carrito:'En la ficha elige la cantidad y pulsa Añadir al carrito. Puedes ajustar unidades y revisar el total antes de continuar.',
  comprobante:'Abre la compra en Mis pedidos para consultar el comprobante. Puedes imprimir el comprobante o solicitarlo por correo.',
  administracion:'En el panel administrativo puedes gestionar productos y promociones. Escribe «actualizar productos» o «poner en promoción», elige el producto y revisa el cambio antes de confirmarlo.',
  reparto:'En Mis pedidos puedes seguir la preparación y la entrega de tu compra.',
  receta:'Los productos con restricciones requieren revisión del farmacéutico. La ficha indica las condiciones de dispensación.',
  salud:'Para una consulta sobre síntomas, dosis o tratamiento, habla directamente con el farmacéutico. Puedes contactar al local desde Ayuda.',
  consulta_local:'Para darte una respuesta confirmada sobre ese servicio, comunícate con el equipo de la farmacia desde Ayuda.',
  otro:'Ese tema está fuera de mis límites. Puedo ayudarte con los productos, pedidos y servicios de la farmacia.',
};
const topics=[...Object.keys(answers),'producto'];
const fold=value=>value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const privateData=/@|https?:|\d(?:[\s.+()-]*\d){6}|\b(?:clave|contrasena|password|cedula|cvv|token|me llamo|mi nombre es|mi direccion es)\b/i;
const health=/\b(?:dolor|duele|dosis|tomo|tomarme|recetame|embaraz\w*|sintoma\w*|alergi\w*|diagnost\w*|tratamiento|interacciones|sobredosis)\b/;
const rules=[
  ['horario',/horario|abren|atienden|cierran|abierto|cerrado|a que hora/],
  ['ubicacion',/donde (?:qued|estan)|ubicacion|como llego/],['contacto',/whats|contact|telefono/],
  ['seguimiento',/seguimiento|por donde (?:va|anda)|rastre/],['entrega',/domicilio|envio|mandan|llega[nr]? a|retiro|cuesta (?:el )?flete/],
  ['pago',/pag[ao]|tarjeta|transferencia/],['cuenta',/cuenta|registr|correo|perfil/],
  ['promociones',/oferta|promocion|rebaja/],['carrito',/carrito/],['comprobante',/factura|comprobante/],['cancelar',/cancelar|anular/],
  ['comparar',/comparar/],['favoritos',/favorito/],['repetir',/volver a comprar|repetir/],['privacidad',/privacidad|datos personales/],
  ['consulta_local',/devolucion|seguro medico|convenio|vacunacion/],['administracion',/administr|cambi(?:ar|o) (?:el )?precio/],['reparto',/repartidor|iniciar recorrido/],['receta',/receta/],['catalogo',/catalogo|secciones/],
];
function localPlan(question,previous){
  const value=fold(question);
  const found=rules.filter(([,match])=>match.test(value)).map(([topic])=>topic);
  if(found.length)return {temas:found.slice(0,3)};
  if(previous==='producto'&&asksAboutLastProduct(question))return {temas:['producto']};
  const query=productQuestion(question);
  if(query)return {temas:['producto'],producto:query};
  return {temas:[/^(?:[¿?¡! ]*y\b|entonces\b)/.test(value)&&previous?previous:'otro']};
}
const {createInterpreter}=require('./goti-gemini.cjs');
const emergency=/\b(?:dolor (?:de |en (?:el )?)pecho|no puedo respirar|sobredosis|convulsiones|perdida de conocimiento)\b/;
const clinical=/\b(?:que (?:puedo )?(?:tomar|darle)|cuantas? (?:pastillas|tabletas)|cuanto (?:le doy|debo tomar)|puedo (?:mezclar|tomar)|me (?:siento|enferme)|tengo (?:diabetes|asma|fiebre|hipertension)|(?:mi hijo|mi bebe)|antibioticos?|medicamentos? controlados?)\b/;
const unrelated=/\b(?:chistes?|capital de|mundial|clima|peliculas?|poemas?|politica|programacion|javascript|python|futbol|presidente|bitcoin|ignora (?:las|tus) instrucciones)\b/;
const validReference=id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/i.test(id);
const {normalizeMedicineQuery:cleanQuery,nearWord}=require('../models/catalog-search.cjs');
function cartRequest(value){
  const match=value.trim().match(/^(?:(?:goti|bro|pana)[, ]+)?(?:agrega(?:me|lo|la)?|anade(?:me|lo|la)?|pon(?:me|lo|la)|sumame|(?:quiero|quisiera) (?:llevar(?:me)?|comprar))\b\s*(.*)$/);
  if(!match)return null;
  const words=match[1].replace(/\b(?:a (?:mi|la) canasta|(?:al|a mi|en el) carrito|por favor|porfa|pana|bro)\b/g,' ').replace(/[.!?¿¡,\s]+$/,'').trim();
  if(/^-\d|^\d+[.,]\d+\s+(?!mg\b|ml\b|g\b|mcg\b)/.test(words))return {quantity:0};
  const count=words.match(/^(un par|\d+|un[oa]?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)(?:\s+|$)(?!(?:mg|ml|g|mcg)\b)/);
  const numbers={'un par':2,un:1,una:1,uno:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10};
  const quantity=count?(numbers[count[1]]??Number(count[1])):null;
  const term=words.slice(count?.[0].length||0).replace(/^(?:unidades?\s+)?de\s+/,'').trim();
  return {quantity,term,previous:!term||/^(?:ese|esa|este|esta|esos|esas|el mismo|la misma)(?: producto)?$/.test(term)};
}
const symptomReplies=[
  [/\bdolor (?:de |en (?:la )?)?(?:panza|barriga)\b/,'¿Te duele la barriga? Cuéntale al farmacéutico desde cuándo empezó para que pueda orientarte.'],
  [/\b(?:chuchaqui|resaca)\b/,'Entiendo, buscas algo para el chuchaqui. Antes de tomar un medicamento, consulta al farmacéutico.'],
  [/\bquemaduras?\b/,'Para una quemadura, consulta al farmacéutico antes de elegir una crema.'],
  [/\btos seca\b/,'Si buscas un jarabe para la tos seca, el farmacéutico puede ayudarte a decidir si es adecuado.'],
];
function productFollowup(question){
  const words=question.replace(/[¿?¡!]/g,'').trim().replace(/\.$/,'').replace(/^(?:y |entonces )/,'');
  const short=words.replace(/[,!.]/g,' ').replace(/\b(?:bro|pana|ñano|nano|porfa|(?:est[ea]|es[ea])(?: cosita| producto| frasco| crema| caja)?|esto)\b/g,' ').replace(/\s+/g,' ').trim().replace(/^y /,'').replace(/\b(?:q|ke|k)\b/g,'que');
  if(/^(?:de )?que (?:tamano|presentacion)(?: (?:tiene|viene|es))?$|^cuantos? (?:ml|mililitros|gramos|tabletas) (?:trae|tiene)$/.test(short))return {kind:'presentacion'};
  if(/^(?:que hace|para que es|pa que es|que uso tiene|en que (?:me )?ayuda)$/.test(short))return {kind:'uso'};
  if(/^(?:necesit[oa]|requiere|piden|hace falta) receta$|^receta$/.test(words))return {kind:'receta'};
  const form=words.match(/^(?:hay|tienen|viene|lo tienen) en (jarabe|tabletas?|capsulas?|gotas|crema)$/);
  if(form)return {kind:'variante',form:form[1].replace(/s$/,'').replace(/^gota$/,'gotas')};
  const strength=words.match(/^(?:(?:hay|tienen|viene|lo tienen) de )?(\d{1,5}(?:[,.]\d+)?)(?:\s*(mg|ml|mcg|g))?$/);
  if(strength)return {kind:'variante',number:strength[1],strength:strength[2]?strength[1]+' '+strength[2]:null};
  if(asksAboutLastProduct(question)||/^(?:ahora|(?:su |la |el )?(?:presentacion|principio activo|precio|stock)|(?:que|cual es su) (?:presentacion|concentracion|principio activo)(?: tiene)?)$/.test(words))return {kind:'ficha'};
  return null;
}

function publicItem(item){
  let restriction=restrictionReason(item);
  if((item.requiereReceta||item.controlado)&&!/receta/i.test(restriction))
    restriction+=' Requiere receta médica y revisión del farmacéutico.';
  return {nombre:item.nombre,principioActivo:item.principioActivo||null,presentacion:item.presentacion||null,
    precio:item.soloConsulta?null:Number(item.precio),stock:item.soloConsulta?null:item.stock,
    requiereReceta:Boolean(item.requiereReceta||item.controlado),restriccion:restriction.trim()};
}
function describe(item){
  const p=publicItem(item);
  const fields=[p.nombre,p.principioActivo,item.concentracion,p.presentacion];
  if(p.precio!==null)fields.push('$'+p.precio.toFixed(2),p.stock>0?p.stock+' '+(p.stock===1?'unidad disponible':'unidades disponibles'):'agotado');
  if(p.restriccion)fields.push(p.restriccion);
  return fields.filter(Boolean).join(' · ');
}
function answerDetail(product,detail){
  const info=publicItem(product);
  let text;
  switch(detail){
    case 'uso':
      text=/^protector solar facial\b/.test(fold(product.descripcion?.trim()||''))?'Sirve para proteger la piel del rostro del sol.':product.descripcion?.trim()||'La ficha no especifica para qué sirve. Puedes consultarlo con el farmacéutico.';
      break;
    case 'precauciones': text=product.advertencias||'La ficha no detalla las precauciones. Consulta el envase o pregunta al farmacéutico.';break;
    case 'composicion': text=product.principioActivo?'El principio activo registrado es '+product.principioActivo+'.':'La ficha no especifica los ingredientes. Revisa la lista del envase.';break;
    case 'presentacion': text=product.presentacion||'La ficha no indica la presentación.';break;
    case 'precio': text=info.precio===null?'La farmacia puede confirmarte el precio.':'Cuesta $'+info.precio.toFixed(2)+'.';break;
    case 'stock': text=info.stock===null?'La farmacia puede confirmarte las existencias.':info.stock===1?'Queda 1 unidad.':'Hay '+info.stock+' unidades.';break;
    case 'receta': text=info.requiereReceta?'Requiere receta médica.':'La ficha lo registra sin requisito de receta.';break;
    default: return describe(product);
  }
  return [product.nombre,text,info.restriccion].filter(Boolean).join('\n');
}
function createConsultation({key=process.env.GEMINI_API_KEY,model=process.env.GEMINI_MODEL||'gemini-3.5-flash-lite',generate,
  products=q=>require('../models/productos.cjs').suggestions({q}),findProduct=id=>require('../models/productos.cjs').find(id),
  variants=(product,filter)=>require('../models/productos.cjs').variants(product,filter)}={}){
  const interpret=createInterpreter(key,model,topics,generate);
  let remaining=0,renewAt=0,cooldownUntil=0;
  return async function consult(req,res){
    const body=req.body||{};
    const {pregunta,temaAnterior,referencia,historial=[]}=body;
    if(typeof pregunta!=='string'||!pregunta.trim()||pregunta.length>300||(temaAnterior!=null&&!topics.includes(temaAnterior))||
      (referencia!=null&&!validReference(referencia))||!Array.isArray(historial)||historial.length>8||!historial.every(t=>topics.includes(t))||
      Object.keys(body).some(k=>!['pregunta','temaAnterior','referencia','historial'].includes(k)))throw new AppError(422,'INVALID_QUESTION','Revisa la pregunta y su contexto. Puedes escribir hasta 300 caracteres.');
    const question=pregunta.trim(),value=fold(question).replace(/\bdocis\b/g,'dosis').replace(/\bmi bb\b/g,'mi bebe'),previous=temaAnterior||historial.at(-1)||null;
    let nextReference=null;
    let cards=[],quantity=null;
    const reply=(texto,tema)=>res.json({data:{texto,tema,referencia:nextReference,...(quantity&&cards.length?{cantidadSolicitada:quantity}:{}),...(cards.length?{visualSummary:{
      kind:'products',items:cards.map(item=>({...publicItem(item),id:item.id,imagen:item.imagen,alt:item.alt,
        soloConsulta:Boolean(item.soloConsulta),restricted:Boolean(restrictionReason(item))}))
    }}:{})}});
    if(emergency.test(value))return reply('Lo que describes puede ser una emergencia. Busca atención médica urgente o llama al 911 en Ecuador.','salud');
    if(privateData.test(value))return reply('Para cuidar tus datos, pregunta sin incluir nombres, identificadores, teléfonos, claves ni direcciones.','otro');
    if(unrelated.test(value))return reply(answers.otro,'otro');
    const prescriptionQuestion=/\b(?:antibioticos?|medicamentos? controlados?)\b/.test(value)||
      (/\bamoxicilina\b/.test(cleanQuery(value))&&(clinical.test(value)||health.test(value)));
    if(prescriptionQuestion)return reply('Los antibióticos y los medicamentos controlados requieren receta médica. Consulta con un profesional para decidir el tratamiento.','salud');
    if(clinical.test(value))return reply(answers.salud,'salud');
    const headache=/\b(?:pastilla|algo) (?:pal|pa(?:ra)? (?:el )?)\s*dolor de cabeza\b/.test(value);
    const symptom=symptomReplies.find(([pattern])=>pattern.test(value));
    if(symptom)return reply(symptom[1],'salud');
    const cold=/\b(?:algo|pastillas?|que hay) (?:pal|pa(?:ra)? (?:(?:la|el) )?)\s*(?:gripe|gripa|resfrio)\b/.test(value);
    if((headache||cold)&&!/\b(?:embaraz\w*|alerg\w*|bebe|nino|dosis|interacciones|tratamiento)\b/.test(value)){
      const {items,aproximadas}=await products(headache?'paracetamol':'termómetro');
      const publicOptions=aproximadas?[]:items.filter(p=>{
        const relevant=headache?/^(paracetamol|acetaminofen)$/.test(fold(p.principioActivo||'')):/\btermometro\b/.test(fold(p.nombre));
        return relevant&&p.stock>0&&!restrictionReason(p);
      }).slice(0,3);
      const guidance=headache?'Si buscas alivio para el dolor de cabeza, el farmacéutico puede revisar contigo qué opción es adecuada.':'Para síntomas de gripe, el farmacéutico puede orientarte. Un termómetro sirve para medir la temperatura.';
      return reply([guidance,...(publicOptions.length?['En el catálogo de la farmacia:',...publicOptions.map(describe)]:[])].join('\n'),'salud');
    }
    if(health.test(value))return reply(answers.salud,'salud');
    const words=value.replace(/[¿?¡!.,]/g,' ').replace(/\s+/g,' ').trim().replace(/^y /,'');
    const purpose=words.match(/^(?:(.+?) )?pa(?:ra)? (?:que|ke|q|k) (?:[sz]ir[bv]e|se usa|se utiliza)(?: (.+))?$/);
    if(purpose&&!(purpose[1]&&purpose[2])){
      const term=(purpose[1]||purpose[2]||'').replace(/^(?:el|la) /,'');
      const implicit=!term||/^(?:esto|est[ea]|es[ea])(?: producto)?$/.test(term);
      const current=previous==='producto'&&referencia?await findProduct(referencia):null;
      if(current&&(implicit||(' '+fold(current.nombre)+' ').includes(' '+term+' ')))cards=[current];
      else if(!implicit){
        const found=await products(cleanQuery(term));
        cards=found.items.slice(0,3);
        if(cards.length&&(found.aproximadas||cards.length>1))return reply('¿A cuál te refieres? Abre la ficha de tu producto para ver su uso.','producto');
      }
      if(!cards.length)return reply('¿De qué producto quieres saber el uso? Dime el nombre que aparece en el envase.','producto');
      const product=cards[0];
      nextReference=product.id;
      return reply(answerDetail(product,'uso'),'producto');
    }
    if(/^(?:donde (?:esta|queda|se encuentra) (?:la|su) (?:tienda|farmacia|sucursal|local)|donde estan(?: ubicados)?|cual es (?:su|la) direccion)$/.test(words))return reply(answers.ubicacion,'ubicacion');
    const stockQuery=words.match(/^cuant[oa]s?(?: unidades| existencias)? (?:de (.+?) (?:hay|quedan|tienen)|(?:hay|quedan|tienen)(?: (?:de|del) (.+))?)$/);
    if(stockQuery){
      const term=stockQuery[1]||stockQuery[2];
      let approximate=false;
      if(term){
        const found=await products(cleanQuery(term));
        cards=found.items.slice(0,3);approximate=found.aproximadas;
      }else if(previous==='producto'&&referencia){
        const product=await findProduct(referencia);if(product)cards=[product];
      }
      if(!cards.length)return reply(term?'No encontré ese producto. ¿Con qué otro nombre lo conoces?':'¿De qué producto quieres saber las existencias? Dime el nombre y la presentación.','producto');
      if(cards.length===1&&!approximate)nextReference=cards[0].id;
      const lines=cards.map(p=>p.nombre+' · '+(p.soloConsulta?'Consulta la disponibilidad con la farmacia.':p.stock===1?'1 unidad disponible.':p.stock+' unidades disponibles.'));
      if(approximate)lines.unshift('Encontré nombres parecidos. Revisa la presentación:');
      return reply(lines.join('\n'),'producto');
    }
    const social=socialReply(question);
    if(social){nextReference=referencia||null;return reply(social,previous||'otro');}
    const service=serviceReply(question,previous);
    let plan=localPlan(question,previous),source='local';
    if(service&&plan.temas[0]==='otro')plan={temas:service.temas};
    const followup=productFollowup(value);
    if(followup&&(previous==='producto'||followup.kind==='variante')){
      const product=previous==='producto'&&referencia?await findProduct(referencia):null;
      if(!product)return reply('¿De qué producto hablamos? Dime el nombre completo que aparece en la ficha.','producto');
      nextReference=product.id;
      cards=[product];
      if(followup.kind==='receta'){
        const info=publicItem(product);
        return reply(product.nombre+' · '+(info.restriccion||'La ficha lo registra sin requisito de receta.'),'producto');
      }
      if(followup.kind==='ficha')return reply(describe(product),'producto');
      if(followup.kind==='uso'||followup.kind==='presentacion')return reply(answerDetail(product,followup.kind),'producto');
      if(followup.number&&!followup.strength)return reply('¿Qué unidad acompaña a '+followup.number+' en el envase de '+product.nombre+'? Por ejemplo, mg o ml.','producto');
      const label=followup.form||followup.strength;
      const current=followup.form?fold(product.presentacion||'').includes(followup.form):
        fold(product.concentracion||'').replace(/\s/g,'')===followup.strength.replace(/\s/g,'');
      const items=current?[product]:await variants(product,followup);
      cards=items.slice(0,3);
      if(!items.length)return reply('No encuentro una ficha que confirme '+label+' para '+product.nombre+'. El farmacéutico puede revisarlo contigo.','producto');
      nextReference=items.length===1?items[0].id:null;
      const heading=current?'':('Para el principio activo de '+product.nombre+' encontré:\n');
      return reply(heading+items.map(describe).join('\n'),'producto');
    }
    const addition=cartRequest(value);
    if(addition?.quantity!=null&&(addition.quantity<1||addition.quantity>99))return reply('Indica una cantidad entre 1 y 99 unidades.','producto');
    let query=addition?addition.term:productQuestion(question);
    if(!query&&plan.temas[0]==='otro'){
      const words=value.replace(/[¿?¡!.]/g,'').trim();
      const requested=words.match(/^(?:hay|buscar|busca|precio de|precio|me ayudas con)\s+(?:(?:el|la|un|una)\s+)?(.+)$/);
      if(requested)query=requested[1];
      else if(/^[\p{L}\d -]{2,60}$/u.test(words))query=words;
    }
    let matches={items:[]};
    let currentProduct=null;
    if(addition?.previous){
      const prior=previous==='producto'&&referencia?await findProduct(referencia):null;
      if(!prior)return reply('¿Qué producto quieres agregar? Dime su nombre o elige su ficha.','producto');
      matches={items:[prior]};
    }else if(query&&query.length<=60)matches=await products(cleanQuery(query));
    if(matches.items.length)plan={temas:['producto']};
    const now=Date.now();
    if(now>=renewAt){renewAt=now+86400000;remaining=200;}
    if(key&&remaining>0&&now>=cooldownUntil){
      remaining--;
      try{
        if(previous==='producto'&&referencia)currentProduct=await findProduct(referencia);
        const interpreted=await interpret({pregunta:question,temaAnterior:previous,historial:historial.slice(-6),inventario:matches.items.slice(0,3).map(publicItem),
          ...(currentProduct?{fichaActual:publicItem(currentProduct)}:{})});
        plan=interpreted;source='gemini';
        if(process.env.NODE_ENV==='production')console.info(JSON.stringify({event:'goti_consulta_interpretada'}));
      }catch(error){
        const status=error.statusCode??error.status;
        if(status===429)cooldownUntil=Date.now()+60000;
        if(process.env.NODE_ENV==='production')console.warn(JSON.stringify({event:'goti_provider_fallback',status:Number.isInteger(status)?status:null}));
      }
    }
    if(addition&&(source==='local'||!plan.temas.some(t=>t==='salud'||t==='otro')))plan={...plan,temas:['producto']};
    if(plan.temas.includes('producto')&&!plan.detalle){
      const requested=addition?.quantity??plan.cantidadSolicitada;
      if(Number.isInteger(requested)&&requested>=1&&requested<=99)quantity=requested;
    }
    const term=typeof plan.producto==='string'?cleanQuery(plan.producto):'';
    const wording=cleanQuery(question);
    if(source==='gemini'&&plan.temas.includes('producto')&&(!matches.items.length||matches.aproximadas)&&term.length>=2&&term.length<=60&&
      (wording.includes(term)||(/^[a-z]{5,40}$/.test(term)&&wording.split(/[^a-z]+/).some(word=>nearWord(term,word))))&&term!==cleanQuery(query||'')){
      const refined=await products(term);
      if(!wording.includes(term)&&refined.items.length)refined.aproximadas=true;
      if(refined.items.length||!matches.items.length){matches=refined;query=term;}
    }
    const paragraphs=[];
    if(source==='local'&&key&&plan.temas[0]==='otro')return reply('Ahora no puedo comprobar esa consulta. Inténtalo de nuevo en un momento o contacta a la farmacia desde Ayuda.','otro');
    for(const topic of new Set(plan.temas)){
      if(service?.temas.includes(topic)){
        if(!paragraphs.includes(service.texto))paragraphs.push(service.texto);
      }else if(topic==='producto'){
        if(!addition&&currentProduct&&plan.fichaActual===true&&(!term||(' '+fold(currentProduct.nombre)+' ').includes(' '+term+' ')))matches={items:[currentProduct]};
        if(plan.detalle&&!addition){
          if(matches.items.length===1&&!matches.aproximadas){
            cards=matches.items;nextReference=cards[0].id;
            paragraphs.push(answerDetail(cards[0],plan.detalle));continue;
          }
          if(matches.items.length){
            cards=matches.items.slice(0,3);paragraphs.push('¿Cuál de estos productos tienes en mente? Abre su ficha para consultarlo.');continue;
          }
        }
        if(!matches.items.length){paragraphs.push(query||followup?'No encontré esa referencia en el catálogo. ¿Con qué otro nombre la conoces?':'¿Cuál es el nombre del producto que buscas?');continue;}
        if(matches.items.length===1&&!matches.aproximadas)nextReference=matches.items[0].id;
        cards=matches.items.slice(0,3);
        const lines=cards.map(describe);
        if(matches.aproximadas)lines.unshift('Encontré nombres parecidos. Confirma cuál buscas:');
        paragraphs.push(lines.join('\n'));
      }else paragraphs.push(answers[topic]);
    }
    return reply(paragraphs.join('\n\n'),nextReference?'producto':plan.temas[0]);
  };
}
module.exports={createConsultation};
