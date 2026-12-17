import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

interface AuthenticatedUser {
  id: string;
  organizacaoId: string;
  papel: string;
}

const appointmentSelect = {
  id: true,
  inicio: true,
  fim: true,
  local: true,
  status: true,
  canceladoEm: true,
  motivoCancelamento: true,

  equipe: {
    select: {
      nome: true,
    },
  },

  responsavelUsuario: {
    select: {
      nome: true,
    },
  },

  solicitacao: {
    select: {
      id: true,
      protocolo: true,
      status: true,

      animal: {
        select: {
          id: true,
          nome: true,
          especie: true,
        },
      },

      servico: {
        select: {
          id: true,
          nome: true,
        },
      },
    },
  },
} as const;

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async buscarTutor(usuario: AuthenticatedUser) {
    if (usuario.papel !== 'TUTOR') {
      throw new ForbiddenException(
        'Somente tutores podem realizar esta operação.',
      );
    }

    const tutor = await this.prisma.tutor.findFirst({
      where: {
        usuarioId: usuario.id,
        organizacaoId: usuario.organizacaoId,
      },
      select: {
        id: true,
      },
    });

    if (!tutor) {
      throw new NotFoundException(
        'Perfil de tutor não encontrado.',
      );
    }

    return tutor;
  }

  async findMyAppointments(usuario: AuthenticatedUser) {
    const tutor = await this.buscarTutor(usuario);

    return this.prisma.agendamento.findMany({
      where: {
        organizacaoId: usuario.organizacaoId,

        solicitacao: {
          organizacaoId: usuario.organizacaoId,
          tutorId: tutor.id,
        },
      },

      select: appointmentSelect,

      orderBy: {
        inicio: 'desc',
      },
    });
  }

  async findMyAppointment(
    id: string,
    usuario: AuthenticatedUser,
  ) {
    const tutor = await this.buscarTutor(usuario);

    const agendamento =
      await this.prisma.agendamento.findFirst({
        where: {
          id,
          organizacaoId: usuario.organizacaoId,

          solicitacao: {
            organizacaoId: usuario.organizacaoId,
            tutorId: tutor.id,
          },
        },

        select: appointmentSelect,
      });

    if (!agendamento) {
      throw new NotFoundException(
        'Agendamento não encontrado.',
      );
    }

    return agendamento;
  }
}