const aula=location.pathname.startsWith('/reto1/');
const {mascotaController}=await import(aula?'/controllers/mascota.js':'../src/controllers/mascota.js');
mascotaController({soloConsulta:true});
