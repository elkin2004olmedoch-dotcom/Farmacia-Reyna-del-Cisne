-- Read-only inventory for the dedicated pharmacy public schema. Includes future tables.
WITH roles_api AS (
  SELECT 'public'::text AS rol
  UNION ALL SELECT rolname::text FROM pg_roles WHERE rolname IN ('anon','authenticated')
)
SELECT c.relname AS tabla, r.rol, c.relrowsecurity AS rls,
       EXISTS (SELECT FROM pg_policy p WHERE p.polrelid = c.oid) AS tiene_politicas,
       has_table_privilege(r.rol, c.oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         OR CASE WHEN current_setting('server_version_num')::integer >= 170000
                 THEN has_table_privilege(r.rol, c.oid, 'MAINTAIN') ELSE false END
         OR has_any_column_privilege(r.rol, c.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
         AS tiene_privilegios,
       EXISTS (
         SELECT FROM pg_trigger t
         WHERE t.tgrelid = c.oid
           AND t.tgname IN ('audit_cambio_fila','audit_cambio_truncate','conservar_historial')
           AND has_function_privilege(r.rol, t.tgfoid, 'EXECUTE')
       ) AS puede_ejecutar_funcion_historial
FROM pg_class c CROSS JOIN roles_api r
WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p')
ORDER BY c.relname, r.rol;
