BEGIN;
CREATE TABLE "CompraProveedor" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "proveedorId" TEXT NOT NULL REFERENCES "Proveedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "fecha" TEXT NOT NULL,
  "comprobante" TEXT
);
CREATE UNIQUE INDEX "CompraProveedor_proveedorId_comprobante_key" ON "CompraProveedor"("proveedorId", "comprobante");
ALTER TABLE "Lote" ADD COLUMN "compraId" TEXT REFERENCES "CompraProveedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Lote" ADD COLUMN "renglon" INTEGER CHECK ("renglon" BETWEEN 1 AND 50);
ALTER TABLE "Lote" ADD COLUMN "cantidadRecibida" INTEGER CHECK ("cantidadRecibida" BETWEEN 1 AND 100000);
CREATE UNIQUE INDEX "Lote_compraId_renglon_key" ON "Lote"("compraId", "renglon");
ALTER TABLE "CompraProveedor" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "CompraProveedor" FROM PUBLIC;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon') THEN
    REVOKE ALL ON TABLE "CompraProveedor" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN
    REVOKE ALL ON TABLE "CompraProveedor" FROM authenticated;
  END IF;
END $$;
COMMIT;
