import { Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import { NotificacoesService, type Notificacoes } from './notificacoes.service';

@Controller('equipe/notificacoes')
@UseGuards(EquipeGuard)
export class NotificacoesController {
  constructor(private readonly notificacoes: NotificacoesService) {}

  @Get()
  listar(@UsuarioAtual() usuario: UsuarioToken): Promise<Notificacoes> {
    return this.notificacoes.listar(usuario);
  }

  @Post('vistas')
  @HttpCode(204)
  async vistas(@UsuarioAtual() usuario: UsuarioToken): Promise<void> {
    await this.notificacoes.marcarVistas(usuario);
  }
}
