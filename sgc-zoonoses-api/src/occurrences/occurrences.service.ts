import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { StatusOcorrencia } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

import { CreateOccurrenceDto } from './dto/create-occurrence.dto.js';

interface AuthenticatedUser {
  id: string;
  organizacaoId: string;
  papel: string;
}

const TIPOS_PADRAO = [
  'Animal abandonado',
  'Animal encontrado',
  'Animal atropelado',
  'Animal em situação de risco',
  'Animal agressivo',
  'Suspeita de zoonose',
  'Animal doente',
  'Denúncia',
  'Acúmulo de animais',
  'Outras situações',
];

@Injectable()
export class OccurrencesService {
  constructor(private readonly prisma: PrismaService) {}

  private async buscarTutor(usuario: AuthenticatedUser) {
    if (usuario.papel !== 'TUTOR') {
      throw new ForbiddenException('Somente tutores podem realizar esta operação.');
    }
    const tutor = await this.prisma.tutor.findFirst({
      where: { usuarioId: usuario.id, organizacaoId: usuario.organizacaoId },
      select: { id: true },
    });
    if (!tutor) {
      throw new NotFoundException('Perfil de tutor não encontrado.');
    }
    return tutor;
  }

  private obterAnoAtual(): number {
    const ano = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Fortaleza',
      year: 'numeric',
    }).format(new Date());
    return Number(ano);
  }

  async listarTipos(usuario: AuthenticatedUser) {
    const total = await this.prisma.tipoOcorrencia.count({
      where: { organizacaoId: usuario.organizacaoId },
    });
    if (total === 0) {
      await this.prisma.tipoOcorrencia.createMany({
        data: TIPOS_PADRAO.map((nome) => ({
          organizacaoId: usuario.organizacaoId,
          nome,
        })),
        skipDuplicates: true,
      });
    }
    return this.prisma.tipoOcorrencia.findMany({
      where: { organizacaoId: usuario.organizacaoId, ativo: true },
      select: { id: true, nome: true, descricao: true },
      orderBy: { nome: 'asc' },
    });
  }

  async create(dto: CreateOccurrenceDto, usuario: AuthenticatedUser) {
    const tutor = await this.buscarTutor(usuario);

    const tipo = await this.prisma.tipoOcorrencia.findFirst({
      where: {
        id: dto.tipoOcorrenciaId,
        organizacaoId: usuario.organizacaoId,
        ativo: true,
      },
      select: { id: true },
    });
    if (!tipo) {
      throw new NotFoundException('Tipo de ocorrência não encontrado.');
    }

    let animalId: string | null = null;
    if (dto.animalId) {
      const animal = await this.prisma.animal.findFirst({
        where: {
          id: dto.animalId,
          tutorId: tutor.id,
          organizacaoId: usuario.organizacaoId,
          ativo: true,
        },
        select: { id: true },
      });
      if (!animal) {
        throw new NotFoundException('Animal não encontrado ou não pertence ao seu cadastro.');
      }
      animalId = animal.id;
    }

    const dataOcorrencia = new Date(dto.dataOcorrencia);
    if (dataOcorrencia.getTime() > Date.now()) {
      throw new BadRequestException('A data da ocorrência não pode ser futura.');
    }

    const prefixo = 'OC';
    const ano = this.obterAnoAtual();

    return this.prisma.$transaction(async (tx) => {
      const contador = await tx.contadorProtocolo.upsert({
        where: {
          organizacaoId_prefixo_ano: {
            organizacaoId: usuario.organizacaoId,
            prefixo,
            ano,
          },
        },
        create: {
          organizacaoId: usuario.organizacaoId,
          prefixo,
          ano,
          ultimoNumero: 1,
        },
        update: { ultimoNumero: { increment: 1 } },
        select: { ultimoNumero: true },
      });

      if (contador.ultimoNumero > 999999) {
        throw new InternalServerErrorException('O limite de protocolos foi atingido.');
      }

      const protocolo = `${prefixo}-${ano}-${String(contador.ultimoNumero).padStart(6, '0')}`;

      const ocorrencia = await tx.ocorrencia.create({
        data: {
          organizacaoId: usuario.organizacaoId,
          protocolo,
          tutorId: tutor.id,
          tipoOcorrenciaId: tipo.id,
          animalId,
          dataOcorrencia,
          localReferencia: dto.localReferencia?.trim() || null,
          endereco: dto.endereco.trim(),
          descricao: dto.descricao.trim(),
          informacoesAdicionais: dto.informacoesAdicionais?.trim() || null,
          anexoUrl: dto.anexoUrl?.trim() || null,
          status: StatusOcorrencia.PENDENTE,
        },
      });

      await tx.historicoOcorrencia.create({
        data: {
          ocorrenciaId: ocorrencia.id,
          statusNovo: StatusOcorrencia.PENDENTE,
          observacao: 'Ocorrência registrada pelo tutor.',
          alteradoPorId: usuario.id,
        },
      });

      return tx.ocorrencia.findUnique({
        where: { id: ocorrencia.id },
        include: {
          tipo: { select: { id: true, nome: true } },
          animal: { select: { id: true, nome: true, especie: true } },
          historicos: { orderBy: { createdAt: 'asc' } },
        },
      });
    });
  }

  async findMy(usuario: AuthenticatedUser) {
    const tutor = await this.buscarTutor(usuario);
    return this.prisma.ocorrencia.findMany({
      where: { organizacaoId: usuario.organizacaoId, tutorId: tutor.id },
      include: {
        tipo: { select: { id: true, nome: true } },
        animal: { select: { id: true, nome: true, especie: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findMyOne(id: string, usuario: AuthenticatedUser) {
    const tutor = await this.buscarTutor(usuario);
    const ocorrencia = await this.prisma.ocorrencia.findFirst({
      where: { id, organizacaoId: usuario.organizacaoId, tutorId: tutor.id },
      include: {
        tipo: { select: { id: true, nome: true } },
        animal: { select: { id: true, nome: true, especie: true } },
        historicos: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!ocorrencia) {
      throw new NotFoundException('Ocorrência não encontrada.');
    }
    return ocorrencia;
  }
}
