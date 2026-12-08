# Respaldo PostgreSQL previo a la migración 028

`setup:production` siempre ejecuta `scripts/snapshot-postgres.cjs` entre la generación del cliente y las migraciones. Una instalación existente con la migración 028 pendiente requiere una copia lógica nueva y verificada, incluso si ya aplicó la 019. Cada intento que encuentre la 028 pendiente crea y recupera su propio objeto. Un fallo de lectura, configuración, cifrado, almacenamiento o verificación detiene el despliegue antes de ejecutar las migraciones.

La clave debe contener exactamente 32 bytes aleatorios en base64 canónico. Se configura únicamente en el entorno privado del servidor y se conserva por separado del objeto cifrado. `POSTGRES_BACKUP_BUCKET` identifica un bucket privado distinto del de imágenes; el valor predeterminado es `farmacia-respaldos`. Se reutilizan `SUPABASE_URL` y `SUPABASE_SECRET_KEY` del servidor. Ninguna de estas claves debe entrar en Git, informes, capturas ni ZIP de entrega.

El control distingue dos casos en los que se puede continuar sin generar este objeto: un esquema público nuevo sin tablas, o con sólo un historial Prisma vacío, y una 028 ya finalizada sin reversión. Una base existente pendiente sin clave válida se detiene, incluso si `SKIP_INITIAL_SEED=true`. El destino exige el origen HTTPS oficial del proyecto Supabase y una clave moderna `sb_secret_…`. Sólo se envía mediante la cabecera `apikey`. [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

## Contenido y consistencia

La transacción PostgreSQL es `RepeatableRead` y de sólo lectura. Captura todas las tablas existentes del esquema `public` y su historial `_prisma_migrations`. Usa las columnas que realmente existían en el instante de lectura. Rechaza tablas desconocidas, otro esquema activo o una base poblada sin historial Prisma. `SET LOCAL row_security = off` hace que PostgreSQL rechace la lectura si las políticas filtrarían filas para la cuenta del respaldo.

Cada fila se guarda como texto obtenido con `row_to_json(t)::text`. Los números de las filas no se convierten a `Number` de JavaScript. El contenedor incluye versión, proveedor, fecha, filas por tabla y sus conteos. Se limita a 64 MiB de contenido serializado; una base mayor detiene este mecanismo y requiere otro procedimiento de respaldo.

El contenido se cifra en memoria con AES-256-GCM y un IV aleatorio de 12 bytes. El formato binario contiene la marca `FRCPG019` seguida de un byte cero, el IV, la etiqueta GCM de 16 bytes y el contenido cifrado. La marca también se autentica. No se escribe una copia local en texto plano.

## Almacenamiento y verificación

Se consulta el bucket y se exige `public:false`. Sólo se crea cuando Storage devuelve una ausencia estructurada exacta: HTTP 400 o 404, `statusCode` 404 y los campos `error` y `message` iguales a `Bucket not found`. Su respuesta JSON está limitada a 8 KiB. Un error de permisos o un 404 genérico no autoriza crear el bucket. Este caso se corresponde con la [definición oficial de NoSuchBucket](https://github.com/supabase/storage/blob/master/src/internal/errors/codes.ts).

La carga usa un nombre nuevo `028-fecha-UUID.bin` y prohíbe sobrescribir. Después descarga ese objeto por el endpoint autenticado, compara su SHA-256, valida la etiqueta AES-GCM y comprueba las filas y los conteos por tabla. El log de Render identifica el objeto con `Respaldo PostgreSQL 028 verificado por descarga y descifrado`. Después de migrar, el marcador `Permisos PostgreSQL verificados` indica el número de tablas y roles comprobados. Un fallo en esta segunda comprobación detiene el resto de la preparación. [Descarga privada de Storage](https://supabase.com/docs/guides/storage/serving/downloads).

## Recuperación y límites

Para recuperar el respaldo, localizar el nombre de objeto exacto en el log privado de Render, descargarlo autenticado desde el bucket privado y usar `decryptSnapshot(bytes, key)` en un entorno de recuperación aislado con la clave original. Acepta tanto los objetos anteriores `019-…` como los nuevos `028-…` y rechaza claves incorrectas o bytes alterados. El contenido incluye el instante de lectura, tablas, filas, conteos e historial de Prisma. El DDL está versionado en Git y los archivos de imágenes tienen un respaldo independiente.

Una recuperación debe prepararse en otra base PostgreSQL con el esquema correspondiente al historial del objeto. Las filas textuales permiten una importación tipada mediante PostgreSQL sin pasar los números por JavaScript. Antes de sustituir la base activa deben comprobarse conteos, claves foráneas, relaciones y acceso; también deben invalidarse sesiones, permisos pendientes y códigos de recuperación que pudieran volver a habilitarse. Este script no realiza una restauración automática ni elimina datos de producción.

Las pruebas usan PostgreSQL temporal y un doble de Storage. Cubren bases vacías, la 019 ya aplicada, ausencia de claves antes de 028, descarga alterada y comparación de las filas y los conteos con cada tabla del esquema existente. Comprueban también la lectura consistente frente a una escritura concurrente y la detección de permisos sobrantes después de migrar.

Este respaldo permite conservar el estado anterior a la migración; no evita el breve periodo de incompatibilidad del proceso antiguo mientras Render prepara el nuevo. La publicación requiere verificar el backend actualizado antes del frontend. Un rollback del servicio no restaura automáticamente la base externa, según la [documentación de Render](https://render.com/docs/rollbacks).
