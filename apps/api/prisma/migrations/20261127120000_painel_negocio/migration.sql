-- Painel do negócio: períodos de até 366 dias por data de confirmação e de fechamento.
CREATE INDEX "Rodada_restauranteId_confirmadaEm_idx" ON "Rodada"("restauranteId", "confirmadaEm");

CREATE INDEX "SessaoMesa_restauranteId_fechadaEm_idx" ON "SessaoMesa"("restauranteId", "fechadaEm");
