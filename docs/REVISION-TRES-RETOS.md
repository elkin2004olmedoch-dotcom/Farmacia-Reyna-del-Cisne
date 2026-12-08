# Verificación de los tres retos

| Reto | Dónde verlo | Qué comprobar |
| --- | --- | --- |
| 1 · tienda estática | [Catálogo histórico](https://farmacia-reina-del-cisne-aula.onrender.com/reto1/catalogo.html) | Añade un artículo, cambia su cantidad, recarga y vuelve a abrir el carrito. El precio, el total y las unidades proceden del catálogo JSON y del carrito del navegador. |
| 2 · tienda y administración MVC | [Tienda](https://farmacia-reina-del-cisne-aula.onrender.com/) · [Compras](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=lotes) · [Kárdex](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=kardex) · [Logs](https://farmacia-reina-del-cisne-aula.onrender.com/admin.html?tabla=auditoria) | Registra proveedor y fecha en la cabecera, revisa unidades y costo por línea, confirma y busca la referencia en el kárdex. Al vender al cliente, contrasta las salidas con el pedido y revisa las acciones administrativas en Logs. Usa el aula para crear datos de práctica. |
| 3 · frontend Ember | [Proveedores](https://farmacia-reina-del-cisne-aula.onrender.com/reto3.html#/proveedores) · [Informe](INFORME-RETO-3.pdf) | Con una sesión administrativa crea y edita un proveedor, recarga y comprueba su baja lógica. En otra sesión comprueba que un cliente carece de acceso. El módulo Ember consume la API del Reto 2. |

## Goti como cliente

Para abrir la ficha de Eucerin en el aula o en la principal y consultar las pruebas de esta versión, usa los [accesos para la defensa](../README.md#accesos-para-la-defensa).

1. En el catálogo, abre «¿Te ayudo?» y escribe «¿Tienen Eucerim?». Revisa el nombre, la foto y la ficha que ofrece la farmacia.
2. Escribe «ponme dos Photoaging al carrito porfa». Con una única coincidencia disponible, revisa producto, cantidad, precio unitario y subtotal. Con varias coincidencias, elige la presentación.
3. Pulsa «No, cancelar» y pide «mi carrito». Repite la petición, pulsa «Sí, confirmar» y recarga la página. Las dos unidades deben seguir en el carrito. Confirma otra vez sin una propuesta pendiente para comprobar que la compra no se duplica.
4. Pregunta por el horario, el envío o cómo pagar. Un pedido de diagnóstico se deriva al farmacéutico. Un tema ajeno recibe una explicación del alcance del asistente.

Gemini interpreta la petición en el servidor. La farmacia consulta su catálogo y vuelve a comprobar precio, existencias y restricciones antes de añadir. El cobro y la creación del pedido corresponden al checkout. En el Reto 1 publicado, el asistente respeta el catálogo y el carrito históricos. La versión estática abierta sin servidor conserva sus funciones locales; la consulta en línea requiere la API.

## Pruebas reproducibles

- `npm test` ejecuta las pruebas de los tres retos. Las de PostgreSQL requieren una instancia temporal local y las variables `PHARMACY_TEST_DATABASE_URL` y `PHARMACY_TEST_POSTGRES_META`.
- `npm run test:browser` recorre tienda y administración en escritorio y móvil. Los pedidos, pagos de práctica y cambios de inventario usan una base temporal.
- `npm run test:browser -- goti-consulta admin-companion` comprueba el carrito de Goti, las respuestas a clientes y las órdenes administrativas con confirmación.
- `npm run lint:reto3` y `npm run test:reto3` verifican el código Ember, su CRUD, permisos y recuperación de errores.
- Los detalles sobre el cifrado del alojamiento, la protección de SQLite y sus límites están en [Protección de las tablas](PROTECCION-DE-TABLAS.md).
