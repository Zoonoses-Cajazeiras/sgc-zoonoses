
import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';

import {
    PapelUsuario,
    StatusAgendamento,
    StatusSolicitacao,
} from '../../generated/prisma/client.js';

import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto.js';

@Injectable()
export class AdminAppointmentsService {
    constructor(private readonly prisma: PrismaService) { }

    async listarResponsaveis(organizacaoId: string) {
        const [equipes, responsaveis, recursos] = await Promise.all([
            this.prisma.equipe.findMany({
                where: {
                    organizacaoId,
                    ativa: true,
                },
                select: {
                    id: true,
                    nome: true,
                },
                orderBy: {
                    nome: 'asc',
                },
            }),
            this.prisma.usuario.findMany({
                where: {
                    organizacaoId,
                    ativo: true,
                    papel: {
                        in: [
                            PapelUsuario.ADMIN,
                            PapelUsuario.EQUIPE,
                        ],
                    },
                },
                select: {
                    id: true,
                    nome: true,
                    papel: true,
                },
                orderBy: {
                    nome: 'asc',
                },
            }),
            this.prisma.recurso.findMany({
                where: {
                    organizacaoId,
                    ativo: true,
                },
                select: {
                    id: true,
                    nome: true,
                    tipo: true,
                },
                orderBy: {
                    nome: 'asc',
                },
            }),
       ]);

        return {
            equipes,
            responsaveis,
            recursos,
        };
    }

    async listarAgendamentos(
        organizacaoId: string,
        inicioParam?: string,
        fimParam?: string,
    ) {
        const formatoData = /^\d{4}-\d{2}-\d{2}$/;

        function interpretarData(
            valor: string | undefined,
            campo: 'inicial' | 'final',
        ): Date | undefined {
            if (!valor) {
                return undefined;
            }

            if (formatoData.test(valor)) {
                const dataUtc = new Date(`${valor}T00:00:00.000Z`);

                if (
                    Number.isNaN(dataUtc.getTime()) ||
                    dataUtc.toISOString().slice(0, 10) !== valor
                ) {
                    throw new BadRequestException(
                        `Data ${campo} inválida.`,
                    );
                }

                return new Date(`${valor}T00:00:00-03:00`);
            }

            const data = new Date(valor);

            if (Number.isNaN(data.getTime())) {
                throw new BadRequestException(
                    `Data ${campo} inválida.`,
                );
            }

            return data;
        }

        const inicio = interpretarData(inicioParam, 'inicial');
        const fim = interpretarData(fimParam, 'final');

        const fimSomenteData =
            !!fimParam && formatoData.test(fimParam);

        const limiteFinal =
            fim && fimSomenteData
                ? new Date(fim.getTime() + 24 * 60 * 60 * 1000)
                : fim;

        if (
            inicio &&
            limiteFinal &&
            (
                inicio > limiteFinal ||
                (fimSomenteData && inicio.getTime() === limiteFinal.getTime())
            )
        ) {
            throw new BadRequestException(
                'A data inicial não pode ser posterior à data final.',
            );
        }

        return this.prisma.agendamento.findMany({
            where: {
                organizacaoId,
                ...(inicio || limiteFinal
                    ? {
                        inicio: {
                            ...(inicio ? { gte: inicio } : {}),
                            ...(limiteFinal
                                ? fimSomenteData
                                    ? { lt: limiteFinal }
                                    : { lte: limiteFinal }
                                : {}),
                        },
                    }
                    : {}),
            },
            include: {
                recurso: {
                    select: {
                        id: true,
                        nome: true,
                        tipo: true,
                    },
                },
                equipe: {
                    select: {
                        id: true,
                        nome: true,
                    },
                },
                responsavelUsuario: {
                    select: {
                        id: true,
                        nome: true,
                        papel: true,
                    },
                },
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
        const observacoes = dto.observacoes?.trim() || null;

        if (!local) {
            throw new BadRequestException(
                'O local do agendamento é obrigatório.',
            );
        }

        // RN32: exige equipe ou responsável pelo atendimento.
        if (!dto.equipeId && !dto.responsavelUsuarioId) {
            throw new BadRequestException(
                'Selecione uma equipe ou um responsável pelo atendimento.',
            );
        }

        if (dto.equipeId) {
            const equipe = await this.prisma.equipe.findFirst({
                where: {
                    id: dto.equipeId,
                    organizacaoId,
                    ativa: true,
                },
                select: {
                    id: true,
                },
            });

            if (!equipe) {
                throw new BadRequestException(
                    'Equipe inválida ou inativa.',
                );
            }
        }

        if (dto.responsavelUsuarioId) {
            const responsavel = await this.prisma.usuario.findFirst({
                where: {
                    id: dto.responsavelUsuarioId,
                    organizacaoId,
                    ativo: true,
                    papel: {
                        in: [
                            PapelUsuario.ADMIN,
                            PapelUsuario.EQUIPE,
                        ],
                    },
                },
                select: {
                    id: true,
                },
            });

            if (!responsavel) {
                throw new BadRequestException(
                    'Responsável inválido, inativo ou não autorizado.',
                );
            }
        }

        // RN33: valida o recurso quando informado.
        if (dto.recursoId) {
            const recurso = await this.prisma.recurso.findFirst({
                where: {
                    id: dto.recursoId,
                    organizacaoId,
                    ativo: true,
                },
                select: {
                        id: true,
                },
            });

            if (!recurso) {
                throw new BadRequestException(
                    'Recurso inválido ou inativo.',
                );
            }
        }
        // RN33: identifica os vínculos que precisam ser verificados.
        const criteriosConflito = [
            ...(dto.equipeId
                ? [{ equipeId: dto.equipeId }]
                : []),
            ...(dto.responsavelUsuarioId
                ? [{ responsavelUsuarioId: dto.responsavelUsuarioId }]
                : []),
            ...(dto.recursoId
                ? [{ recursoId: dto.recursoId }]
                : []),
        ];

        try {
            return await this.prisma.$transaction(
                async (tx) => {
                    // Impede mais de um agendamento ativo para a mesma solicitação.
                    const agendamentoExistente = await tx.agendamento.findFirst({
                        where: {
                            organizacaoId,
                            solicitacaoId: solicitacao.id,
                            status: {
                                in: [
                                    StatusAgendamento.AGENDADO,
                                    StatusAgendamento.CONFIRMADO,
                                ],
                            },
                        },
                        select: {
                            id: true,
                        },
                    });

                    if (agendamentoExistente) {
                        throw new BadRequestException(
                            'Esta solicitação já possui um agendamento ativo.',
                        );
                    }
                    const conflito = await tx.agendamento.findFirst({
                        where: {
                            organizacaoId,
                            status: {
                                in: [
                                StatusAgendamento.AGENDADO,
                            StatusAgendamento.CONFIRMADO,
                        ],
                    },
                    inicio: {
                        lt: fim,
                    },
                    fim: {
                        gt: inicio,
                    },
                    OR: criteriosConflito,
                },
                select: {
                    id: true,
                },
            });

            if (conflito) {
                throw new BadRequestException(
                    'Já existe um agendamento nesse intervalo para a equipe, responsável ou recurso selecionado.',
                );
            }

            // Atualiza a solicitação somente se ela ainda estiver aprovada.
            const atualizacao = await tx.solicitacao.updateMany({
                where: {
                    id: solicitacao.id,
                    organizacaoId,
                    status: StatusSolicitacao.APROVADA,
                },
                data: {
                    status: StatusSolicitacao.AGENDADA,
                },
            });

            if (atualizacao.count === 0) {
                throw new BadRequestException(
                    'Esta solicitação não está mais disponível para agendamento.',
                );
            }

            // Registra a alteração no histórico da solicitação.
            await tx.historicoSolicitacao.create({
                data: {
                    solicitacaoId: solicitacao.id,
                    statusAnterior: StatusSolicitacao.APROVADA,
                    statusNovo: StatusSolicitacao.AGENDADA,
                    observacao: 'Atendimento agendado.',
                    alteradoPorId: administradorId,
                },
            });

            return tx.agendamento.create({

            data: {
                organizacaoId,
                solicitacaoId: solicitacao.id,
                equipeId: dto.equipeId ?? null,
                responsavelUsuarioId: dto.responsavelUsuarioId ?? null,
                recursoId: dto.recursoId ?? null,
                inicio,
                fim,
                local,
                observacoes,
                status: StatusAgendamento.AGENDADO,
                criadoPorId: administradorId,
            },
            include: {
                recurso: {
                    select: {
                        id: true,
                        nome: true,
                        tipo: true,
                    },
                },
                equipe: {
                    select: {
                        id: true,
                        nome: true,
                    },
                },
                responsavelUsuario: {
                    select: {
                        id: true,
                        nome: true,
                        papel: true,
                    },
                },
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

            });
        },
        {
            isolationLevel: 'Serializable',
        },
    );
} catch (error) {
    if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
    ) {
        throw new BadRequestException(
            'Outro agendamento está sendo registrado simultaneamente. Tente novamente.',
        );
    }

    throw error;
}
    }


    async atualizarStatus(
        id: string,
        organizacaoId: string,
        administradorId: string,
        dto: UpdateAppointmentStatusDto,
    ) {
        const transicoesPermitidas: Record<
            StatusAgendamento,
            StatusAgendamento[]
        > = {
            AGENDADO: [
                StatusAgendamento.CONFIRMADO,
                StatusAgendamento.REALIZADO,
                StatusAgendamento.CANCELADO,
                StatusAgendamento.NAO_COMPARECEU,
            ],
            CONFIRMADO: [
                StatusAgendamento.REALIZADO,
                StatusAgendamento.CANCELADO,
                StatusAgendamento.NAO_COMPARECEU,
            ],
            REALIZADO: [],
            CANCELADO: [],
            NAO_COMPARECEU: [],
        };

        const motivoCancelamento =
            dto.motivoCancelamento?.trim() || null;

        if (
            dto.status === StatusAgendamento.CANCELADO &&
            !motivoCancelamento
        ) {
            throw new BadRequestException(
                'Informe o motivo do cancelamento.',
            );
        }

        try {
            return await this.prisma.$transaction(
                async (tx) => {
                    const agendamento =
                        await tx.agendamento.findFirst({
                            where: {
                                id,
                                organizacaoId,
                            },
                            select: {
                                id: true,
                                status: true,
                                solicitacaoId: true,
                                solicitacao: {
                                    select: {
                                        status: true,
                                    },
                                },
                            },
                        });

                    if (!agendamento) {
                        throw new NotFoundException(
                            'Agendamento não encontrado.',
                        );
                    }

                    const permitidos =
                        transicoesPermitidas[agendamento.status];

                    if (!permitidos.includes(dto.status)) {
                        throw new BadRequestException(
                            'Esta alteração de status não é permitida.',
                        );
                    }

                    const statusAnteriorSolicitacao =
                        agendamento.solicitacao.status;

                    if (
                        statusAnteriorSolicitacao !==
                            StatusSolicitacao.AGENDADA &&
                        statusAnteriorSolicitacao !==
                            StatusSolicitacao.APROVADA
                    ) {
                        throw new BadRequestException(
                            'A situação da solicitação não permite atualizar este agendamento.',
                        );
                    }

                    let novoStatusSolicitacao: StatusSolicitacao =
                        StatusSolicitacao.AGENDADA;

                    let observacao = 'Atendimento confirmado.';

                    switch (dto.status) {
                        case StatusAgendamento.REALIZADO:
                            novoStatusSolicitacao =
                                StatusSolicitacao.CONCLUIDA;

                            observacao = 'Atendimento realizado.';
                            break;

                        case StatusAgendamento.CANCELADO:
                            novoStatusSolicitacao =
                                StatusSolicitacao.APROVADA;

                            observacao =
                                `Atendimento cancelado. Motivo: ${motivoCancelamento}`;
                            break;

                        case StatusAgendamento.NAO_COMPARECEU:
                            novoStatusSolicitacao =
                                StatusSolicitacao.APROVADA;

                            observacao =
                                'Tutor não compareceu ao atendimento.';
                            break;
                    }

                    const atualizacao =
                        await tx.agendamento.updateMany({
                            where: {
                                id,
                                organizacaoId,
                                status: agendamento.status,
                            },
                            data: {
                                status: dto.status,
                                ...(dto.status ===
                                StatusAgendamento.CANCELADO
                                    ? {
                                        canceladoEm: new Date(),
                                        motivoCancelamento,
                                    }
                                    : {}),
                            },
                        });

                    if (atualizacao.count === 0) {
                        throw new BadRequestException(
                            'O agendamento foi alterado por outro administrador.',
                        );
                    }

                    if (
                        statusAnteriorSolicitacao !==
                        novoStatusSolicitacao
                    ) {
                        const solicitacaoAtualizada =
                            await tx.solicitacao.updateMany({
                                where: {
                                    id: agendamento.solicitacaoId,
                                    organizacaoId,
                                    status: statusAnteriorSolicitacao,
                                },
                                data: {
                                    status: novoStatusSolicitacao,
                                },
                            });

                        if (solicitacaoAtualizada.count === 0) {
                            throw new BadRequestException(
                                'A solicitação foi alterada por outro processo.',
                            );
                        }
                    }

                    await tx.historicoSolicitacao.create({
                        data: {
                            solicitacaoId: agendamento.solicitacaoId,
                            statusAnterior: statusAnteriorSolicitacao,
                            statusNovo: novoStatusSolicitacao,
                            observacao,
                            alteradoPorId: administradorId,
                        },
                    });

                    return tx.agendamento.findFirst({
                        where: {
                            id,
                            organizacaoId,
                        },
                        include: {
                            solicitacao: {
                                select: {
                                    id: true,
                                    protocolo: true,
                                    status: true,
                                },
                            },
                        },
                    });
                },
                {
                    isolationLevel: 'Serializable',
                },
            );
        } catch (error) {
            if (
                typeof error === 'object' &&
                error !== null &&
                'code' in error &&
                error.code === 'P2034'
            ) {
                throw new BadRequestException(
                    'O agendamento está sendo atualizado simultaneamente. Tente novamente.',
                );
            }

            throw error;
        }
    }
}
