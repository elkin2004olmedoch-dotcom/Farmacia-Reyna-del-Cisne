# Farmacia Reina del Cisne

## Enlaces del proyecto

### 1. Recorrido del aula por reto

| Enlace | Qué puedes ver |
| --- | --- |
| [Reto 1 · tienda estática](https://farmacia-reina-del-cisne-aula.onrender.com/reto1/index.html) | Portada original, catálogo JSON y carrito guardado en el navegador. |
| [Abrir la farmacia del aula](https://farmacia-reina-del-cisne-aula.onrender.com/index.html) | Portada pública para presentar el catálogo, comprar e iniciar sesión como cliente o administrador. |
| [Buscar productos en administración](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=productos) | Busca por nombre en todo el catálogo. Requiere acceso administrativo. |
| [Compras por lote](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=lotes) | Selecciona el proveedor y la fecha, añade los productos recibidos, revisa sus costos y confirma la compra. |
| [Kárdex del aula](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=kardex) | Entradas, salidas y saldo por referencia interna, lote del fabricante o producto. Desde Compras por lote puedes abrir la referencia directamente. Requiere acceso administrativo. |
| [Logs de administración](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=auditoria) | Acciones por administrador y cambios por tabla, con fecha de Ecuador. |
| [Reto 3 · proveedores en Ember](https://farmacia-reina-del-cisne-aula.onrender.com/reto3.html#/proveedores) | Acceso por rol, alta, edición y baja lógica de proveedores. |

### 2. Cómo guarda Ember un proveedor

| Enlace | Qué puedes ver |
| --- | --- |
| [MVC en Ember · Vista](./frontend/reto3/templates/components/supplier-form.hbs#L1) | El formulario muestra los datos del proveedor. Al pulsar **Guardar**, se ejecuta la acción que recibe como `@save`. |
| [Conexión entre la vista y el controlador](./frontend/reto3/templates/proveedores.hbs#L7) | La pantalla de proveedores pasa la acción del controlador al formulario mediante `@save={{this.save}}`. |
| [MVC en Ember · Controlador](./frontend/reto3/controllers.js#L110-L123) | La acción `save` valida el formulario. Si encuentra un error, enfoca el campo que debe corregirse. Si los datos son válidos, llama al modelo. |
| [MVC en Ember · Modelo](./frontend/reto3/models/suppliers.mjs#L9-L21) | El modelo prepara los campos del proveedor y usa el [cliente de la API](./src/models/admin.js#L24) para crear el registro con `POST` o editarlo con `PUT`. |

### 3. API REST y manejo de errores

Para la defensa, muestra primero [cómo el frontend pide información](#cómo-el-frontend-pide-información), luego [cómo guarda un proveedor](#del-botón-guardar-al-endpoint). Completa el recorrido con los [controles del backend](#seguridad-básica-de-la-api) y los [tres riesgos OWASP con sus archivos y pruebas](#tres-riesgos-owasp-y-sus-mitigaciones).

| Enlace | Qué puedes ver |
| --- | --- |
| [API REST · Implementación del CRUD de proveedores](./backend/routes/index.cjs#L78-L83) | El backend usa JavaScript con Node.js y Express. Estas rutas comprueban la sesión y el rol antes de consultar, crear, editar o dar de baja proveedores. Prisma conecta el backend con la base de datos. |
| [Patrón MVC · Modelo que guarda el proveedor en la base de datos](./backend/models/proveedores.cjs#L17) | El [controlador](./backend/controllers/inventario.cjs#L11) recibe los datos validados y llama al modelo. El modelo ejecuta `db.proveedor.create({data})` con el [cliente Prisma compartido](./backend/models/db.cjs#L3). Así el formulario puede cambiar sin modificar la consulta a la base. |
| [Frontend · Configuración de la API](./frontend/config.js#L2-L7) | Aquí se define el origen y se construyen las rutas bajo `/api`. El [cliente Fetch](./src/models/api.js#L21) usa esa URL para enviar cada petición. |
| [API REST · Ver un producto en JSON](https://farmacia-reina-del-cisne-aula.onrender.com/api/productos/solar) | Consulta pública de la ficha de Eucerin. |
| [API REST · Dónde se devuelve un error en JSON](./backend/middleware/errors.cjs#L17) | Si falta la sesión, el [control de acceso genera el error 401](./backend/middleware/auth.cjs#L11). El manejador devuelve el estado HTTP, el código, el mensaje y el identificador de la petición. |

#### Cómo el frontend pide información

1. **Abrir la pantalla.** La [ruta de Ember](./frontend/reto3/app.js#L39-L40) llama a `suppliers.list()`. El [modelo del frontend](./frontend/reto3/models/suppliers.mjs#L20) solicita la primera página de proveedores.
2. **Enviar la consulta.** El [cliente administrativo](./src/models/admin.js#L10) prepara la ruta y [Fetch](./src/models/api.js#L21) envía `GET /api/admin/proveedores?page=1&pageSize=20` al mismo dominio.
3. **Leer la base de datos.** La [ruta GET de Express](./backend/routes/index.cjs#L78) comprueba sesión, rol y paginación. El [controlador](./backend/controllers/inventario.cjs#L9) llama al [modelo de Prisma](./backend/models/proveedores.cjs#L15), que lee los registros de esa página y cuenta el total.
4. **Mostrar la respuesta.** El controlador devuelve los datos en JSON. El [cliente lee la respuesta](./src/models/api.js#L45-L54) y la [plantilla de Ember](./frontend/reto3/templates/proveedores.hbs#L18) recorre los registros para mostrarlos.

Para verlo en el aula, inicia sesión como administrador, abre **F12 → Red → Fetch/XHR** y recarga [Proveedores](https://farmacia-reina-del-cisne-aula.onrender.com/reto3.html#/proveedores). Selecciona la petición GET y abre **Respuesta** para ver los registros en `data.items` y el total en `data.total`.

#### Del botón Guardar al endpoint

1. **Origen.** Al guardar un proveedor nuevo, Ember valida el formulario y entrega sus campos al modelo. [Acción del formulario](./frontend/reto3/controllers.js#L110-L123)
2. **Salida del navegador.** El cliente elige `POST`, convierte los datos a JSON y los envía con Fetch al mismo dominio. En el aula el destino es `POST https://farmacia-reina-del-cisne-aula.onrender.com/api/admin/proveedores`. [Elección del método](./src/models/admin.js#L24) · [Construcción de la URL](./frontend/config.js#L4-L6) · [Envío con Fetch](./src/models/api.js#L21)
3. **Entrada al backend.** Express lee el JSON y monta las rutas bajo `/api`. El router recibe `POST /admin/proveedores`, verifica la sesión, exige el rol de administrador y valida los campos antes de llamar al controlador. [Entrada de Express](./backend/app.cjs#L26-L28) · [Endpoint que recibe el POST](./backend/routes/index.cjs#L79)
4. **Escritura y respuesta.** Prisma crea el proveedor en la base. Express responde `201 Created` con el registro en JSON. Ember muestra «Proveedor creado.» y actualiza el listado. [Escritura con Prisma](./backend/models/proveedores.cjs#L17) · [Respuesta HTTP](./backend/controllers/inventario.cjs#L11) · [Actualización en Ember](./frontend/reto3/controllers.js#L122-L134)

Para observarlo en el aula, abre las herramientas del navegador, selecciona **Red → Fetch/XHR**, guarda un proveedor de práctica y selecciona la petición **POST**. En **Encabezados** aparecen la URL y el estado, en **Carga útil** los campos enviados y en **Respuesta** el registro creado.

#### Seguridad básica de la API

**Middleware de Express.** La [carpeta de middleware](./backend/middleware/) contiene controles reutilizados por las rutas. En la [ruta de alta de proveedores](./backend/routes/index.cjs#L79), Express ejecuta primero `auth` (sesión), luego `admin` (rol) y después los validadores. Cada control llama a `next()` para continuar. El [validador final](./backend/middleware/validation.cjs#L12-L16) deja los campos aceptados en `req.input` para el controlador. Si falla un control, el [middleware de errores](./backend/middleware/errors.cjs#L4-L17) responde en JSON.

| Control | Dónde verlo en el código |
| --- | --- |
| Inicio de sesión | [Hash y comparación de contraseñas con bcrypt](./backend/controllers/auth.cjs#L17-L30) · [Límite de intentos y respuesta 429](./backend/routes/index.cjs#L21-L28) |
| Autenticación y permisos | [Verificación del JWT y respuesta 401](./backend/middleware/auth.cjs#L7-L15) · [Comprobación del rol y respuesta 403](./backend/middleware/auth.cjs#L33-L36) |
| Validación antes de guardar | [Orden de los controles en el POST](./backend/routes/index.cjs#L79) · [Campos admitidos y validación de RUC, correo y teléfono](./backend/middleware/validation.cjs#L74) |
| Protección del navegador | [Cookies de sesión y comprobación del origen](./backend/models/sesiones-web.cjs#L15-L22) · [Cabeceras de seguridad y política CORS](./backend/app.cjs#L13-L17) |
| Evidencia | [Prueba que verifica el 403 para un cliente autenticado](./tests/reto3/suppliers.spec.cjs#L49-L59) |

### 4. Evidencia y código del proyecto

| Enlace | Qué puedes ver |
| --- | --- |
| [Informe técnico del Reto 3](docs/INFORME-RETO-3.pdf) | Arquitectura, pruebas de compras e inventario, capturas del aula y guía para la defensa. |
| [Frontend · frontend/](./frontend/) | Plantillas de las pantallas y generador del sitio. |
| [Código del navegador · src/](./src/) | HTML publicado, estilos, modelos, vistas y controladores del cliente. |
| [Código del backend · backend/](./backend/) | Servidor Express, rutas de la API, permisos y acceso a la base de datos. |
| [Resultados de las pruebas de la defensa](https://github.com/elkin2004olmedoch-dotcom/Farmacia-Reyna-del-Cisne/actions/runs/47981228125) | Verificación automatizada de la versión presentada. |

### 5. Paneles de alojamiento y base de datos

| Enlace | Qué puedes ver |
| --- | --- |
| [Abrir el servicio de la farmacia en Render](https://dashboard.render.com/web/srv-db5sg2ss728c738t3n6g) | Panel del backend principal con el estado y el historial de despliegues. Requiere acceso al servicio. |
| [Abrir Supabase](https://supabase.com/dashboard/org/chodapgnhwgcvaszlngq) | Panel de la organización. Selecciona el proyecto de la farmacia para consultar sus tablas y relaciones. Requiere acceso a la organización. |

### 6. Enlaces para la defensa técnica

| Qué mostrar | Enlaces en el orden del recorrido |
| --- | --- |
| 1. Proyecto y despliegue | [Tienda del Reto 1](https://farmacia-reina-del-cisne-aula.onrender.com/reto1/index.html) · [Aula de Render](https://farmacia-reina-del-cisne-aula.onrender.com/index.html) · [Tienda principal](https://farmacia-reina-del-cisne.onrender.com/index.html) · [Arquitectura y carpetas](#arquitectura) |
| 2. Interfaz del Taller 3 | [Abrir proveedores en Ember](https://farmacia-reina-del-cisne-aula.onrender.com/reto3.html#/proveedores) · [Carpeta de plantillas](frontend/reto3/templates/) · [Layout principal](frontend/reto3/templates/application.hbs#L1) · [Pantalla del listado](frontend/reto3/templates/proveedores.hbs#L18) |
| 3. Patrón MVC en el frontend | [Vista del formulario](frontend/reto3/templates/components/supplier-form.hbs#L1) · [Conexión con la acción Guardar](frontend/reto3/templates/proveedores.hbs#L7) · [Controlador](frontend/reto3/controllers.js#L110-L123) · [Modelo](frontend/reto3/models/suppliers.mjs#L9-L24) |
| 4. Solicitar datos con GET | [Ember pide el listado](frontend/reto3/app.js#L39-L40) · [Ruta y paginación](src/models/admin.js#L10) · [Configuración de la URL](frontend/config.js#L2-L7) · [Envío con Fetch](src/models/api.js#L21) · [Lectura del JSON](src/models/api.js#L45-L54) |
| 5. Recibir el GET y leer la base | [Entrada de Express](backend/app.cjs#L26-L28) · [Ruta GET](backend/routes/index.cjs#L78) · [Controlador](backend/controllers/inventario.cjs#L9) · [Lectura con Prisma](backend/models/proveedores.cjs#L15) · [Ejemplo público de JSON](https://farmacia-reina-del-cisne-aula.onrender.com/api/productos/solar) |
| 6. Crear o editar por la API REST | [Selección de POST o PUT](src/models/admin.js#L24) · [Endpoints del CRUD](backend/routes/index.cjs#L78-L83) · [Escritura en el modelo](backend/models/proveedores.cjs#L17) · [Respuesta 201 al crear](backend/controllers/inventario.cjs#L11) |
| 7. Conexión y tablas | [Cliente Prisma](backend/models/db.cjs#L3) · [Conexión PostgreSQL](backend/prisma/postgresql/schema.prisma#L6-L9) · [Tabla Proveedor](backend/prisma/postgresql/schema.prisma#L226-L239) · [Relación con CompraProveedor](backend/prisma/postgresql/schema.prisma#L241-L244) · [Migración SQL](backend/prisma/postgresql/migrations/202610110004_fiscal_inventory/migration.sql#L35) · [SQLite del aula](backend/prisma/schema.prisma#L5-L8) |
| 8. Middleware, seguridad y errores | [Orden de los controles](backend/routes/index.cjs#L79) · [JWT y 401](backend/middleware/auth.cjs#L7-L15) · [Rol y 403](backend/middleware/auth.cjs#L33-L36) · [Validación de los campos](backend/middleware/validation.cjs#L74) · [Respuesta de error en JSON](backend/middleware/errors.cjs#L17) |
| 9. Contraseñas, CORS y HTTPS | [Hash y comparación con bcrypt](backend/controllers/auth.cjs#L17-L30) · [Orígenes HTTPS permitidos](backend/config.cjs#L15-L18) · [Helmet, HSTS y CORS](backend/app.cjs#L9-L17) · [Cookies y control de origen](backend/models/sesiones-web.cjs#L15-L22) · [Límite de intentos](backend/routes/index.cjs#L21-L28) |
| 10. OWASP, pruebas y evidencia | [Tres riesgos, archivo por archivo](#tres-riesgos-owasp-y-sus-mitigaciones) · [Prueba de caja negra del 403](tests/reto3/suppliers.spec.cjs#L49-L59) · [Pruebas unitarias](tests/reto3/suppliers.test.cjs) · [Resultados en GitHub Actions](https://github.com/elkin2004olmedoch-dotcom/Farmacia-Reyna-del-Cisne/actions/runs/47981228125) · [Auditorías del Reto 2](docs/AUDITORIAS-RETO-2.md) · [Informe del Reto 3](docs/INFORME-RETO-3.pdf) |

Tienda y gestión farmacéutica con sede en Puerto Quito y cobertura configurable en Ecuador: catálogo, carrito, pedidos, administración y reparto. Conserva la identidad crema/vino, el logo y una mascota animada compartida por clientes y administración.

La cobertura nacional comienza con envío gratuito; Puerto Quito conserva su tarifa local. Si no se localiza el destino, el checkout selecciona retiro y exige confirmar nuevamente. La ventana de tarjetas valida datos sintéticos sin efectuar cobros. [Pagos y cobertura nacional](docs/PAGOS-Y-COBERTURA-NACIONAL.md).

## Reto 3 · requisitos, tablas y defensa

El módulo que se presenta es **Gestión de proveedores**. Ember.js es el framework aprobado por el docente para esta entrega. Un administrador puede registrar un proveedor, consultarlo, modificar sus datos y desactivarlo. La baja lógica conserva las compras que ya se hicieron a ese proveedor. El módulo reutiliza la API REST del Reto 2 y la identidad visual de la tienda del Reto 1. [Abrir el módulo en Render](https://farmacia-reina-del-cisne-aula.onrender.com/reto3.html#/proveedores) · [Informe en PDF](docs/INFORME-RETO-3.pdf)

### Qué mostrar por cada requisito

| Clase | Qué implementamos | Cómo demostrarlo |
| --- | --- | --- |
| 12 · Seguridad básica | Inicio de sesión con JWT, contraseñas con bcrypt, autorización por rol en Express, validación de entradas y CORS. | Abre el listado administrativo sin sesión para ver el 401. Con una sesión de cliente la API devuelve 403. Explica tres riesgos y el control que corresponde a cada uno. [Middleware](backend/middleware/auth.cjs) · [Validadores](backend/middleware/validation.cjs) · [Tres riesgos OWASP](#tres-riesgos-owasp-y-sus-mitigaciones) |
| 13 · Interfaz y estado | Rutas de Ember, layout compartido, componente de formulario, plantillas para carga y acceso restringido, cuadrícula Bootstrap y estilos propios. El controlador conserva el registro en edición, los errores y el estado de la operación. | Abre el listado, selecciona un proveedor y muestra cómo el mismo formulario permite crear y editar. [Router](frontend/reto3/app.js) · [Plantillas](frontend/reto3/templates/) · [Controladores](frontend/reto3/controllers.js) · [Entrada HTML y CSS](frontend/reto3/index.html) |
| 13 · Integración cliente-servidor | Fetch consume el CRUD de Express. Prisma lee y escribe en la tabla de proveedores. | En **F12 → Red → Fetch/XHR**, muestra GET al listar, POST al crear, PUT al editar y DELETE al desactivar. Abre la carga útil y la respuesta JSON. [Modelo del frontend](frontend/reto3/models/suppliers.mjs) · [Endpoints](backend/routes/index.cjs#L78-L83) · [Modelo del backend](backend/models/proveedores.cjs) |
| 14 · Pruebas y calidad | Pruebas unitarias con Node, pruebas de navegador con Playwright y análisis estático con ESLint. | Enseña las pruebas de CRUD, permisos, segundo factor, recuperación de errores y edición concurrente. Para reproducirlas usa `npm run test:reto3`. Para análisis estático usa `npm run lint:reto3`. [Unitarias](tests/reto3/suppliers.test.cjs) · [Navegador](tests/reto3/suppliers.spec.cjs) · [ESLint](frontend/reto3/eslint.config.cjs) |
| 14 · Rendimiento | El servidor pagina el listado. La compilación precompila las plantillas y minifica JavaScript. | En Red, muestra los parámetros de página y el total recibido. En el compilador, señala dónde se prepara el JavaScript que recibe el navegador. [Paginación](frontend/reto3/models/suppliers.mjs) · [Compilación](frontend/reto3/build.cjs) |
| 15 · Despliegue y monitoreo | Render publica la aplicación. El servidor lee su configuración del entorno. Los errores internos se registran con un identificador de petición. | Abre el módulo desplegado, recarga el listado y revisa la respuesta HTTP. El identificador permite relacionar un error con el registro del servidor. [Configuración de despliegue](render.yaml) · [Variables de entorno](.env.example) · [Manejo de errores](backend/middleware/errors.cjs) · [Verificaciones automáticas](.github/workflows/verify-mvc.yml) |
| 16 · Entrega y defensa | Repositorio con frontend y backend, URL pública, informe técnico en PDF y recorrido para la presentación oral. | Abre el historial de commits, la aplicación y el informe con capturas. Cierra explicando qué ocurre si dos administradores editan el mismo proveedor. [Historial](https://github.com/elkin2004olmedoch-dotcom/Farmacia-Reyna-del-Cisne/commits/main/) · [Informe](docs/INFORME-RETO-3.pdf) · [Recorrido técnico](#6-enlaces-para-la-defensa-técnica) |

### Tablas del sistema y su relación con el reto

Los dos esquemas Prisma declaran **38 modelos**. La pantalla Ember administra `Proveedor`. Las demás tablas sostienen el negocio que comparte ese backend. Cada esquema muestra campos, claves y relaciones. [SQLite del aula](backend/prisma/schema.prisma) · [PostgreSQL de la principal](backend/prisma/postgresql/schema.prisma) · [Migraciones SQL](backend/prisma/postgresql/migrations/)

| Área | Tablas | Qué permiten explicar |
| --- | --- | --- |
| Abastecimiento e inventario | `Proveedor`, `CompraProveedor`, `Lote`, `MovimientoInventario`, `MovimientoLote`, `PedidoDetalleLote` | La compra tiene una cabecera con proveedor y fecha. Sus lotes detallan la recepción por producto. El kárdex vincula movimientos con lotes y cada línea vendida puede identificar los lotes que aportaron unidades. |
| Catálogo | `Producto`, `Promocion`, `RevisionCatalogo` | Fichas, promociones y control de cambios del catálogo. |
| Clientes, roles y cuenta | `Usuario`, `Rol`, `UsuarioRol`, `DireccionGuardada`, `Favorito`, `ResenaProducto` | Identidad del usuario, asignación del rol y datos de su cuenta. |
| Registro y autenticación | `RegistroPendiente`, `EmailVerification`, `PasswordReset`, `SesionWeb`, `SesionMovil`, `AdminMfa`, `AdminMfaRecuperacion` | Verificación de correo, recuperación de acceso, sesiones y segundo factor administrativo. |
| Ventas y pagos | `Pedido`, `PedidoDetalle`, `PedidoEstado`, `Pago`, `PagoPractica` | Cabecera del pedido, líneas de productos, historial de estados y registro de pagos. |
| Entregas | `ZonaEntrega`, `ZonaEntregaTarifa`, `Entrega`, `EntregaIncidencia` | Cobertura, tarifas por zona, reparto e incidencias. |
| Facturación | `ConfiguracionFiscal`, `ConfiguracionEmisor`, `SecuenciaFactura`, `FacturaPedido` | Configuración fiscal, emisor, numeración y documento vinculado al pedido. |
| Auditoría e inicialización | `AuditoriaAdmin`, `CambioTabla`, `Semilla` | Acciones administrativas, cambios por tabla y control de inicialización de datos. |

### Guion breve de la defensa oral

1. **Abre Proveedores en Ember.** «Conservamos Express y Prisma del reto anterior. Esta interfaz consume la misma API desde un frontend por componentes».
2. **Crea un proveedor de práctica en el aula.** En Red, selecciona el POST y su respuesta 201. «El formulario envía JSON. Express comprueba la sesión, el rol y los campos antes de que Prisma guarde el registro».
3. **Edita, recarga y desactiva el proveedor.** «La recarga vuelve a consultar la base. Guardamos la fecha de actualización para detectar si otra sesión editó el registro. Al desactivarlo conservamos su historial de compras».
4. **Enseña la evidencia.** Abre la prueba de acceso con rol cliente y la de edición concurrente. «Aprendimos a comprobar tanto el camino correcto como lo que pasa si faltan permisos o si dos personas intentan guardar cambios sobre la misma versión». [Pruebas de los dos casos](tests/reto3/suppliers.spec.cjs)

## Cómo presentar los tres retos

### Accesos para la defensa

- **Goti en la ficha de Eucerin.** Abre «¿Te ayudo?» y pregunta «Eucerin pa q sirve?» y luego «¿de qué tamaño viene?». [Ficha del aula](https://farmacia-reina-del-cisne-aula.onrender.com/producto.html?id=solar) · [Ficha de la tienda principal](https://farmacia-reina-del-cisne.onrender.com/producto.html?id=solar)
- **Kárdex de Eucerin.** Entra como administrador para ver los movimientos actuales del producto. Para seguir un lote concreto, abre su referencia desde Compras por lote. El aula usa una base temporal y las referencias cambian al reiniciar. [Movimientos de Eucerin](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=kardex&producto=solar) · [Compras por lote](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=lotes)
- **Pruebas.** [Resultados de la versión presentada](https://github.com/elkin2004olmedoch-dotcom/Farmacia-Reyna-del-Cisne/actions/runs/47981228125) · [Historial de verificaciones](https://github.com/elkin2004olmedoch-dotcom/Farmacia-Reyna-del-Cisne/actions/workflows/verify-mvc.yml)

Para comprobar el recorrido de la mascota y repetir las pruebas por reto, consulta la [revisión funcional de los tres retos](docs/REVISION-TRES-RETOS.md).

1. Abre el Reto 1, agrega un producto al carrito y recarga. El sitio histórico conserva `index.html`, `assets/`, `data/` y `js/` en la raíz. Para ejecutarlo localmente, usa `node scripts/serve.cjs`.
2. En el Reto 2 sigue el [recorrido cliente y administrador](docs/DEFENSA-RETO-2.md). En una compra al proveedor, una cabecera identifica proveedor, fecha y comprobante. Cada línea guarda producto, cantidad y costo unitario. El servidor calcula sus importes en centavos y guarda la compra, lotes, existencias y movimientos en una transacción. Busca la referencia interna en el kárdex para comprobar las unidades. En Logs identifica quién registró la operación. Cambia a «Cambios en tablas» para ver las inserciones y actualizaciones confirmadas. El historial comienza al aplicar la migración 028. Las [diez auditorías](docs/AUDITORIAS-RETO-2.md) y la [protección de tablas](docs/PROTECCION-DE-TABLAS.md) explican cómo comprobarlo.
3. En el Reto 3 ingresa al módulo Ember y registra un proveedor con datos de aula. Edita su nombre, recarga y dale de baja. La baja conserva la relación con las compras anteriores. El formulario, listado y navegación viven en `frontend/reto3/`. La API Express y Prisma es la misma que usa el panel MVC. Un cliente autenticado carece de permiso para administrar proveedores.
4. Para reproducir la verificación sobre datos temporales, usa `npm run test:reto1`, `npm test`, `npm run test:browser`, `npm run lint:reto3` y `npm run test:reto3`. Construye las pantallas con `npm run build:frontend` después de instalar las dependencias con `npm ci --include=dev`.

## Abrir la tienda principal

- [Tienda en Render](https://farmacia-reina-del-cisne.onrender.com/index.html)
- [Administración de productos](https://farmacia-reina-del-cisne.onrender.com/admin.html?tabla=productos)
- [Entregas para administradores y repartidores](https://farmacia-reina-del-cisne.onrender.com/entregas.html)
- [Mis pedidos y opciones de pago](https://farmacia-reina-del-cisne.onrender.com/pedidos.html)
- [Versión de pruebas en Cloudflare Pages](https://farmacia-reyna-del-cisne-pruebas.pages.dev/)

Los accesos privados se entregan fuera del repositorio. El proyecto funciona desde el navegador; los instaladores, APK y proyectos nativos se retiraron el 23 de noviembre de 2026.

## Arquitectura

Tres capas: presentación HTML/CSS/JavaScript, aplicación Node.js/Express y persistencia Prisma 6/PostgreSQL en Supabase. SQLite se utiliza para desarrollo y pruebas.

| Ruta | Uso |
| --- | --- |
| frontend/ | Plantillas HTML y generador de las pantallas |
| src/ | Aplicación MVC publicada, catálogo, compra y administración |
| backend/ | API REST, autenticación JWT, roles y reglas de negocio |
| backend/prisma/ | Esquema y migraciones SQLite |
| backend/prisma/postgresql/ | Esquema y migraciones PostgreSQL |
| scripts/ | Preparación de entornos, distribución y comprobaciones |
| tests/ | Pruebas con datos sintéticos y bases temporales |
| assets/, js/ y HTML de raíz | Antecedente académico conservado para test:reto1 |

El HTML de src/ se genera desde frontend/build-frontend.cjs y frontend/templates/. Cloudflare publica únicamente la salida de scripts/build-pages.cjs; Render mantiene la API existente. [Arquitectura comercial](docs/ARQUITECTURA-COMERCIAL.md).

La ubicación pública y el enlace de retiro usan el mismo marcador de Consulab compartido por el titular, definido en `src/models/pharmacy.js`. Abrir **Visítanos** carga el mapa; cerrar la sección lo descarga. Se mantienen los colores vino, rojo y crema. [Revisión y preparación del Reto 2](docs/REVISION-RETO-2-2026-11-03.md).

El catálogo consulta páginas de 24 productos y conserva búsqueda, filtros y orden en la URL. La cabecera y el catálogo ofrecen sugerencias con imagen y precio, selección por teclado y coincidencias aproximadas identificadas. Las fichas reúnen compra, disponibilidad, retiro/envío y los datos técnicos registrados. [Catálogo y búsqueda](docs/CATALOGO-Y-BUSQUEDA.md).

La tienda organiza sus referencias en 16 secciones compartidas por catálogo, administración y Goti. La ampliación incorpora 48 fichas con fotografías oficiales, empresa y presentación documentadas, publicadas para consulta hasta registrar sus datos comerciales. Administración puede completar precio y existencias y desactivar **Solo consulta**. La API comprueba nuevamente el estado al comprar, repetir un pedido o aplicar una promoción. [Secciones y productos para consulta](docs/PRODUCTOS-API-Y-ACTUALIZACIONES.md#secciones-y-referencias-para-consulta).

**Mi cuenta** incorpora direcciones guardadas y favoritos persistentes. **Volver a comprar** revisa los precios, existencias y restricciones actuales antes de pedir confirmación para añadir al carrito. Las fichas admiten reseñas únicamente de compras propias entregadas, con nombre abreviado y sin publicar datos de contacto. [Experiencia completa](docs/EXPERIENCIA-COMPLETA.md).

Las nuevas entregas se confirman mediante un código privado del comprador, con límite de intentos. El seguimiento incluye incidencias y una ventana estimada cuando existe una ruta calculada desde GPS reciente del repartidor; indica su origen, caducidad y posibles retrasos. Goti presenta productos y resúmenes visuales y abre el registro exacto después de una orden administrativa confirmada.

La [comparación con PLIEGO](docs/COMPARACION-PLIEGO-Y-ALCANCE.md) distingue requisitos académicos, mejoras útiles y funciones exclusivas de libros digitales. La compra concentra marca y regreso al catálogo; administración agrupa las opciones avanzadas. El carrito lateral confirma quitar/vaciar y permite deshacer una retirada comprobando disponibilidad actual. El registro web pendiente comprueba la confirmación cada dos segundos y puede continuar cuando el correo se verifica desde otro navegador, mediante un permiso temporal vinculado al alta. Una sesión ajena conserva su cuenta.

**Mis pedidos** permite al comprador cancelar sus pedidos pendientes o confirmados, con confirmación y control de versión. La API comprueba propiedad antes de cualquier reintento y repone existencias una sola vez; los cobros reales y las facturas emitidas mantienen sus restricciones de conciliación. La confirmación y el historial ofrecen un único acceso al comprobante, con impresión y envío al correo registrado; los controles técnicos de SRI permanecen en administración.

## Compra, pago y seguimiento

En los pedidos nuevos pagados en modo de práctica, la confirmación muestra el avance automático hasta la entrega o el retiro en 32 segundos. El servidor calcula las etapas desde la hora registrada del pago. Mis pedidos recupera el mismo avance tras recargar. Este recorrido no despacha a un repartidor ni acredita una entrega comercial. Para volver al flujo manual en compras futuras configura `PRACTICE_FULFILLMENT_ENABLED=false`. El historial anterior conserva su modalidad. Durante la presentación, la navegación mantiene Cobertura y tarifas y oculta los accesos operativos de reparto y facturación.

- Con pagos de prueba habilitados, el checkout revisa tarjeta o transferencia y total antes de guardar; pedido y pago se registran juntos. Cancelar conserva el carrito. El comprobante se solicita por correo después de confirmar. [Compra, seguridad y privacidad](docs/COMPRA-SEGURIDAD-Y-PRIVACIDAD.md).
- La pantalla de pago muestra el importe guardado del pedido. Tarjeta permite solicitar un enlace seguro por WhatsApp cuando PayPhone no está habilitado. Transferencia muestra banco, tipo, cuenta y titular configurados por el negocio y permite copiarlos junto al importe y referencia; el envío del comprobante queda pendiente de verificación.
- Con `PAYMENT_PRACTICE_ENABLED=true`, tarjeta y transferencia muestran **Pagar** y completan un recorrido identificado como **Sin cobro real**. El formulario valida marca, Luhn, vencimiento, CVV y titular en el navegador y descarta sus datos; la API recibe método y marca, nunca el número ni CVV. El resultado se guarda en `PagoPractica`, separado de los pagos comerciales, y el modo bloquea iniciar cobros PayPhone. Apagarlo es obligatorio antes de habilitar cobros reales.
- **Ver comprobante**, disponible en la confirmación y en **Mis pedidos**, abre el resumen imprimible. **Guardar PDF / imprimir** permite elegir **Guardar como PDF** en el navegador. Es un comprobante del pedido sin validez tributaria: no acredita un pago ni sustituye la factura SRI.
- Con el correo habilitado, los pedidos nuevos solicitan automáticamente el envío del comprobante al correo verificado de la cuenta. **Enviar a mi correo** permite reintentarlo; si existe una factura autorizada, envía su XML y representación imprimible. Una instalación nueva mantiene los envíos desactivados hasta configurar el proveedor y el remitente. La aceptación del proveedor no garantiza recepción en bandeja.
- La confirmación y **Mis pedidos** incluyen una vista de mapa voluntaria. **Ver mapa** utiliza un destino autorizado por el comprador o la ubicación reciente compartida por el repartidor, cuando existen. El seguimiento habitual sigue disponible; los pedidos cerrados no muestran ubicaciones.

La confirmación de correo conserva el backend JWT: enlace de un solo uso, caducidad de una hora y reenvío. En producción se exige confirmar el correo; si el envío está desactivado, el registro se pausa sin crear cuentas ni entregar JWT. Se eligió Brevo gratuito por API HTTPS; Resend sigue siendo compatible. El envío real requiere completar la cuenta, el remitente y las credenciales privadas. La [guía de correo y dominio](docs/CORREO-Y-DOMINIO.md) explica la activación y los pasos separados para un `.com` propio. Los correos usan la identidad de la farmacia e incluyen verificación, comprobante, factura autorizada y aviso de entrega.

Al pulsar **Confirmar y entrar**, el cliente recibe su sesión web y vuelve al catálogo. La sesión se entrega por el POST de confirmación mediante cookies HttpOnly, Secure y SameSite=Strict; el JWT no se guarda en el almacenamiento del navegador ni en el enlace. El token de correo se consume una sola vez e invalida las sesiones anteriores; confirmar un correo del personal no entrega una sesión administrativa. El formulario actual valida formato sin cobro real; aceptar tarjetas comerciales exige activar la cuenta PayPhone y guardar tarjetas para compras futuras requiere además autorización de tokenización del proveedor.

## Mascotas y confirmaciones

**Perfil:** clientes, administradores y repartidores pueden editar únicamente su nombre y teléfono desde **Mi cuenta**, el enlace **Perfil** del personal o escribiendo **perfil** en la mascota. Guardar actualiza los datos de la cuenta; cancelar recupera los últimos datos guardados. El correo se muestra enmascarado. La tabla administrativa de usuarios excluye correos y teléfonos en el backend. El formulario no cambia contraseñas, roles ni verificación, y no modifica los datos ya guardados en pedidos anteriores. `PUT /api/auth/me` usa exclusivamente la identidad de la sesión y rechaza campos adicionales.

En administración, escribe **actualizar** para elegir productos, promociones, pedidos o zonas. **Actualizar productos** lista el catálogo activo y permite seleccionar precio y stock; **poner en promoción** pide producto, porcentaje y fecha final en Ecuador. Pedidos y zonas muestran sus registros y datos editables. Proveedores y lotes abren sus formularios específicos. Las órdenes completas que guardan cambios muestran un resumen y requieren **Sí, confirmar**; **No, cancelar** descarta la propuesta. Una orden nueva invalida la anterior. El backend conserva permisos, restricciones sanitarias y controles de versión.

En la tienda, escribe **buscar productos** o **buscar Gel** para elegir producto y cantidad. La mascota pide confirmar antes de agregar, quitar o vaciar el carrito, vuelve a consultar precio y disponibilidad y solicita otra confirmación si cambia el precio. **Comprar** abre el checkout después de confirmar; no crea pedidos ni procesa pagos desde el chat. Las consultas médicas mantienen la derivación al farmacéutico.

Los cambios confirmados usan las mismas APIs que los formularios. La tienda visible recibe avisos del catálogo mediante una conexión compartida de eventos y conserva la recuperación por foco y las consultas periódicas. Los editores abiertos conservan su contenido. Goti tiene una sola conversación. Las órdenes explícitas usan la sesión y los controles de confirmación. Las preguntas generales se interpretan en el servidor. Las fichas, precios y existencias proceden del catálogo. Evita incluir datos personales o clínicos.

**Ejemplo de consulta de inventario con Goti**. Envía `{"pregunta":"¿Tienen parasetamol?"}` a `POST /api/goti/consulta` con `Content-Type: application/json`. El controlador normaliza la consulta y llama a `productos.suggestions({q:"paracetamol"})`. Prisma recupera las referencias activas y aplica el mismo cálculo de promociones y stock vendible que el catálogo. El SDK recibe hasta tres fichas públicas y los temas de las últimas seis consultas. La respuesta incluye `texto`, `tema` y, cuando corresponde, `visualSummary` con fichas públicas y `referencia` para repreguntar. Una repregunta como «¿Y la presentación?» con esa referencia y `temaAnterior: "producto"` vuelve a leer la ficha.

El modelo predeterminado es `gemini-3.5-flash-lite`. Ante un 429, Goti usa la información local y espera un minuto antes de volver a consultar a Google. El acceso al modelo y la cuota dependen del proyecto de Google. [Controlador Express](backend/controllers/consulta-goti.cjs) · [SDK e instrucciones de Goti](backend/controllers/goti-gemini.cjs) · [Disponibilidad del modelo](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite).

En Render, guarda `GEMINI_API_KEY` como secreto del backend. Puedes fijar `GEMINI_MODEL=gemini-3.5-flash-lite` o cambiar su valor al configurar el servicio. Goti usa la API Interactions con salida JSON y `store: false`. Preguntas como «¿necesito receta?» se resuelven leyendo la ficha vigente. «¿Hay en jarabe?» consulta las presentaciones del mismo principio activo. Ante «¿tienen de 500?» pide la unidad del envase antes de buscar por concentración.

## Desarrollo y pruebas

Requiere Node.js 22.13 o posterior compatible y las versiones fijadas en package-lock.json. Para probar una extracción NUEVA del proyecto, sin .env ni base existente:

```sh
npm ci --include=dev
npm run setup
npm start
```

Express sirve el frontend y la API en http://localhost:3000. Abre esa dirección para navegar y http://localhost:3000/cuenta.html para iniciar sesión. setup crea un .env privado con JWT_SECRET y contraseña administrativa aleatorios, genera Prisma, aplica migraciones SQLite y carga el catálogo inicial. El acceso inicial acepta ADMIN_USERNAME o ADMIN_EMAIL y la contraseña ADMIN_PASSWORD de ese archivo local. ADMIN_USERNAME define un identificador breve opcional, sin cambiar el correo necesario para verificar cuentas y enviar comprobantes. El registro de la web crea cuentas user; el administrador inicial procede del seed.

Este procedimiento es para una carpeta nueva y SQLite local: no debe ejecutarse con credenciales de producción ni para reemplazar una base existente. El despliegue PostgreSQL utiliza su esquema y variables privadas separados, como explica la [guía de despliegue](docs/DESPLIEGUE-GRATUITO.md). .env.example contiene únicamente ejemplos; los accesos de la web publicada se entregan por separado.

`CUSTOMER_REGISTRATION_REQUIRE_EMAIL` vacío conserva el valor por entorno: en desarrollo permite registrar usuarios sin un proveedor de correo; en producción exige verificación por defecto. No copies una configuración de clase sobre las variables del servicio publicado.

Comandos habituales: npm start, npm run build:frontend, npm run build:pages, npm test, npm run test:reto1 y npm run test:browser. Las pruebas de PostgreSQL requieren un servidor temporal separado. No se prueba con pedidos o pagos comerciales.

Los workflows de verificación se ejecutan manualmente desde Actions. No hay compilaciones automáticas de macOS/iOS, tareas programadas de notificaciones ni despliegues de GitHub Pages. Render permanece Free y con Auto-Deploy Off. [Despliegue](docs/DESPLIEGUE-GRATUITO.md).

## Seguridad y proveedores

La web usa sesiones persistentes revocables, renovación rotatoria, cookies HttpOnly y defensa CSRF. La API se solicita desde el mismo dominio con un proxy fijo de Pages al backend existente. **¿Olvidaste tu contraseña?** envía un enlace de un solo uso y cierra sesiones al cambiar la clave. [Sesiones y recuperación](docs/SESIONES-Y-RECUPERACION.md).

Antes de aplicar la migración 028 sobre una base PostgreSQL existente, `setup:production` exige un respaldo nuevo cifrado con AES-256-GCM en un bucket privado. Lo descarga, descifra y compara todas las filas y conteos antes de migrar. Tras las migraciones comprueba RLS y permisos para los tres roles de la Data API y registra el resultado sin datos de filas. [Alcance y recuperación del respaldo](docs/RESPALDO-POSTGRES.md).

La guía de [protección de todas las tablas](docs/PROTECCION-DE-TABLAS.md) explica cómo comprobar los permisos efectivos de PostgreSQL, el cifrado en Supabase y los volúmenes de SQLite, sus temporales y sus respaldos locales.

No se incluyen claves, contraseñas de acceso, certificados, respaldos ni capturas con sesiones. .env, .publish/ y las salidas de pruebas están excluidos de Git. La administración exige autorización en la API, también cuando una URL se escribe directamente.

Goti procesa órdenes locales del panel y ofrece consultas informativas con Gemini. El seguimiento y el reparto muestran el mapa y la ruta dentro de la web de la farmacia. SRI exige configuración y certificado privados. [Entregas](docs/ENTREGAS-Y-PRIVACIDAD.md) y [seguridad de publicación](docs/SEGURIDAD_DESPLIEGUE.md).

El pago se coordina con la farmacia desde el pedido registrado; elegir un método, pedir un enlace o imprimir el comprobante no acredita el pago. PayPhone permanece desactivado mientras faltan la cuenta comercial y sus credenciales; no se han verificado transacciones reales ni de pruebas contra el proveedor. No se contrataron servicios ni se activaron cobros. [Pagos](docs/PAGOS-Y-PAYPHONE.md).

La ubicación web requiere permiso del usuario y un navegador activo; el seguimiento con la pantalla bloqueada depende del sistema y no está garantizado. Render Free puede suspenderse por inactividad. El Reto 3 sigue pendiente del framework asignado.

### Tres riesgos OWASP y sus mitigaciones

La [rúbrica del reto](docs/REQUISITOS-RETO-2.txt#L117-L118) pide identificar tres riesgos y explicar cómo los mitiga la farmacia.

| Riesgo | Código que debes abrir | Prueba que puedes mostrar |
| --- | --- | --- |
| **1. Control de acceso deficiente** | Sigue la [ruta protegida de proveedores](backend/routes/index.cjs#L79), la [verificación de sesión y JWT](backend/middleware/auth.cjs#L7-L15) y la [comprobación del rol](backend/middleware/auth.cjs#L33-L36). Una sesión ausente o inválida recibe 401. Un usuario sin el permiso exigido recibe 403. | [Un cliente inicia sesión y la API de proveedores devuelve 403](tests/reto3/suppliers.spec.cjs#L49-L59). |
| **2. Fallos criptográficos** | En el [registro](backend/controllers/auth.cjs#L17) se genera un hash bcrypt con coste 12. En el [ingreso](backend/controllers/auth.cjs#L30) se compara la contraseña con el hash. La [configuración del servidor](backend/config.cjs) obtiene la clave de firma del entorno. | [El hash almacenado usa coste 12 y el ingreso omite el hash en la respuesta](tests/reto2/api.test.cjs#L12-L19). |
| **3. Inyección y XSS** | Sigue los datos desde la [validación de campos](backend/middleware/validation.cjs#L74) hasta la [consulta estructurada con Prisma](backend/models/proveedores.cjs#L15-L17). En el navegador, la [vista usa textContent](src/views/common.js#L13) para mostrar el mensaje como texto. El [manejador de errores](backend/middleware/errors.cjs#L4-L17) prepara la respuesta pública. | [La API rechaza con 422 un identificador de producto mal formado](tests/reto2/api.test.cjs#L44-L45). |

CORS admite orígenes exactos, sin comodín en producción. Los formularios tienen labels, foco visible y mensajes accesibles; el catálogo, carrito y modales se operan con teclado. Las pruebas de navegador verifican accesibilidad, adaptación móvil y manejo de red/401/403/500. Los permisos no dependen de ocultar botones en la interfaz.

Prisma permanece en 6.19.3. El override acotado de `@prisma/config` a `effect@3.22.1` corrige la [advisory de ReDoS de Effect](https://github.com/Effect-TS/effect/security/advisories/GHSA-7589-6fvf-x4pw), sin cambiar el framework ni añadir dependencias directas. Los resultados de auditoría corresponden a la fecha de ejecución y no garantizan ausencia futura de vulnerabilidades.

La administración de productos incorpora la tabla y el editor de la referencia entregada, PVP, edición parcial con versión y advertencias opcionales. [Productos, APIs y actualización automática](docs/PRODUCTOS-API-Y-ACTUALIZACIONES.md).

## API REST

Las rutas tienen prefijo /api. Las operaciones privadas reciben Authorization: Bearer <JWT>. Salvo el 204 sin contenido, las respuestas usan {ok:true,data:...}; los errores usan {ok:false,error:{code,message,details}}. Las colecciones paginadas devuelven items, total, page y pageSize.

| Método y ruta | Acceso | Resultado normal |
| --- | --- | --- |
| POST /api/auth/register | Público, validado y limitado | 201 en desarrollo sin verificación; 202 pendiente de correo cuando está habilitada, sin entregar JWT |
| POST /api/auth/login | Público, validado y limitado | 200: sesión/JWT y usuario sin hash; con MFA administrativo activo devuelve primero un desafío |
| GET /api/auth/me | Sesión válida | 200: perfil de la sesión |
| POST /api/auth/logout | Sesión válida | 204: revoca la sesión |
| GET /api/productos | Público | 200: catálogo paginado |
| GET /api/productos/:id | Público | 200: producto activo; 404 si no existe |
| POST /api/productos | admin | 201: producto persistido |
| PUT /api/productos/:id | admin | 200: producto actualizado |
| DELETE /api/productos/:id | admin | 204: baja lógica; conserva relaciones históricas |
| POST /api/pedidos | user/admin | 201: pedido y detalles en BD; total/stock calculados en servidor |
| POST /api/pedidos/:id/cancelacion | user/admin propietario | 200: cancelación pendiente/confirmada o reintento seguro; exige esperadoUpdatedAt y conserva conciliación de pagos/facturas |
| GET /api/pedidos/mis-pedidos | user/admin | 200: pedidos del usuario autenticado |
| GET /api/pedidos | admin | 200: todos los pedidos, paginados |
| GET /api/admin/recursos | admin | Descriptores de tablas y columnas autorizadas |
| GET /api/admin/roles | admin | Catálogo paginado de roles reconocidos |
| GET /api/admin/usuarios-roles | admin | Asignaciones vigentes paginadas, con usuarioId y rolId |
| GET /api/admin/tablas/usuario-rol/:id | admin | Rol de una cuenta por su identificador de usuario |
| GET /api/admin/tablas?tabla=productos&page=1&pageSize=10 | admin | 200: consulta paginada de cualquiera de los recursos registrados |
| GET /api/admin/tablas/:tabla/:id | admin | 200: registro autorizado; 404 si no existe |
| POST /api/admin/usuarios | admin | 201: cuenta validada, con rol y usuario opcional |
| GET /api/admin/usuarios/:id | admin | 200: datos editables, sin contraseña ni hash |
| PUT/PATCH /api/admin/usuarios/:id | admin | 200: cambio con esperadoUpdatedAt; 409 ante versión desactualizada |
| DELETE /api/admin/usuarios/:id | admin | 204: baja lógica y cierre de sesiones; protege al último administrador |

El panel permite CRUD de productos, gestión de usuarios y consulta de las 36 tablas mediante **Configuración y datos**. Las tablas de seguridad son de lectura limitada: no publican hashes, secretos MFA, tokens, XML ni certificados. Cada entidad conserva sus operaciones de negocio: los pedidos cambian de estado, el inventario se ajusta con movimientos y las sesiones se revocan.

Los dos esquemas conservan las mismas entidades y relaciones. [Normalización y dependencias funcionales](docs/NORMALIZACION.md). El título y el objetivo del enunciado permiten otro motor relacional: PostgreSQL/Supabase es el motor publicado; SQLite sirve para desarrollo. Se declara esta elección ante la frase interna que menciona únicamente SQL Server.

La web solicita JWT en cookies HttpOnly con `X-Farmacia-Web: 1` y origen autorizado; no expone el token a JavaScript. Clientes API pueden usar `Authorization: Bearer <JWT>`, como en los ejemplos siguientes. Con MFA, el desafío se completa en `/api/auth/mfa/login` antes de obtener acceso.

### Ejemplos de endpoints probados

Estos casos se ejecutan con una base SQLite temporal en [api.test.cjs](tests/reto2/api.test.cjs). Los JWT de los ejemplos son marcadores: no son credenciales de la publicación.

```http
POST /api/auth/login
Content-Type: application/json

{"email":"<ADMIN_EMAIL del fixture>","password":"<ADMIN_PASSWORD del fixture>"}
```

El acceso por `username` se comprueba por separado en [admin-access.test.cjs](tests/reto2/admin-access.test.cjs), que crea un alias sintético. Resultado comprobado: HTTP 200, data.token firmado y data.usuario.role igual a admin, sin passwordHash. Con ese token se prueba:

```http
POST /api/productos
Authorization: Bearer <JWT_ADMIN>
Content-Type: application/json

{"nombre":"Producto de prueba","precio":7.25,"stock":10,"categoria":"bienestar","descripcion":"Producto creado para probar la API","imagen":"assets/images/producto-vitaminas.jpg","alt":"Envase de prueba"}
```

Resultado comprobado: 201 y el registro en BD con stock 10. La misma solicitud con JWT_USER devuelve 403 y sin JWT devuelve 401. GET del producto devuelve 200; PUT con precio 8.50 persiste el cambio y sanitiza el nombre. DELETE devuelve 204 y lo retira del catálogo activo.

La suite también confirma el pedido de un user en BD, sus detalles, el descuento de stock y el acceso del admin a todos los pedidos. [frontend.spec.cjs](tests/reto2/frontend.spec.cjs) evidencia catálogo desde API, carrito persistente, login obligatorio, confirmación/vaciado y panel. [cross-origin.test.cjs](tests/reto2/cross-origin.test.cjs) comprueba CORS y [security-controls.test.cjs](tests/reto2/security-controls.test.cjs) refuerza roles e idempotencia.

Para repetir las comprobaciones de API mínimas, después de instalar dependencias y generar Prisma en la extracción nueva: `node --test tests/reto2/api.test.cjs`. El fixture crea una base temporal separada y no usa pedidos comerciales. Los resultados de cada ejecución se documentan con su fecha y alcance.

## Presentación integrada de los retos 1 y 2

Se revisa un solo proyecto, un repositorio y la misma farmacia publicada. El entregable obligatorio es un único ZIP integrado `Reto2_Olmedo_Elkin.zip`, generado con `powershell -File scripts/crear-reto2.ps1 -Nombre Reto2_Olmedo_Elkin.zip`. Incluye frontend, backend, migraciones, pruebas y documentación; excluye .env, bases, respaldos, certificados y dependencias instaladas. La aplicación MVC conserva y amplía el catálogo, carrito, identidad, accesibilidad y navegación del trabajo inicial, incorporando API, persistencia relacional, autenticación y permisos.

Las [diez auditorías del Reto 2](docs/AUDITORIAS-RETO-2.md) siguen la rúbrica del docente. El [guion de defensa](docs/DEFENSA-RETO-2.md) reúne los enlaces para exponer. Goti es un adelanto del Reto 3. La [guía del recorrido conjunto](docs/RECORRIDO-RETOS-1-Y-2.md) indica qué mostrar como cliente, administrador y repartidor, las órdenes de la mascota y cómo repetir la grabación con `npm run test:journey`. El recorrido usa una base temporal y desactiva correos y cobros comerciales; las capturas y videos se guardan como evidencias locales, fuera del repositorio.

| Contenido | Dónde comprobarlo en el mismo proyecto |
| --- | --- |
| Reto 1: HTML, CSS, JavaScript, adaptación y teclado | Tienda publicada, catálogo, ficha y carrito; pruebas de tests/ |
| Reto 2: MVC, Fetch, CRUD, JWT, roles y Prisma | src/, backend/ y tests/reto2/; administración y compra conectadas a la misma API |
| Identidad y asistentes | Mismo componente animado y atlas para clientes y administración; órdenes de cada rol con confirmación |

Ejecuta npm test para verificar juntos los dos grupos de pruebas con bases temporales; npm run test:browser y la configuración mascot-browser comprueban los recorridos y Chrome/Brave. Los nombres históricos de carpetas y las auditorías se conservan para trazabilidad. El HTML antiguo de raíz documenta la evolución; la aplicación publicada y servida por Express es src/.

La evaluación se hace sobre el código y el sitio completos. Los secretos, bases comerciales, certificados y respaldos privados permanecen fuera del repositorio. El Reto 3 espera el framework asignado; no se cambia la tecnología actual.

## Preparación de la defensa

La [guía de defensa y requisitos](docs/DEFENSA-RETO-2.md) relaciona cada requisito con su implementación y propone un recorrido de cliente, administrador y repartidor. Describe MVC, acceso a datos, Observer, middleware e inyección de dependencias con ejemplos reales del proyecto.

La administración ofrece **Configuración y datos** para seleccionar cualquier tabla, ver sus campos autorizados y abrir su gestión. Productos, precios, stock, promociones, usuarios, tarifas y parámetros fiscales se modifican desde sus formularios. Las variables de infraestructura y los secretos se configuran en el host y se mantienen fuera del navegador.

El acceso con un nombre breve se provisiona una vez sobre el administrador activo configurado por ADMIN_EMAIL. ADMIN_LOGIN_PASSWORD_HASH permite establecer un hash bcrypt privado; el provisionador revoca sus sesiones, audita la operación y evita restablecer la contraseña en despliegues posteriores con la misma configuración. El registro de clientes conserva su política de contraseñas y confirmación de correo.

## Reparto en el navegador

El repartidor dispone de mapa integrado, ruta desde su ubicación, inicio de recorrido, llegada, llamada y confirmación mediante código del comprador. Un único repartidor activo recibe automáticamente los pedidos a domicilio que cumplen sus requisitos. La asignación conserva la validación de pago, preparación y estado.

La captura continua empieza al iniciar el recorrido y requiere GPS autorizado. La ruta se vuelve a calcular con posiciones recientes; un navegador suspendido o un teléfono apagado no envía ubicación. El checkout pasa a retiro cuando no puede localizar el destino y exige confirmar de nuevo.

Los informes, auditorías y guías anteriores se conservan para trazabilidad. Las instrucciones de instalación nativa contenidas en documentos históricos ya no describen la distribución actual.
