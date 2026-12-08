# Recorridos de la farmacia con teclado

Se simularon cinco perfiles con cinco tareas por perfil. Los nombres identifican el propósito de cada recorrido. No participaron personas de esas edades. Playwright envía las teclas a Chrome y comprueba qué control recibe el foco y qué cambio produce la acción.

| Perfil | Cinco tareas | Dificultad observada |
| --- | --- | --- |
| Niño | 1. Saltar la cabecera del catálogo. 2. Cerrar y reabrir una pregunta de ayuda. 3. Ampliar la foto y volver al producto. 4. Preguntar a Goti por «Eucerim» y encontrar Eucerin. 5. Abrir el menú del teléfono y entrar en Productos. | El acceso a Goti quedaba después del catálogo. Al abrir el menú, el foco permanecía en el botón de apertura. |
| Adolescente | 1. Elegir una sugerencia del buscador. 2. Salir del buscador móvil. 3. Cambiar de categoría. 4. Marcar un producto para comparar. 5. Aumentar la cantidad en la ficha. | Los cinco controles respondieron al teclado en la primera ejecución. |
| Adulta | 1. Añadir un producto al carrito. 2. Cambiar las unidades y conservar el foco. 3. Abrir el registro. 4. Buscar Eucerin en el kárdex. 5. Revisar la ayuda de pago y completar una compra para retiro. | Al entrar en la compra con una conexión lenta, activar «Saltar al contenido» antes de que terminara la carga dejaba el foco fuera del formulario. Ahora se cumple el salto al finalizar la carga si la persona sigue esperándolo. |
| Experto en interfaces | 1. Saltar al contenido de Ember conservando la ruta. 2. Abrir el alta de un proveedor. 3. Cancelar alta, edición y baja y regresar al botón de origen. 4. Recorrer el carrito hacia delante y atrás. 5. Cambiar el historial de acciones al historial por tabla. | Ember carecía de un salto al contenido. Al reemplazar el listado por el formulario se perdía el lugar, también al cancelar. |
| Adulto mayor | 1. Consultar ayuda a 320 px con texto al 125 %. 2. Cerrar Goti y volver a su acceso. 3. Retroceder de contraseña a usuario. 4. Cerrar el menú móvil. 5. Enviar el acceso vacío y encontrar el campo que falta. | Faltaba un acceso corto a Goti al que regresar. La vista estrecha de ayuda conservó el foco y cabía sin desplazamiento horizontal. |

## Cómo reproducirlos

Desde la raíz del repositorio, con las dependencias instaladas y Chrome disponible:

```sh
npm run test:browser -- teclado-perfiles
```

El comando inicia la farmacia en un servidor local de pruebas. La base se restablece entre casos. Cada recorrido se ejecuta en los proyectos de escritorio y móvil. Las tareas específicas de menú usan 375 px y la de texto ampliado usa 320 px.

Para reproducir un recorrido a mano, abre el catálogo y pulsa **Tab**. El primer acceso permite saltar al contenido y el siguiente abre Goti. Activa con **Enter**, escribe el nombre de un producto y pulsa **Escape** para regresar al mismo acceso. **Mayús + Tab** recorre los controles hacia atrás. En listas y botones de opción se usan las flechas; **Espacio** cambia las casillas.

## Resultado del 7 de diciembre de 2026

Los 25 recorridos pasaron en las dos configuraciones de pantalla de Chrome, para un total de 50 ejecuciones correctas. La prueba de compra reproduce una carga lenta y comprueba que el pedido quedó registrado. La de proveedores crea un registro temporal antes de probar la edición y la cancelación de la baja. También pasaron las dos pruebas unitarias y las ocho pruebas de navegador de Ember, así como su análisis estático.
