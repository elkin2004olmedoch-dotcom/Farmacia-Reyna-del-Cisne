ALTER TABLE "Lote" ADD COLUMN "loteFabricante" TEXT CHECK (length("loteFabricante") BETWEEN 1 AND 80);
