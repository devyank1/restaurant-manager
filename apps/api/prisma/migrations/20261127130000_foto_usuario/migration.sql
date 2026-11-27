-- Foto de perfil da equipe (JPEG pequeno) e versão para o cache.
ALTER TABLE "Usuario" ADD COLUMN     "foto" BYTEA,
ADD COLUMN     "fotoVersao" INTEGER NOT NULL DEFAULT 0;
