import {
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  Res,
  UnprocessableEntityException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { COM_RESTAURANTE, paraUsuarioEquipe } from './auth.service';
import { EquipeGuard } from './equipe.guard';
import type { UsuarioEquipe, UsuarioToken } from './equipe.types';
import { UsuarioAtual } from './usuario-atual.decorator';

const JPEG = [0xff, 0xd8, 0xff];

/**
 * Foto de perfil da equipe [spec painel-gerente §5.4]. Cada um troca a própria;
 * quem é do mesmo restaurante vê. `fotoVersao` negativa = removida (o próximo
 * envio continua a contagem, para o cache do navegador não mostrar a antiga).
 */
@Controller('equipe')
@UseGuards(EquipeGuard)
export class FotoController {
  constructor(private readonly prisma: PrismaService) {}

  @Put('eu/foto')
  async enviar(
    @Req() req: Request,
    @UsuarioAtual() usuario: UsuarioToken,
  ): Promise<UsuarioEquipe> {
    const corpo: unknown = req.body;
    if (
      !Buffer.isBuffer(corpo) ||
      corpo.length < JPEG.length ||
      JPEG.some((b, i) => corpo[i] !== b)
    ) {
      throw new UnprocessableEntityException({
        mensagem: 'Envie uma imagem JPEG',
      });
    }
    await this.prisma.$executeRaw`
      UPDATE "Usuario"
      SET foto = ${corpo}, "fotoVersao" = ABS("fotoVersao") + 1
      WHERE id = ${usuario.id}`;
    return this.eu(usuario.id);
  }

  @Delete('eu/foto')
  async remover(@UsuarioAtual() usuario: UsuarioToken): Promise<UsuarioEquipe> {
    await this.prisma.$executeRaw`
      UPDATE "Usuario"
      SET foto = NULL, "fotoVersao" = -ABS("fotoVersao")
      WHERE id = ${usuario.id}`;
    return this.eu(usuario.id);
  }

  @Get('usuarios/:id/foto')
  async ler(
    @Param('id', new ParseUUIDPipe({ errorHttpStatusCode: 404 })) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
    @Res() res: Response,
  ): Promise<void> {
    const u = await this.prisma.usuario.findFirst({
      where: { id, restauranteId: usuario.restauranteId },
      select: { foto: true },
    });
    if (!u?.foto) throw new NotFoundException({ mensagem: 'Sem foto' });
    res
      .type('image/jpeg')
      .set('Cache-Control', 'private, max-age=31536000, immutable')
      .send(Buffer.from(u.foto));
  }

  private async eu(id: string): Promise<UsuarioEquipe> {
    const u = await this.prisma.usuario.findUniqueOrThrow({
      where: { id },
      include: COM_RESTAURANTE,
    });
    return paraUsuarioEquipe(u);
  }
}
