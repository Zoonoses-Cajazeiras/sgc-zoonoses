import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';

import { Prisma, StatusOcorrencia } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

import { AddOccurrenceNoteDto } from './dto/add-occurrence-note.dto.js';
import { UpdateOccurrenceStatusDto } from './dto/update-occurrence-status.dto.js';

@Injectable()
export class AdminOccurrencesService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(
    organizacaoId: string,
    page?: string,
    limit?: string,
    search?: string,
    status?: string,
    tipoId?: string,
  ) {
    const pagina = Math.max(Number(page) || 1, 1);
    const tamanho = Math.min(Math.max(Number(limit) || 10, 1), 50);

    const where: Prisma.OcorrenciaWhereInput = { organizacaoId };

    if (status && (Object.values(StatusOcorrencia) as string[]).includes(status)) {
      where.status = status as StatusOcorrencia;
    }
    if (tipoId) {
      where.tipoOcorrenciaId = tipoId;
    }
    if (search?.trim()) {
      where.OR = [
        { protocolo: { contains: search.trim(), mode: 'insensitive' } },
        { endereco: { contains: search.trim(), mode: 'insensitive' } },
      ];
    }

    const [total, data] = await this.prisma.$transaction([
      this.prisma.ocorrencia.count({ where }),
      this.prisma.ocorrencia.findMany({
        where,
        include: {
          tipo: { select: { id: true, nome: true } },
          tutor: { select: { id: true, usuario: { select: { nome: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (pagina - 1) * tamanho,
        take: tamanho,
      }),
    ]);

    return { data, total, page: pagina, limit: tamanho };
  }

  async consultar(id: string, organizacaoId: string) {
    const ocorrencia = await this.prisma.ocorrencia.findFirst({
      where: { id, organizacaoId },
      include: {
        tipo: { select: { id: true, nome: true } },
        animal: { select: { id: true, nome: true, especie: true } },
        tutor: {
          select: {
            id: true,
            telefone: true,
            usuario: { select: { nome: true, email: true } },
          },
        },
        historicos: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!ocorrencia) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }
    return ocorrencia;
  }

  async historico(id: string, organizacaoId: string) {
    await this.consultar(id, organizacaoId);
    return this.prisma.historicoOcorrencia.findMany({
      where: { ocorrenciaId: id },
      orderBy: { createdAt: 'asc' },
    });
  }

  async alterarStatus(
    id: string,
    organizacaoId: string,
    usuarioId: string,
    dto: UpdateOccurrenceStatusDto,
  ) {
    const atual = await this.prisma.ocorrencia.findFirst({
      where: { id, organizacaoId },
      select: { id: true, status: true },
    });
    if (!atual) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }
    if (atual.status === dto.status) {
      throw new BadRequestException('A ocorrência já está com este status.');
    }

    const observacao = dto.observacao?.trim() || null;
    if (dto.status === StatusOcorrencia.RESOLVIDA && !observacao) {
      throw new BadRequestException('Informe a conclusão ao marcar como resolvida.');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.ocorrencia.update({
        where: { id },
        data: {
          status: dto.status,
          ...(dto.status === StatusOcorrencia.RESOLVIDA
            ? { resolvidaEm: new Date(), conclusao: observacao }
            : {}),
        },
      });

      await tx.historicoOcorrencia.create({
        data: {
          ocorrenciaId: id,
          statusAnterior: atual.status,
          statusNovo: dto.status,
          observacao,
          alteradoPorId: usuarioId,
        },
      });

      return tx.ocorrencia.findUnique({
        where: { id },
        include: { historicos: { orderBy: { createdAt: 'asc' } } },
      });
    });
  }

  async adicionarAtualizacao(
    id: string,
    organizacaoId: string,
    usuarioId: string,
    dto: AddOccurrenceNoteDto,
  ) {
    const atual = await this.prisma.ocorrencia.findFirst({
      where: { id, organizacaoId },
      select: { status: true },
    });
    if (!atual) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }
    return this.prisma.historicoOcorrencia.create({
      data: {
        ocorrenciaId: id,
        statusAnterior: atual.status,
        statusNovo: atual.status,
        observacao: dto.observacao.trim(),
        alteradoPorId: usuarioId,
      },
    });
  }
}
