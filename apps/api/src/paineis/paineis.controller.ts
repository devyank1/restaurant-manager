import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { lerCorpo } from '../comum/ler-corpo';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import type { SelecaoPeriodo } from './intervalo-negocio';
import { NegocioService } from './negocio.service';
import { PaineisService } from './paineis.service';
import type {
  ItemRecente,
  PainelEquipe,
  PainelEstacao,
  PainelGarcom,
  PainelNegocio,
} from './paineis.types';

const periodoSchema = z.enum(['DIA', 'SEMANA']).default('DIA');

/** `?periodo=` (padrão DIA) ou `?de=&ate=` juntos; misturar ou faltar um dá 422. */
const negocioSchema = z.union([
  z.object({ de: z.string(), ate: z.string() }).strict(),
  z
    .object({
      periodo: z.enum(['DIA', 'SEMANA', 'MES', 'TRIMESTRE']).default('DIA'),
    })
    .strict(),
]);

@Controller('equipe/painel')
@UseGuards(EquipeGuard)
export class PaineisController {
  constructor(
    private readonly paineis: PaineisService,
    private readonly negocioService: NegocioService,
  ) {}

  @Get()
  equipe(
    @Query('periodo') periodo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ): Promise<PainelEquipe> {
    return this.paineis.equipe(lerCorpo(periodoSchema, periodo), usuario);
  }

  @Get('negocio')
  negocio(
    @Query() busca: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ): Promise<PainelNegocio> {
    const sel: SelecaoPeriodo = lerCorpo(negocioSchema, busca);
    return this.negocioService.negocio(sel, usuario);
  }

  @Get('recentes')
  recentes(@UsuarioAtual() usuario: UsuarioToken): Promise<ItemRecente[]> {
    return this.negocioService.recentes(usuario);
  }

  @Get('eu')
  eu(@UsuarioAtual() usuario: UsuarioToken): Promise<PainelGarcom> {
    return this.paineis.eu(usuario);
  }

  @Get('estacao/:estacao')
  estacao(
    @Param('estacao') estacao: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ): Promise<PainelEstacao> {
    return this.paineis.estacao(estacao, usuario);
  }
}
