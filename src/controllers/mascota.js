const ASSETS=new URL('../assets/mascotas/',import.meta.url);
import {createCustomerCommandExecutor,productSelection} from './customer-command.mjs';
import {companionControls,disableCompanionControls} from './companion-controls.js';
import {catalog} from '../models/catalog.js';
import {cart} from '../models/cart.js';
import {auth} from '../models/auth.js';
import {apiUrl} from '../config.js';
// Order data and its module load only when the customer asks for that summary.
const orders={mine:(...args)=>import('../models/orders.js').then(module=>module.orders.mine(...args))};
import {events} from '../models/events.js';
const PEOPLE={farmi:'Farmi',boti:'Boti',goti:'Goti'};
const STORED_CHARACTER='farmacia-companion';

const CONTROL_ACTIONS=new Map([['#show-register','#register-nombre'],['#checkout-next','#delivery-form input:not([type=hidden])']]);
/** Fixed navigation controls only: never submit a purchase or change cart contents. */
export function activateMascotaAction(href,doc=document){
  if(!CONTROL_ACTIONS.has(href))return false;
  const target=doc.getElementById(href.slice(1));
  if(!target||target.disabled||target.closest('[hidden], [inert], [aria-disabled="true"]'))return true;
  target.click();
  const focus=doc.querySelector(CONTROL_ACTIONS.get(href));
  if(focus&&!focus.disabled&&!focus.closest('[hidden], [inert]'))focus.focus();
  return true;
}
function stored(key){try{return localStorage.getItem(key);}catch(_){return null;}}
function remember(key,value){try{localStorage.setItem(key,value);}catch(_){}}
function cartCount(){try{const mvc=JSON.parse(localStorage.getItem('farmacia-mvc-carrito')||'{}');const local=JSON.parse(localStorage.getItem('farmacia-reina-cart')||'{}');return [...Object.values(mvc),...Object.values(local?.items||{})].reduce((sum,value)=>sum+(Number.isInteger(value)&&value>0?value:0),0);}catch(_){return 0;}}
function pageContext(){const path=location.pathname.split('/').pop()||'index.html',page=document.body.dataset.page,section=location.hash.slice(1),map={'index.html':page==='home'?'home':'home','catalogo.html':'catalog','producto.html':'product','comparar.html':'compare','checkout.html':'checkout','cuenta.html':'account','pedidos.html':'orders','ayuda.html':'help','pagos.html':'payments'};if(path==='index.html'&&['servicios','promos','ubicacion','contacto','featured-title'].includes(section))return section==='promos'?'promotions':section==='ubicacion'||section==='contacto'?'contact':'home';return map[path]||({'home':'home','catalog':'catalog','product':'product','compare':'compare','checkout':'checkout','account':'account','orders':'orders','help':'help','payments':'payments'}[page]||'home');}

/** Only explicit commands run in the user's session. */
export async function mascotaController({administration=false,courier=false,soloConsulta=false,store,command,questions,greeting,onMount}={}){
  const staff=administration||courier;
  const tag=administration?'farmacia-admin-companion':'farmacia-mascota';
  if(document.querySelector(tag))return;
  const style=document.createElement('link');style.rel='stylesheet';style.href=new URL('widget.css',ASSETS).href;
  const responsiveStyle=document.createElement('link');responsiveStyle.rel='stylesheet';responsiveStyle.href=new URL('widget-responsive.css',ASSETS).href;
  const conversationStyle=document.createElement('link');conversationStyle.rel='stylesheet';conversationStyle.href=new URL('conversation.css',ASSETS).href;
  const host=document.createElement(tag);
  const root=host.attachShadow({mode:'open'});
  root.append(style,responsiveStyle,conversationStyle);
  const template=document.createElement('template');
  template.innerHTML=`<div class="companion"><section class="panel" id="panel" aria-labelledby="title" hidden><header><div><span class="eyebrow">${courier?"TU ASISTENTE DE REPARTO":administration?"ASISTENTE DE ADMINISTRACIÓN":"TU COMPAÑERO DE FARMACIA"}</span><h2 id="title">Goti te acompaña</h2><p>${courier?"Pedidos, rutas y entrega":administration?"Catálogo, pedidos y entregas":"Ayuda para navegar y preparar tu compra"}</p></div><button class="close" id="close" aria-label="Cerrar ayuda" type="button">×</button></header><div class="preferences"><label>Compañero<select id="character"><option value="farmi">Farmi</option><option value="boti">Boti</option><option value="goti">Goti</option></select></label></div><div class="messages" id="messages" role="log" tabindex="0" aria-label="${courier?"Ayuda de reparto":administration?"Asistente de administración":"Ayuda de la farmacia"}" aria-live="polite"></div><nav class="shortcuts" id="shortcuts" aria-label="Preguntas rápidas de esta sección"></nav><form id="form"><label for="input" class="sr-only">¿Qué necesitas?</label><input id="input" maxlength="${administration?3000:300}" autocomplete="off" placeholder="${administration?"Ej. actualiza precio de…":"¿Qué necesitas?"}" required><button type="submit" aria-label="Enviar consulta">↑</button></form><p class="local-note">${courier?"Ayuda con tus entregas":administration?"Los cambios usan tu sesión y requieren confirmación":"Evita compartir datos personales o de salud."}</p></section><div class="bubble" id="bubble" role="status" hidden></div><button class="avatar" id="avatar" type="button" aria-label="Haz saltar a Goti"><canvas id="canvas" width="192" height="208" aria-hidden="true"></canvas></button><button class="launcher" id="launcher" type="button" aria-label="${courier?"Abrir ayuda de reparto":administration?"Abrir asistente administrativo":"Abrir ayuda de la farmacia"}" aria-expanded="false" aria-controls="panel"><span class="online" aria-hidden="true"></span><span id="launcher-label">${courier?"Ayuda de reparto":administration?"Ayuda administrativa":"¿Te ayudo?"}</span><span aria-hidden="true">↗</span></button></div>`;
  root.append(template.content.cloneNode(true));document.body.append(host);
  const find=selector=>root.querySelector(selector);
  const shortcut=document.createElement('button');
  shortcut.type='button';shortcut.className='skip-link';shortcut.textContent='Consultar a Goti';
  document.querySelector('a.skip-link')?.after(shortcut);
  let returnFocus=find('#launcher');
  shortcut.addEventListener('click',()=>open(true,shortcut));
  const pageProduct=pageContext()==='product'?new URLSearchParams(location.search).get('id'):null;
  let reference=pageProduct&&/^[a-z0-9-]{1,80}$/i.test(pageProduct)?pageProduct:null;
  let previousTopic=reference?'producto':null,topicHistory=[];
  const canvas=find('#canvas');let context;try{context=canvas.getContext('2d');}catch{context=null;}
  // SVG keeps the same atlas and animation usable when Canvas is unavailable.
  const ns='http://www.w3.org/2000/svg',fallback=document.createElementNS(ns,'svg'),crop=document.createElementNS(ns,'svg'),portrait=document.createElementNS(ns,'image');
  fallback.id='sprite-fallback';fallback.setAttribute('viewBox','0 0 192 208');fallback.setAttribute('aria-hidden','true');fallback.setAttribute('hidden','');
  for(const [name,value]of Object.entries({x:8,y:17.333,width:176,height:190.667,overflow:'hidden'}))crop.setAttribute(name,value);
  crop.append(portrait);fallback.append(crop);find('#avatar').append(fallback);
  const images=new Map();
  let selected=stored(STORED_CHARACTER)||'goti';if(!PEOPLE[selected])selected='goti';
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  try{localStorage.removeItem('farmacia-motion');}catch{}
  host.dataset.motion='active';
  let manifest=null,state='idle',frame=0,elapsed=0,remaining=Infinity,lastTime=0,offset=0,fallbackAfter=0;
  let bubbleTimer=null,refreshTimer=null;
  let lastCartCount=cartCount();
  const quickQuestions={
    home:[['¿Qué productos tienen?','productos'],['¿Cómo hago mi pedido?','carrito'],['¿Dónde queda la farmacia?','ubicacion']],
    catalog:[['Buscar un producto','productos'],['Explorar secciones','secciones'],['Comparar productos','comparar']],
    product:[['¿Qué información tiene este producto?','detalle'],['¿Cómo agrego al carrito?','agregar'],['¿Puedo comparar alternativas?','comparar']],
    promotions:[['¿Cómo aplican los descuentos?','promociones'],['Ver productos en oferta','productos'],['Consultar disponibilidad','whatsapp']],
    compare:[['¿Qué debo comparar?','comparar'],['Buscar otro producto','productos'],['Revisar mi carrito','carrito']],
    checkout:[['¿Cómo cambio cantidades?','cantidades'],['¿Cómo completo mi pedido?','pedido'],['Hablar con la farmacia','whatsapp']],
    account:[['¿Cómo creo mi cuenta?','registro'],['¿Para qué necesito una cuenta?','cuenta'],['Comprar sin cuenta','invitado']],
    orders:[['¿Cómo reviso el estado?','estado pedido'],['¿Necesitas ayuda con una entrega?','whatsapp'],['Volver al catálogo','productos']],
    payments:[['¿Cómo puedo pagar?','pago'],['Pagar mi pedido','pago'],['Hablar con la farmacia','whatsapp']],
    help:[['¿Cuál es el horario?','horario'],['Contactar por WhatsApp','whatsapp'],['Buscar un producto','productos']],
    contact:[['¿Cuál es el horario?','horario'],['Abrir ubicación','ubicacion'],['Contactar por WhatsApp','whatsapp']],
  };
  let currentContext=pageContext();
  let currentSignature=pageContext();
  function productName(){return document.querySelector('#product-detail h1')?.textContent.trim()||document.querySelector('h1')?.textContent.trim()||'este producto';}
  function contextSignature(){if(administration)return new URLSearchParams(location.search).get('tabla')||'dashboard';const context=pageContext();return context==='product'?`${context}:${productName()}`:context;}
  function refreshQuickQuestions(){
    currentSignature=contextSignature();
    if(staff){const nav=find('#shortcuts');nav.replaceChildren();for(const option of questions?.()||[]){const button=document.createElement('button');button.type='button';button.textContent=option.label;button.addEventListener('click',()=>option.reply?append(option.reply):send(option.text));nav.append(button);}return;}
    currentContext=pageContext();
    currentSignature=contextSignature();
    const options=[...(quickQuestions[currentContext]||quickQuestions.home)];
    if(currentContext==='product'&&document.querySelector('#product-detail h1'))options[0]=[`Info de ${productName().slice(0,25)}`,'detalle'];
    const nav=find('#shortcuts');nav.replaceChildren();
    for(const [label,intent] of options){const button=document.createElement('button');button.type='button';button.setAttribute('data-quick-question',intent);button.textContent=label;button.addEventListener('click',()=>runQuickQuestion(intent));nav.append(button);}
  }
  function runQuickQuestion(intent){
    if(intent==='secciones'){location.href='index.html#servicios';return;}
    if(intent.startsWith('categoria:')){location.href=`catalogo.html?category=${encodeURIComponent(intent.split(':')[1])}`;return;}
    if(intent==='agregar'){const target=document.querySelector('#detail-add-button, #detail-add-form, [data-add]');target?.scrollIntoView({behavior:'smooth',block:'center'});target?.focus();}
    if(intent==='carrito'){const target=document.querySelector('.shop-cart');target?.setAttribute('aria-label','Abrir mi carrito');}
    if(intent==='comparar'){document.querySelector('#compare-picks')?.scrollIntoView({behavior:'smooth',block:'center'});}
    const actions={productos:'Quiero buscar productos',carrito:'Quiero revisar mi carrito',horario:'¿Cuál es el horario?',ubicacion:'¿Dónde queda la farmacia?',comparar:'Quiero comparar productos',promociones:'¿Cómo funcionan las promociones?',agregar:'¿Cómo agrego este producto al carrito?',detalle:'¿Qué información tiene este producto?',cantidades:'¿Cómo cambio las cantidades de mi pedido?',pedido:'¿Cómo completo mi pedido?',registro:'¿Cómo creo una cuenta?',cuenta:'¿Para qué necesito una cuenta?',invitado:'¿Puedo comprar sin cuenta?','estado pedido':'¿Cómo reviso el estado de mis pedidos?',whatsapp:'Quiero contactar por WhatsApp'};
    if(intent==='detalle'){send('¿Tienen '+productName()+'?');return;}
    send(actions[intent]||intent);
  }

  function image(src){if(!images.has(src)){const value=new Image();if(src.startsWith('sprites/'))value.fetchPriority='low';value.src=new URL(src,ASSETS).href;images.set(src,value);}return images.get(src);}
  function character(){return manifest?.characters.find(item=>item.id===selected);}
  function clip(){return character()?.states?.[state];}
  function setState(next,options={}){
    if(reducedMotion.matches&&/^(jumping|running)/.test(next))next='waving';
    const nextClip=character()?.states?.[next];if(!nextClip)return false;
    state=next;frame=0;elapsed=0;
    remaining=options.loop||next==='idle'?Infinity:nextClip.durations.reduce((sum,value)=>sum+value,0)*(options.loops||2);
    host.dispatchEvent(new CustomEvent('mascota:state',{detail:{character:selected,state},bubbles:true}));
    return true;
  }
  function setCharacter(id){
    if(!PEOPLE[id])return false;selected=id;remember(STORED_CHARACTER,id);
    find('#character').value=id;find('#title').textContent=`${PEOPLE[id]} ${administration?'te ayuda a gestionar':'te acompaña'}`;
    find('#avatar').setAttribute('aria-label',`Haz saltar a ${PEOPLE[id]}`);
    fallbackAfter=performance.now()+3000;state='idle';frame=0;elapsed=0;remaining=Infinity;
    setState('waving',{loops:1});
    host.dispatchEvent(new CustomEvent('mascota:character',{detail:{id,name:PEOPLE[id]},bubbles:true}));
    return true;
  }
  function sayBubble(text){
    clearTimeout(bubbleTimer);find('#bubble').textContent=text;find('#bubble').hidden=false;
    bubbleTimer=setTimeout(()=>{find('#bubble').hidden=true;},4000);
  }
  function open(value,trigger=find('#launcher')){
    if(value&&find('#panel').hidden)returnFocus=trigger;
    refreshQuickQuestions();
    find('#panel').hidden=!value;find('#launcher').setAttribute('aria-expanded',String(value));
    find('#launcher-label').textContent=value?'Cerrar ayuda':courier?'Ayuda de reparto':administration?'Ayuda administrativa':'¿Te ayudo?';
    if(value){find('#bubble').hidden=true;setState('waving',{loops:1});find('#input').focus();}
    else (returnFocus?.isConnected?returnFocus:find('#launcher')).focus();
  }
  function append(text,type='bot',actions=[]){
    const message=document.createElement('div');message.className=`message ${type}`;
    const paragraph=document.createElement('p');paragraph.textContent=text;message.append(paragraph);
    if(actions.length){const links=document.createElement('div');links.className='message-links';for(const action of actions){const link=document.createElement('a');link.textContent=action.label;link.href=action.href;if(action.external){link.target='_blank';link.rel='noopener noreferrer';}links.append(link);}message.append(links);}
    find('#messages').append(message);find('#messages').scrollTop=find('#messages').scrollHeight;return message;
  }
  // Native links keep Enter support. Delegate only the two explicitly allowed actions.
  find('#messages').addEventListener('click',event=>{
    const link=event.target.closest('.message-links a');
    if(link&&activateMascotaAction(link.getAttribute('href')))event.preventDefault();
  });
  const customerCart=store?.cart||cart;
  const executeCustomer=staff?command:createCustomerCommandExecutor({catalog:store?.catalog||catalog,cart:customerCart,orders:store?null:orders,session:()=>auth.user,allowed:product=>!globalThis.Farmacia.pharmacyPolicy.requiresProfessionalReview(product),navigate:href=>{location.href=href;}});
  const clearPrivate=()=>{for(const card of root.querySelectorAll('.companion-order'))card.closest('.message')?.remove();};
  if(!staff){events.addEventListener('session:expired',clearPrivate);events.addEventListener('session:changed',clearPrivate);}
  let commandBusy=false;
  async function send(text,display){
    if(commandBusy)return;
    const message=String(text||'').trim().slice(0,administration?3000:300);
    if(!message)return;
    disableCompanionControls(root);
    append(display||message,'user');
    find('#input').value='';
    const pending=append(PEOPLE[selected]+' está pensando…','thinking');
    commandBusy=true;
    find('#form [type=submit]').disabled=true;
    setState('running',{loop:true});
    try{
      const customerSession=auth.user;
      const result=soloConsulta?null:await executeCustomer(message,{actionsOnly:true});
      if(result){
        if(!staff&&result.visualSummary?.kind==='orders'&&auth.user!==customerSession){
          append('Tu sesión cambió. Abre tu cuenta para consultar tus pedidos.');return;
        }
        companionControls(append(result.text),result,send);
        return;
      }
      if(message.length>300){append('Escribe tu consulta en un máximo de 300 caracteres.');return;}
      const response=await fetch(apiUrl('/goti/consulta'),{method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(15000),headers:{'Content-Type':'application/json'},body:JSON.stringify({pregunta:message,temaAnterior:previousTopic,referencia:reference,historial:topicHistory})});
      if(!response.ok){append(response.status===429?'Espera un minuto antes de volver a preguntar.':'Ahora no puedo responder. Inténtalo de nuevo en un momento.');return;}
      const {data}=await response.json();
      previousTopic=data.tema;reference=data.referencia;topicHistory=[...topicHistory,data.tema].slice(-6);
      const routes={contacto:['Contactar con la farmacia','ayuda.html'],promociones:['Ver ofertas','index.html#promos'],comparar:['Comparar productos','comparar.html'],carrito:['Revisar mi carrito','checkout.html'],seguimiento:['Ver mis pedidos','pedidos.html'],catalogo:['Explorar catálogo','catalogo.html'],cuenta:['Abrir mi cuenta','cuenta.html'],ubicacion:['Ver ubicación','index.html#ubicacion']};
      const link=data.tema==='pago'?['Ver mis pedidos','pedidos.html']:routes[data.tema];
      const item=append(data.texto,'bot',link?[{label:link[0],href:link[1]}]:[]);
      if(data.visualSummary?.items?.length){
        const products=store?data.visualSummary.items.map(store.product):data.visualSummary.items;
        const quantity=data.cantidadSolicitada;
        const adding=!staff&&!soloConsulta&&Number.isInteger(quantity)&&quantity>=1&&quantity<=99;
        const controls=staff||soloConsulta?{visualSummary:data.visualSummary}:productSelection(products,customerCart.read(),false,adding?quantity:1);
        if(adding&&products.length===1&&products[0].id===data.referencia&&controls.fields){
          const proposal=await executeCustomer('seleccionar agregar '+data.referencia+' '+quantity);
          companionControls(append(proposal.text),proposal,send);
          return;
        }
        companionControls(item,controls,send);
      }
    }catch(error){
      append(error instanceof TypeError||error.name==='TimeoutError'?'No pude conectar. Vuelve a intentarlo en un momento.':error.message||'No se pudo completar la consulta.');
    }finally{pending.remove();commandBusy=false;find('#form [type=submit]').disabled=false;setState('review');}
  }
  async function loadManifest(){
    try{
      const response=await fetch(new URL('sprites/manifest.json',ASSETS),{cache:'no-cache'});
      if(!response.ok)return;const next=await response.json();if(next.schema!=='farmacia-companions-1')return;
      manifest=next;for(const item of next.characters){item.imagePath=`${item.atlas}?v=${item.atlasSha256||next.generatedAt}`;}
      if(next.complete && refreshTimer){clearInterval(refreshTimer);refreshTimer=null;}
      if(!clip())setState('idle');
    }catch(_){/* Store navigation remains usable if sprite resources are unavailable. */}
  }
  function tick(time){
    if(!host.isConnected)return;
    const delta=lastTime?Math.min(time-lastTime,80):0;lastTime=time;
    const current=clip();
    if(!document.hidden && current){
      elapsed+=delta;while(elapsed>=current.durations[frame]){elapsed-=current.durations[frame];frame=(frame+1)%current.frames.length;}
      if(Number.isFinite(remaining)){remaining-=delta;if(remaining<=0){offset=0;setState('idle');}}
    }
    const currentFrame=clip(),atlas=character()?.imagePath?image(character().imagePath):null;
    let source=null,rect=null;
    if(currentFrame && atlas?.complete && atlas.naturalWidth){source=atlas;rect=currentFrame.frames[Math.min(frame,currentFrame.frames.length-1)];}
    // Fetch the static portrait only if the atlas is absent, failed or slow.
    else if(!currentFrame || !atlas || atlas.complete || time>=fallbackAfter){const base=image(`art/${selected}-base.png`);if(base.complete&&base.naturalWidth){source=base;rect={x:0,y:0,width:base.naturalWidth,height:base.naturalHeight};}}
    if(context)try{context.clearRect(0,0,192,208);context.imageSmoothingEnabled=false;if(source)context.drawImage(source,rect.x,rect.y,rect.width,rect.height,8+offset,17.333,176,190.667);}catch{context=null;}
    if(!context){canvas.hidden=true;fallback.removeAttribute('hidden');if(source){crop.setAttribute('x',8+offset);crop.setAttribute('viewBox',`${rect.x} ${rect.y} ${rect.width} ${rect.height}`);portrait.setAttribute('href',source.src);portrait.setAttribute('width',source.naturalWidth);portrait.setAttribute('height',source.naturalHeight);}}
    requestAnimationFrame(tick);
  }
  find('#launcher').addEventListener('click',()=>open(find('#panel').hidden));
  find('#close').addEventListener('click',()=>open(false));
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&!find('#panel').hidden){event.preventDefault();open(false);}});
  find('#avatar').addEventListener('click',()=>{setState('jumping',{loops:1});sayBubble(courier?'¡Aquí estoy! Pulsa «Ayuda de reparto» para conversar.':administration?'¡Aquí estoy! Pulsa «Ayuda administrativa» para gestionar.':'¡Aquí estoy! Pulsa «¿Te ayudo?» para conversar.');});
  find('#avatar').addEventListener('pointerenter',()=>{if(state==='idle')setState('waving',{loops:1});});
  find('#avatar').addEventListener('pointermove',event=>{if(state==='jumping')return;const box=canvas.getBoundingClientRect();offset=Math.max(-8,Math.min(8,(event.clientX-box.left-box.width/2)/4));if(Math.abs(offset)>5 && state==='idle')setState(offset>0?'running-right':'running-left',{loops:1});});
  find('#avatar').addEventListener('pointerleave',()=>{offset=0;});
  find('#character').addEventListener('change',event=>setCharacter(event.target.value));
  document.addEventListener('visibilitychange',()=>{lastTime=0;});
  find('#form').addEventListener('submit',event=>{event.preventDefault();send(find('#input').value);});
  refreshQuickQuestions();
  if(administration)document.getElementById('admin-table-choice')?.addEventListener('change',refreshQuickQuestions);
  const questionObserver=new MutationObserver(()=>{const next=contextSignature();if(next!==currentSignature||find('#shortcuts').children.length===0)refreshQuickQuestions();});
  questionObserver.observe(document.body,{subtree:true,childList:true,characterData:true});
  window.addEventListener('hashchange',refreshQuickQuestions);
  window.addEventListener('farmacia:cart',()=>{
    const count=cartCount();
    if(count>lastCartCount){setState('jumping',{loops:1});sayBubble('¡Producto añadido! Puedes revisarlo en tu carrito.');}
    else if(count!==lastCartCount)setState('review',{loops:1});
    lastCartCount=count;
  });
  setCharacter(selected);
  append(greeting||`¡Hola! Soy ${PEOPLE[selected]}. Te ayudo a encontrar productos y a preparar tu compra. Elige una opción o escribe el nombre de un producto.`, 'bot',staff?[]:[{label:'Explorar catálogo',href:'catalogo.html'}]);
  function remove(){clearTimeout(bubbleTimer);clearInterval(refreshTimer);questionObserver.disconnect();events.removeEventListener('session:expired',clearPrivate);events.removeEventListener('session:changed',clearPrivate);window.removeEventListener('hashchange',refreshQuickQuestions);document.getElementById('admin-table-choice')?.removeEventListener('change',refreshQuickQuestions);shortcut.remove();host.remove();if(globalThis.FarmaciaMascota?.open===open)delete globalThis.FarmaciaMascota;}
  onMount?.(remove);
  await loadManifest();if(!host.isConnected)return null;refreshTimer=manifest?.complete?null:setInterval(loadManifest,15000);
  requestAnimationFrame(tick);
  globalThis.FarmaciaMascota=Object.freeze({setCharacter,setState,open,sendMessage:send,getStatus:()=>({character:selected,state,frame,paused:false,open:!find('#panel').hidden,availableStates:Object.keys(character()?.states||{})})});
  return Object.freeze({send,open,remove});
}
