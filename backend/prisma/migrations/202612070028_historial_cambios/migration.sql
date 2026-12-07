BEGIN;
CREATE TABLE "CambioTabla" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "tabla" TEXT NOT NULL,
  "operacion" TEXT NOT NULL CHECK ("operacion" IN ('INSERT','UPDATE','DELETE','TRUNCATE')),
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "CambioTabla_createdAt_id_idx" ON "CambioTabla"("createdAt","id");

CREATE TRIGGER conservar_historial_update BEFORE UPDATE ON "CambioTabla" BEGIN SELECT RAISE(ABORT,'El historial de cambios es de solo inserción.'); END;
CREATE TRIGGER conservar_historial_delete BEFORE DELETE ON "CambioTabla" BEGIN SELECT RAISE(ABORT,'El historial de cambios es de solo inserción.'); END;

-- SQLite requiere un trigger por tabla y operación. Cada entrada participa en la misma transacción que la fila.
CREATE TRIGGER "audit_cambio_Producto_INSERT" AFTER INSERT ON "Producto" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Producto','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Producto_UPDATE" AFTER UPDATE ON "Producto" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Producto','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Producto_DELETE" AFTER DELETE ON "Producto" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Producto','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Usuario_INSERT" AFTER INSERT ON "Usuario" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Usuario','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Usuario_UPDATE" AFTER UPDATE ON "Usuario" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Usuario','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Usuario_DELETE" AFTER DELETE ON "Usuario" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Usuario','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Rol_INSERT" AFTER INSERT ON "Rol" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Rol','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Rol_UPDATE" AFTER UPDATE ON "Rol" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Rol','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Rol_DELETE" AFTER DELETE ON "Rol" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Rol','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_UsuarioRol_INSERT" AFTER INSERT ON "UsuarioRol" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'UsuarioRol','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_UsuarioRol_UPDATE" AFTER UPDATE ON "UsuarioRol" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'UsuarioRol','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_UsuarioRol_DELETE" AFTER DELETE ON "UsuarioRol" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'UsuarioRol','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_EmailVerification_INSERT" AFTER INSERT ON "EmailVerification" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'EmailVerification','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_EmailVerification_UPDATE" AFTER UPDATE ON "EmailVerification" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'EmailVerification','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_EmailVerification_DELETE" AFTER DELETE ON "EmailVerification" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'EmailVerification','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Pedido_INSERT" AFTER INSERT ON "Pedido" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Pedido','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Pedido_UPDATE" AFTER UPDATE ON "Pedido" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Pedido','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Pedido_DELETE" AFTER DELETE ON "Pedido" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Pedido','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_PedidoDetalle_INSERT" AFTER INSERT ON "PedidoDetalle" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoDetalle','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PedidoDetalle_UPDATE" AFTER UPDATE ON "PedidoDetalle" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoDetalle','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PedidoDetalle_DELETE" AFTER DELETE ON "PedidoDetalle" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoDetalle','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Promocion_INSERT" AFTER INSERT ON "Promocion" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Promocion','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Promocion_UPDATE" AFTER UPDATE ON "Promocion" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Promocion','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Promocion_DELETE" AFTER DELETE ON "Promocion" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Promocion','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_PedidoEstado_INSERT" AFTER INSERT ON "PedidoEstado" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoEstado','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PedidoEstado_UPDATE" AFTER UPDATE ON "PedidoEstado" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoEstado','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PedidoEstado_DELETE" AFTER DELETE ON "PedidoEstado" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoEstado','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Semilla_INSERT" AFTER INSERT ON "Semilla" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Semilla','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Semilla_UPDATE" AFTER UPDATE ON "Semilla" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Semilla','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Semilla_DELETE" AFTER DELETE ON "Semilla" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Semilla','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_ConfiguracionFiscal_INSERT" AFTER INSERT ON "ConfiguracionFiscal" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ConfiguracionFiscal','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ConfiguracionFiscal_UPDATE" AFTER UPDATE ON "ConfiguracionFiscal" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ConfiguracionFiscal','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ConfiguracionFiscal_DELETE" AFTER DELETE ON "ConfiguracionFiscal" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ConfiguracionFiscal','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Proveedor_INSERT" AFTER INSERT ON "Proveedor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Proveedor','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Proveedor_UPDATE" AFTER UPDATE ON "Proveedor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Proveedor','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Proveedor_DELETE" AFTER DELETE ON "Proveedor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Proveedor','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_CompraProveedor_INSERT" AFTER INSERT ON "CompraProveedor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'CompraProveedor','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_CompraProveedor_UPDATE" AFTER UPDATE ON "CompraProveedor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'CompraProveedor','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_CompraProveedor_DELETE" AFTER DELETE ON "CompraProveedor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'CompraProveedor','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Lote_INSERT" AFTER INSERT ON "Lote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Lote','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Lote_UPDATE" AFTER UPDATE ON "Lote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Lote','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Lote_DELETE" AFTER DELETE ON "Lote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Lote','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_MovimientoInventario_INSERT" AFTER INSERT ON "MovimientoInventario" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'MovimientoInventario','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_MovimientoInventario_UPDATE" AFTER UPDATE ON "MovimientoInventario" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'MovimientoInventario','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_MovimientoInventario_DELETE" AFTER DELETE ON "MovimientoInventario" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'MovimientoInventario','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_MovimientoLote_INSERT" AFTER INSERT ON "MovimientoLote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'MovimientoLote','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_MovimientoLote_UPDATE" AFTER UPDATE ON "MovimientoLote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'MovimientoLote','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_MovimientoLote_DELETE" AFTER DELETE ON "MovimientoLote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'MovimientoLote','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_PedidoDetalleLote_INSERT" AFTER INSERT ON "PedidoDetalleLote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoDetalleLote','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PedidoDetalleLote_UPDATE" AFTER UPDATE ON "PedidoDetalleLote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoDetalleLote','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PedidoDetalleLote_DELETE" AFTER DELETE ON "PedidoDetalleLote" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PedidoDetalleLote','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_ConfiguracionEmisor_INSERT" AFTER INSERT ON "ConfiguracionEmisor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ConfiguracionEmisor','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ConfiguracionEmisor_UPDATE" AFTER UPDATE ON "ConfiguracionEmisor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ConfiguracionEmisor','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ConfiguracionEmisor_DELETE" AFTER DELETE ON "ConfiguracionEmisor" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ConfiguracionEmisor','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_SecuenciaFactura_INSERT" AFTER INSERT ON "SecuenciaFactura" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SecuenciaFactura','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_SecuenciaFactura_UPDATE" AFTER UPDATE ON "SecuenciaFactura" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SecuenciaFactura','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_SecuenciaFactura_DELETE" AFTER DELETE ON "SecuenciaFactura" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SecuenciaFactura','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_FacturaPedido_INSERT" AFTER INSERT ON "FacturaPedido" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'FacturaPedido','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_FacturaPedido_UPDATE" AFTER UPDATE ON "FacturaPedido" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'FacturaPedido','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_FacturaPedido_DELETE" AFTER DELETE ON "FacturaPedido" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'FacturaPedido','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_ZonaEntrega_INSERT" AFTER INSERT ON "ZonaEntrega" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ZonaEntrega','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ZonaEntrega_UPDATE" AFTER UPDATE ON "ZonaEntrega" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ZonaEntrega','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ZonaEntrega_DELETE" AFTER DELETE ON "ZonaEntrega" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ZonaEntrega','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_ZonaEntregaTarifa_INSERT" AFTER INSERT ON "ZonaEntregaTarifa" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ZonaEntregaTarifa','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ZonaEntregaTarifa_UPDATE" AFTER UPDATE ON "ZonaEntregaTarifa" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ZonaEntregaTarifa','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ZonaEntregaTarifa_DELETE" AFTER DELETE ON "ZonaEntregaTarifa" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ZonaEntregaTarifa','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Entrega_INSERT" AFTER INSERT ON "Entrega" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Entrega','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Entrega_UPDATE" AFTER UPDATE ON "Entrega" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Entrega','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Entrega_DELETE" AFTER DELETE ON "Entrega" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Entrega','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_SesionMovil_INSERT" AFTER INSERT ON "SesionMovil" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SesionMovil','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_SesionMovil_UPDATE" AFTER UPDATE ON "SesionMovil" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SesionMovil','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_SesionMovil_DELETE" AFTER DELETE ON "SesionMovil" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SesionMovil','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Pago_INSERT" AFTER INSERT ON "Pago" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Pago','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Pago_UPDATE" AFTER UPDATE ON "Pago" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Pago','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Pago_DELETE" AFTER DELETE ON "Pago" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Pago','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_PagoPractica_INSERT" AFTER INSERT ON "PagoPractica" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PagoPractica','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PagoPractica_UPDATE" AFTER UPDATE ON "PagoPractica" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PagoPractica','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PagoPractica_DELETE" AFTER DELETE ON "PagoPractica" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PagoPractica','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_SesionWeb_INSERT" AFTER INSERT ON "SesionWeb" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SesionWeb','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_SesionWeb_UPDATE" AFTER UPDATE ON "SesionWeb" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SesionWeb','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_SesionWeb_DELETE" AFTER DELETE ON "SesionWeb" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'SesionWeb','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_PasswordReset_INSERT" AFTER INSERT ON "PasswordReset" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PasswordReset','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PasswordReset_UPDATE" AFTER UPDATE ON "PasswordReset" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PasswordReset','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_PasswordReset_DELETE" AFTER DELETE ON "PasswordReset" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'PasswordReset','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_AdminMfa_INSERT" AFTER INSERT ON "AdminMfa" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AdminMfa','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_AdminMfa_UPDATE" AFTER UPDATE ON "AdminMfa" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AdminMfa','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_AdminMfa_DELETE" AFTER DELETE ON "AdminMfa" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AdminMfa','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_AdminMfaRecuperacion_INSERT" AFTER INSERT ON "AdminMfaRecuperacion" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AdminMfaRecuperacion','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_AdminMfaRecuperacion_UPDATE" AFTER UPDATE ON "AdminMfaRecuperacion" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AdminMfaRecuperacion','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_AdminMfaRecuperacion_DELETE" AFTER DELETE ON "AdminMfaRecuperacion" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AdminMfaRecuperacion','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_AuditoriaAdmin_INSERT" AFTER INSERT ON "AuditoriaAdmin" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AuditoriaAdmin','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_AuditoriaAdmin_UPDATE" AFTER UPDATE ON "AuditoriaAdmin" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AuditoriaAdmin','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_AuditoriaAdmin_DELETE" AFTER DELETE ON "AuditoriaAdmin" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'AuditoriaAdmin','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_DireccionGuardada_INSERT" AFTER INSERT ON "DireccionGuardada" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'DireccionGuardada','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_DireccionGuardada_UPDATE" AFTER UPDATE ON "DireccionGuardada" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'DireccionGuardada','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_DireccionGuardada_DELETE" AFTER DELETE ON "DireccionGuardada" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'DireccionGuardada','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_Favorito_INSERT" AFTER INSERT ON "Favorito" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Favorito','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Favorito_UPDATE" AFTER UPDATE ON "Favorito" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Favorito','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_Favorito_DELETE" AFTER DELETE ON "Favorito" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'Favorito','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_ResenaProducto_INSERT" AFTER INSERT ON "ResenaProducto" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ResenaProducto','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ResenaProducto_UPDATE" AFTER UPDATE ON "ResenaProducto" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ResenaProducto','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_ResenaProducto_DELETE" AFTER DELETE ON "ResenaProducto" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'ResenaProducto','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_EntregaIncidencia_INSERT" AFTER INSERT ON "EntregaIncidencia" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'EntregaIncidencia','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_EntregaIncidencia_UPDATE" AFTER UPDATE ON "EntregaIncidencia" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'EntregaIncidencia','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_EntregaIncidencia_DELETE" AFTER DELETE ON "EntregaIncidencia" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'EntregaIncidencia','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_RegistroPendiente_INSERT" AFTER INSERT ON "RegistroPendiente" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'RegistroPendiente','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_RegistroPendiente_UPDATE" AFTER UPDATE ON "RegistroPendiente" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'RegistroPendiente','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_RegistroPendiente_DELETE" AFTER DELETE ON "RegistroPendiente" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'RegistroPendiente','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;

CREATE TRIGGER "audit_cambio_RevisionCatalogo_INSERT" AFTER INSERT ON "RevisionCatalogo" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'RevisionCatalogo','INSERT',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_RevisionCatalogo_UPDATE" AFTER UPDATE ON "RevisionCatalogo" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'RevisionCatalogo','UPDATE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
CREATE TRIGGER "audit_cambio_RevisionCatalogo_DELETE" AFTER DELETE ON "RevisionCatalogo" BEGIN INSERT INTO "CambioTabla" ("id","tabla","operacion","createdAt") VALUES (lower(hex(randomblob(16))),'RevisionCatalogo','DELETE',strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
COMMIT;
