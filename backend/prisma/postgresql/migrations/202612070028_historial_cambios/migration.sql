BEGIN;
CREATE TABLE "CambioTabla" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tabla" TEXT NOT NULL,
  "operacion" TEXT NOT NULL CHECK ("operacion" IN ('INSERT','UPDATE','DELETE','TRUNCATE')),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CambioTabla_createdAt_id_idx" ON "CambioTabla"("createdAt","id");
ALTER TABLE "CambioTabla" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."CambioTabla" FROM PUBLIC;

CREATE FUNCTION public.farmacia_registrar_cambio() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  INSERT INTO public."CambioTabla" ("id","tabla","operacion","createdAt")
    VALUES (gen_random_uuid()::text,TG_TABLE_NAME,TG_OP,timezone('UTC',clock_timestamp()));
  RETURN NULL;
END $$;

CREATE FUNCTION public.farmacia_conservar_historial() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'El historial de cambios es de solo inserción.' USING ERRCODE='42501';
END $$;
REVOKE ALL ON FUNCTION public.farmacia_registrar_cambio(), public.farmacia_conservar_historial() FROM PUBLIC;
CREATE TRIGGER conservar_historial BEFORE UPDATE OR DELETE OR TRUNCATE ON public."CambioTabla"
  FOR EACH STATEMENT EXECUTE FUNCTION public.farmacia_conservar_historial();

DO $$
DECLARE
  tabla text;
  rol name;
BEGIN
  FOR rol IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
    EXECUTE format('REVOKE ALL ON TABLE public."CambioTabla" FROM %I',rol);
    EXECUTE format('REVOKE ALL ON FUNCTION public.farmacia_registrar_cambio(), public.farmacia_conservar_historial() FROM %I',rol);
  END LOOP;
  FOREACH tabla IN ARRAY ARRAY[
    'Producto','Usuario','Rol','UsuarioRol','EmailVerification','Pedido',
    'PedidoDetalle','Promocion','PedidoEstado','Semilla','ConfiguracionFiscal','Proveedor',
    'CompraProveedor','Lote','MovimientoInventario','MovimientoLote','PedidoDetalleLote','ConfiguracionEmisor',
    'SecuenciaFactura','FacturaPedido','ZonaEntrega','ZonaEntregaTarifa','Entrega','SesionMovil',
    'Pago','PagoPractica','SesionWeb','PasswordReset','AdminMfa','AdminMfaRecuperacion',
    'AuditoriaAdmin','DireccionGuardada','Favorito','ResenaProducto','EntregaIncidencia','RegistroPendiente',
    'RevisionCatalogo'
  ] LOOP
    EXECUTE format('CREATE TRIGGER audit_cambio_fila AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.farmacia_registrar_cambio()',tabla);
    EXECUTE format('CREATE TRIGGER audit_cambio_truncate AFTER TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.farmacia_registrar_cambio()',tabla);
  END LOOP;
END $$;
COMMIT;
