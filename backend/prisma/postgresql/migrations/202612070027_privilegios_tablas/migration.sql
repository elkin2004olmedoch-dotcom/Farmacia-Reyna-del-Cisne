-- Express is the only data API. Scope revocation to pharmacy tables in shared projects.
BEGIN;
DO $$
DECLARE
  tabla text;
  rol name;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'Producto','Usuario','Rol','UsuarioRol','EmailVerification','Pedido','PedidoDetalle',
    'Promocion','PedidoEstado','Semilla','ConfiguracionFiscal','Proveedor','Lote',
    'MovimientoInventario','MovimientoLote','PedidoDetalleLote','ConfiguracionEmisor',
    'SecuenciaFactura','FacturaPedido','ZonaEntrega','ZonaEntregaTarifa','Entrega',
    'SesionMovil','Pago','PagoPractica','SesionWeb','PasswordReset','AdminMfa',
    'AdminMfaRecuperacion','AuditoriaAdmin','DireccionGuardada','Favorito','ResenaProducto',
    'EntregaIncidencia','RegistroPendiente','RevisionCatalogo','CompraProveedor','_prisma_migrations'
  ] LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', tabla);
    FOR rol IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated') LOOP
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', tabla, rol);
    END LOOP;
  END LOOP;
END $$;
COMMIT;
