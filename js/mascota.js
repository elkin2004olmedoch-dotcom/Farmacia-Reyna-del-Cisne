const aula=location.pathname.startsWith('/reto1/');
const {mascotaController}=await import(aula?'/controllers/mascota.js':'../src/controllers/mascota.js');
if(aula){
  const {catalog}=await import('/models/catalog.js');
  const app=globalThis.Farmacia;
  const products=await app.repo.loadProducts();
  const byId=new Map(products.map(p=>[p.id,p]));
  const read=()=>app.cart.normalizeStored(app.storage.readCart(),products);
  function save(items){
    if(!app.storage.saveCart(items).saved)throw Error('No pude guardar el carrito. Revisa el almacenamiento del navegador.');
    window.dispatchEvent(new CustomEvent('farmacia:cart',{detail:{fromAssistant:true}}));
  }
  // El archivo sólo admite artículos de su propio catálogo, al mismo precio que la ficha verificada.
  function product(p){
    const local=byId.get(p.id);
    return local&&local.name===p.nombre&&local.price===Number(p.precio)?p:{...p,soloConsulta:true};
  }
  await mascotaController({store:{product,catalog:{find:async id=>product(await catalog.find(id))},cart:{
    read,add(p,quantity){const items=read();save(app.cart.update(items,p.id,(items[p.id]||0)+quantity,products));},
    remove:id=>save(app.cart.remove(read(),id)),clear:()=>save({})
  }}});
}else{
  await mascotaController({soloConsulta:true});
}
