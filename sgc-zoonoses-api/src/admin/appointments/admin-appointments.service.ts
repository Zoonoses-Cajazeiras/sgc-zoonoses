
import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    StatusAgendamento,
    StatusSolicitacao,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';

@Injectable()
export class AdminAppointmentsService {
    constructor(private readonly prisma: PrismaService) { }

    async listarAgendamentos(
        organizacaoId: string,
        inicioParam?: string,
        fimParam?: string,
    ) {
        const inicio = inicioParam ? new Date(inicioParam) : undefined;
        const fim = fimParam ? new Date(fimParam) : undefined;

        if (inicioParam && Number.isNaN(inicio!.getTime())) {
            throw new BadRequestException('Data inicial inválida.');
        }

        if (fimParam && Number.isNaN(fim!.getTime())) {
            throw new BadRequestException('Data final inválida.');
        }

        if (inicio && fim && inicio > fim) {
            throw new BadRequestException(
                'A data inicial não pode ser posterior à data final.',
            );
        }

        return this.prisma.agendamento.findMany({
            where: {
                organizacaoId,
                ...(inicio || fim
                    ? {
                        inicio: {
                            ...(inicio ? { gte: inicio } : {}),
                            ...(fim ? { lte: fim } : {}),
                        },
                    }
                    : {}),
            },
            include: {
                solicitacao: {
                    select: {
                        id: true,
                        protocolo: true,
                        status: true,
                        tutor: {
                            select: {
                                telefone: true,
                                usuario: {
                                    select: {
                                        nome: true,
                                    },
                                },
                            },
                        },
                        animal: {
                            select: {
                                nome: true,
                                especie: true,
                            },
                        },
                        servico: {
                            select: {
                                nome: true,
                            },
                        },
                    },
                },
            },
            orderBy: {
                inicio: 'asc',
            },
        });
    }

    async criarAgendamento(
        organizacaoId: string,
        administradorId: string,
        dto: CreateAppointmentDto,
    ) {
        const solicitacao = await this.prisma.solicitacao.findFirst({
            where: {
                id: dto.solicitacaoId,
                organizacaoId,
            },
            select: {
                id: true,
                status: true,
            },
        });

        if (!solicitacao) {
            throw new NotFoundException('Solicitação não encontrada.');
        }

        if (solicitacao.status !== StatusSolicitacao.APROVADA) {
            throw new BadRequestException(
                'Somente solicitações aprovadas podem receber agendamento.',
            );
        }

        const inicio = new Date(
            `${dto.data}T${dto.horaInicio}:00-03:00`,
        );

        const fim = new Date(
            `${dto.data}T${dto.horaFim}:00-03:00`,
        );

        if (
            Number.isNaN(inicio.getTime()) ||
            Number.isNaN(fim.getTime())
        ) {
            throw new BadRequestException('Data ou horário inválido.');
        }

        if (fim <= inicio) {
            throw new BadRequestException(
                'O horário final deve ser posterior ao horário inicial.',
            );
        }

        const local = dto.local.trim();

        if (!local) {
            throw new BadRequestException(
                'O local do agendamento é obrigatório.',
            );
        }

        return this.prisma.agendamento.create({
            data: {
                organizacaoId,
                solicitacaoId: solicitacao.id,
                inicio,
                fim,
                local,
                status: StatusAgendamento.AGENDADO,
                criadoPorId: administradorId,
            },
            include: {
                solicitacao: {
                    select: {
                        id: true,
                        protocolo: true,
                        tutor: {
                            select: {
                                telefone: true,
                                usuario: {
                                    select: {
                                        nome: true,
                                    },
                                },
                            },
                        },
                        animal: {
                            select: {
                                nome: true,
                                especie: true,
                            },
                        },
                        servico: {
                            select: {
                                nome: true,
                            },
                        },
                    },
                },
            },
        });
    }
}
