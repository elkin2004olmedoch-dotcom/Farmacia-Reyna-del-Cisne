const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createConsultation}=require('../../backend/controllers/consulta-goti.cjs');
const run=(consult,pregunta,extra={})=>consult({body:{pregunta,...extra}},{json:({data})=>data});
const generated=plan=>({status:'completed',output_text:JSON.stringify(plan)});
const item={id:'p1',nombre:'Producto A',principioActivo:'Paracetamol',presentacion:'Caja',precio:1.4,stock:2,requiereReceta:false,proveedorId:'privado'};
const withKey=options=>createConsultation({key:'test',products:async()=>({items:[]}),...options});

test('explica el uso en la ficha, aclara marcas ambiguas y respeta preguntas clínicas',async()=>{
  const solar={...item,id:'solar',nombre:'Protector solar Eucerin Photoaging Control FPS 50',categoria:'proteccion-solar',descripcion:'Protector solar facial Eucerin Photoaging Control FPS 50.'};
  const crema={...item,id:'crema',nombre:'Crema Eucerin',descripcion:'Crema hidratante corporal.'};
  const consult=withKey({findProduct:async()=>solar,products:async q=>({items:q==='eucerin'?[crema,solar]:q==='crema'?[crema]:[]}),generate:async()=>generated({temas:['salud']})});
  const context={temaAnterior:'producto',referencia:'solar'};
  for(const question of ['Eucerin pa q sirve?','¿Para qué sirve este producto?','¿Para qué sirve el Eucerin?']){
    const result=await run(consult,question,context);
    assert.equal(result.referencia,'solar');assert.match(result.texto,/proteger.*rostro/i);assert.equal(result.cantidadSolicitada,undefined);
  }
  assert.match((await run(consult,'Pa q sirve la crema?',context)).texto,/hidratante corporal/);
  const ambiguous=await run(consult,'Eucerin pa q sirve?');
  assert.equal(ambiguous.referencia,null);assert.equal(ambiguous.visualSummary.items.length,2);
  assert.equal((await run(consult,'Eucerin pa q sirve si tengo alergia?',context)).tema,'salud');
});

test('interpreta una pregunta libre contra la ficha y no inventa composición ni advertencias',async()=>{
  const product={...item,nombre:'Crema corporal',descripcion:'Crema hidratante corporal.',advertencias:'Uso externo.'};
  for(const [pregunta,detalle,answer] of [['cuál es la finalidad de lo que estoy viendo','uso',/hidratante corporal/],['alguna cosita q deba tener en cuenta','precauciones',/Uso externo/],['q trae por dentro esa vaina','composicion',/Paracetamol/]]){
    let called=false;
    const consult=withKey({findProduct:async()=>product,generate:async request=>{
      called=true;assert.equal(JSON.parse(request.input).fichaActual.nombre,product.nombre);
      return generated({temas:['producto'],detalle,fichaActual:true,cantidadSolicitada:2});
    }});
    const result=await run(consult,pregunta,{temaAnterior:'producto',referencia:item.id});
    assert.ok(called);assert.match(result.texto,answer);assert.equal(result.cantidadSolicitada,undefined);
  }
});
test('entiende sirbe, evita adivinar y mantiene la derivación para dosis mal escritas',async()=>{
  const current={...item,descripcion:'Solución de limpieza.'};
  const consult=createConsultation({key:'',findProduct:async()=>current,products:async()=>({items:[]})});
  const ctx={temaAnterior:'producto',referencia:item.id};
  assert.match((await run(consult,'pa k sirbe esto?',ctx)).texto,/limpieza/);
  assert.equal((await run(consult,'ke docis le doy a mi bb?',ctx)).tema,'salud');
});
test('busca una marca corregida por el intérprete sólo si se parece al nombre escrito',async()=>{
  const product={...item,nombre:'Crema Eucerin',descripcion:'Crema hidratante corporal.'};
  const consult=withKey({products:async q=>({items:q==='eucerin'?[product]:[]}),generate:async()=>generated({temas:['producto'],producto:'eucerin',detalle:'uso'})});
  const similar=await run(consult,'oye pana y ese eucerim qué hace');
  assert.equal(similar.visualSummary.items[0].nombre,'Crema Eucerin');assert.equal(similar.referencia,null);
  assert.equal((await run(consult,'oye pana y ese jabón qué hace')).referencia,null);
});
test('recuerda el producto aunque el modelo devuelva solamente el tema',async()=>{
  const ctx={temaAnterior:'producto',referencia:item.id};
  for(const key of ['', 'test']){
    const consult=createConsultation({key,findProduct:async()=>item,products:async()=>({items:[]}),generate:async()=>generated({temas:['producto']})});
    assert.match((await run(consult,'pana y esa cosita, de qué tamaño viene?',ctx)).texto,/Caja/);
  }
});
test('contesta existencias de la ficha actual y distingue una unidad, agotado y sólo consulta',async()=>{
  let product={...item,stock:1};
  const consult=createConsultation({key:'',products:async q=>({items:q==='eucerin'?[product]:[]}),findProduct:async id=>id===item.id?product:null});
  const first=await run(consult,'¿Cuántas unidades de Eucerin hay?');
  assert.equal(first.referencia,item.id);assert.match(first.texto,/1 unidad disponible/);
  const context={temaAnterior:'producto',referencia:item.id};
  product={...product,stock:0};
  assert.match((await run(consult,'¿Y cuántas quedan?',context)).texto,/0 unidades|agotado/i);
  product={...product,soloConsulta:true,stock:88};
  const unknown=await run(consult,'¿Cuántas unidades hay?',context);
  assert.match(unknown.texto,/consult|confirmar/i);assert.doesNotMatch(unknown.texto,/88|agotado/i);
  assert.match((await run(consult,'¿Cuántas unidades hay?')).texto,/qué producto/i);
});

test('responde ubicación y datos de la presentación con el servicio de lenguaje desconectado',async()=>{
  const consult=createConsultation({key:'',products:async()=>({items:[]}),findProduct:async()=>item});
  assert.match((await run(consult,'¿Dónde está la tienda?')).texto,/Consulab.*Puerto Quito/);
  assert.match((await run(consult,'¿Qué presentación tiene?',{temaAnterior:'producto',referencia:item.id})).texto,/Caja/);
});

test('interpreta dos temas coloquiales y solo devuelve información propia',async()=>{
  const consult=withKey({generate:async request=>{
    assert.equal(request.model,'gemini-3.5-flash-lite');
    assert.match(request.system_instruction,/Ecuador/);
    return generated({temas:['horario','entrega'],texto:'Dato inventado'});
  }});
  const reply=await run(consult,'ñaño, ¿hasta qué hora atienden y hacen envíos?');
  assert.equal(reply.origen,undefined);assert.match(reply.texto,/19:00/);assert.match(reply.texto,/dirección/);assert.doesNotMatch(reply.texto,/inventado/);
});
test('recupera el catálogo antes de Gemini, limita contexto y muestra datos actuales',async()=>{
  let lookedUp=false;
  const consult=withKey({products:async q=>{assert.equal(q,'paracetamol');lookedUp=true;return {items:[item]};},generate:async request=>{
    assert.ok(lookedUp);
    const context=JSON.parse(request.input);
    assert.equal(context.historial.length,6);
    assert.deepEqual(context.inventario[0],{nombre:item.nombre,principioActivo:'Paracetamol',presentacion:'Caja',precio:1.4,stock:2,requiereReceta:false,restriccion:''});
    return generated({temas:['producto']});
  }});
  const result=await run(consult,'¿Tienen parasetamol?',{historial:Array(8).fill('catalogo')});
  assert.equal(result.origen,undefined);assert.match(result.texto,/Paracetamol/);assert.match(result.texto,/Caja/);assert.match(result.texto,/1\.40/);assert.match(result.texto,/2 unidades/);
});
test('una repregunta relee la ficha y conserva las restricciones superpuestas',async()=>{
  const consult=createConsultation({key:'',products:async()=>({items:[item]}),findProduct:async id=>{assert.equal(id,item.id);return {...item,soloConsulta:true,requiereReceta:true};}});
  const first=await run(consult,'bro, ¿a cómo sale el gel?');
  const next=await run(consult,'¿Y ahora?',{temaAnterior:first.tema,referencia:first.referencia});
  assert.match(next.texto,/Consulta precio/);assert.match(next.texto,/receta/i);assert.doesNotMatch(next.texto,/1\.40/);
});
test('consultas sensibles, ajenas y clínicas reciben orientación local',async()=>{
  let calls=0;const consult=withKey({generate:()=>{calls++;}});
  for(const question of ['mi correo es a@example.ec','mi cédula es 1234567890','¿qué dosis tomo?','cuéntame un chiste','¿qué antibiótico me tomo?','tengo dolor de pecho']){
    assert.equal((await run(consult,question)).origen,undefined);
  }
  assert.match((await run(consult,'¿qué antibiótico me tomo?')).texto,/receta/i);
  assert.match((await run(consult,'¿qué dosis de amoxisilina tomo?')).texto,/receta/i);
  assert.match((await run(consult,'tengo dolor de pecho')).texto,/urgenc|emergenc/i);
  for(const question of ['pastilla pal dolor de cabeza','algo pa la gripe'])assert.match((await run(consult,question)).texto,/farmacéutico/);
  assert.equal(calls,0);
});
test('saludos y horarios siguen disponibles sin Gemini',async()=>{
  const consult=createConsultation({key:''});
  assert.match((await run(consult,'¡Buenas tardes, Goti!')).texto,/Hola/);
  const first=await run(consult,'¿Atienden y hacen entregas a domicilio?');
  assert.match(first.texto,/19:00/);assert.match(first.texto,/domicilio/);
  const thanks=await run(consult,'Gracias, pana',{temaAnterior:first.tema});
  assert.match(thanks.texto,/Con gusto/);
  assert.match((await run(consult,'¿Y el domingo?',{temaAnterior:thanks.tema})).texto,/domingo queda fuera/);
});
test('las coincidencias por descripción y los artículos restringidos no se ofrecen para un síntoma',async()=>{
  const consult=createConsultation({key:'',products:async()=>({items:[item,{...item,nombre:'Otro',principioActivo:null},{...item,nombre:'Restringido',controlado:true}]})});
  const result=await run(consult,'una pastilla pal dolor de cabeza');
  assert.match(result.texto,/Producto A/);assert.doesNotMatch(result.texto,/Otro|Restringido/);
});
test('un término inventado por el modelo no dispara búsquedas ni aparece en la respuesta',async()=>{
  const queries=[];
  const consult=withKey({products:async q=>{queries.push(q);return {items:[]};},generate:()=>generated({temas:['producto'],producto:'inventado'})});
  const result=await run(consult,'¿Cuánto cuesta el gel?');
  assert.deepEqual(queries,['gel']);assert.doesNotMatch(result.texto,/inventado/);
});
test('429 usa la guía local y evita volver a gastar cuota durante la espera',async()=>{
  let calls=0;const consult=withKey({generate:()=>{calls++;throw Object.assign(Error(),{status:429});}});
  for(let i=0;i<2;i++){const reply=await run(consult,'¿Hacen envíos a domicilio?');assert.equal(reply.origen,undefined);assert.match(reply.texto,/cobertura/);assert.doesNotMatch(reply.texto,/Gemini|Google|asistente con IA/i);}
  assert.equal(calls,1);
});
test('el SDK oficial genera la petición REST de Gemini y reconoce un error HTTP 429',async t=>{
  const statuses=[200,429];
  const transport=t.mock.method(globalThis,'fetch',async(input,init)=>{
    const url=new URL(typeof input==='string'||input instanceof URL?input:input.url);
    assert.equal(url.hostname,'generativelanguage.googleapis.com');
    assert.match(url.pathname,/\/interactions$/);
    const status=statuses.shift();
    if(status===429)return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED',message:'quota'}},{status});
    const payload=await input.clone().json();
    assert.equal(payload.model,'gemini-3.5-flash-lite');
    assert.equal(payload.store,false);
    assert.equal(payload.response_format.mime_type,'application/json');
    assert.equal(payload.response_format.schema.type,'object');
    assert.ok(payload.system_instruction.length);
    return Response.json({status:'completed',steps:[
      {type:'thought',content:[{type:'text',text:'Texto interno que debe omitirse'}]},
      {type:'model_output',content:[{type:'text',text:JSON.stringify({temas:['ubicacion']})}]}
    ]});
  });
  const consult=withKey({});
  assert.equal((await run(consult,'¿Dónde quedan?')).tema,'ubicacion');
  assert.match((await run(consult,'¿Dónde quedan?')).texto,/Puerto Quito/);
  assert.match((await run(consult,'¿Dónde quedan?')).texto,/Puerto Quito/);
  assert.equal(transport.mock.callCount(),2);
});
test('respeta GEMINI_MODEL de Render al crear el controlador',async()=>{
  const prior=process.env.GEMINI_MODEL;
  try{
    process.env.GEMINI_MODEL='modelo-del-entorno';
    const consult=withKey({generate:req=>{assert.equal(req.model,'modelo-del-entorno');return generated({temas:['horario']});}});
    assert.equal((await run(consult,'horario')).tema,'horario');
  }finally{if(prior===undefined)delete process.env.GEMINI_MODEL;else process.env.GEMINI_MODEL=prior;}
});
test('normaliza nombres fonéticos de Ecuador sin alterar la concentración',async()=>{
  for(const [typed,expected] of Object.entries({parasetamol:'paracetamol',ivoprofeno:'ibuprofeno',ibuprofeno:'ibuprofeno',amoxisilina:'amoxicilina',loratadina:'loratadina',omeprasol:'omeprazol'})){
    const consult=createConsultation({key:'',products:async q=>{assert.equal(q,expected+' 500 mg');return {items:[item]};}});
    assert.equal((await run(consult,'¿Tienen '+typed+' 500 mg?')).referencia,item.id);
  }
});
test('reconoce expresiones de síntomas sin enviar información clínica al proveedor',async()=>{
  const consult=withKey({generate:()=>assert.fail('consulta externa inesperada')});
  for(const [phrase,reply] of [['algo pal dolor de panza',/abdom|barriga/i],['algo pal dolor de barriga',/abdom|barriga/i],['pastilla pa la gripe',/gripe/i],['pastilla pa la resfrío',/resfrío|gripe/i],['algo pal chuchaqui',/chuchaqui|resaca/i],['crema pa quemaduras',/quemadura/i],['jarabe pa la tos seca',/tos seca/i]]){
    const result=await run(consult,phrase);
    assert.equal(result.origen,undefined);assert.equal(result.tema,'salud');assert.match(result.texto,reply);assert.match(result.texto,/farmacéutico/i);
  }
});
test('resuelve precio, receta, jarabe y cantidad sin perder la referencia ni adivinar unidades',async()=>{
  const base={...item,requiereReceta:true},context={temaAnterior:'producto',referencia:item.id};
  const syrup={...base,id:'p2',nombre:'Presentación B',presentacion:'Jarabe'};
  const consult=withKey({findProduct:async id=>{assert.equal(id,item.id);return base;},variants:async()=>[syrup],generate:()=>generated({temas:['otro']})});
  for(const [phrase,pattern] of [['¿cuánto vale?',/\$1\.40/],['¿necesito receta?',/requiere receta/i],['¿tienen de 500?',/unidad|mg o ml/i]]){
    const result=await run(consult,phrase,context);assert.match(result.texto,pattern);assert.equal(result.referencia,item.id);
  }
  assert.equal((await run(consult,'¿hay en jarabe?',context)).referencia,syrup.id);
  assert.match((await run(consult,'¿hay en jarabe?',{temaAnterior:'producto'})).texto,/nombre|producto|referencia/i);
});
test('rechaza un historial manipulado y recupera la guía ante respuestas inválidas',async()=>{
  for(const generate of [()=>generated({temas:['update-product']}),()=>({status:'incomplete',output_text:'{}'}),()=>Promise.reject(Error('offline'))]){
    const consult=withKey({generate});
    for(const [q,extra] of [['x'.repeat(301),{}],['hola',{rol:'admin'}],['hola',{temaAnterior:'inventado'}],['hola',{referencia:42}],['hola',{historial:['secreto@example.com']}]])
      await assert.rejects(run(consult,q,extra),{code:'INVALID_QUESTION'});
    assert.match((await run(consult,'¿Hacen envíos a domicilio?')).texto,/cobertura/);
  }
});

test('Goti muestra fichas públicas con una errata y no identifica al proveedor en la respuesta',async()=>{
  const row={...item,id:'solar',nombre:'Eucerin',imagen:'assets/images/solar.webp'};
  const consult=withKey({products:async q=>({items:q==='euserin'?[row]:[],aproximadas:true}),generate:()=>generated({temas:['producto']})});
  const answer=await run(consult,'Oye, busco Euserin porfa');
  assert.equal(answer.visualSummary.items[0].id,'solar');
  assert.equal(answer.visualSummary.items[0].imagen,row.imagen);
  assert.equal(answer.visualSummary.items[0].proveedorId,undefined);
  assert.equal(answer.origen,undefined);
  assert.match((await run(consult,'¿Quién ganó el fútbol?')).texto,/fuera de mis límites/i);
});

test('un pedido coloquial propone la cantidad y relee la última ficha sin escribir inventario',async()=>{
  const consult=withKey({products:async q=>{assert.equal(q,'eucerin');return {items:[item]};},findProduct:async id=>id===item.id?item:null,
    generate:async()=>generated({temas:['carrito']})});
  const first=await run(consult,'ponme dos Eucerin al carrito porfa');
  assert.equal(first.cantidadSolicitada,2);assert.equal(first.referencia,item.id);
  const polite=await run(consult,'Pana, quisiera llevar un par de Eucerin porfa');
  assert.equal(polite.cantidadSolicitada,2);assert.equal(polite.referencia,item.id);
  const next=await run(consult,'agrégame dos de ese',{temaAnterior:'producto',referencia:item.id});
  assert.equal(next.cantidadSolicitada,2);assert.equal(next.visualSummary.items[0].id,item.id);
});
test('Gemini puede proponer unidades en lenguaje libre, sin seleccionar entre fichas ambiguas',async()=>{
  const consult=withKey({products:async q=>q==='eucerin'?{items:[item,{...item,id:'p2'}]}:{items:[]},
    generate:async()=>generated({temas:['producto'],producto:'eucerin',cantidadSolicitada:2})});
  const reply=await run(consult,'pana, quiero llevar un par de Eucerin');
  assert.equal(reply.cantidadSolicitada,2);assert.equal(reply.referencia,null);assert.equal(reply.visualSummary.items.length,2);
});

test('la intención de compra conserva la concentración y rechaza cantidades fuera del rango',async()=>{
  let reads=0;
  const consult=createConsultation({key:'',products:async q=>{reads++;assert.equal(q,'ibuprofeno 400 mg');return {items:[item]};}});
  const result=await run(consult,'agrégame un par de ivoprofeno 400 mg porfa');
  assert.equal(result.cantidadSolicitada,2);assert.equal(reads,1);
  for(const q of ['ponme 0 Eucerin','ponme 100 Eucerin','ponme -2 Eucerin','ponme 1,5 Eucerin']){
    const denied=await run(consult,q);assert.equal(denied.cantidadSolicitada,undefined);assert.match(denied.texto,/entre 1 y 99/);
  }
  assert.equal(reads,1);
});
