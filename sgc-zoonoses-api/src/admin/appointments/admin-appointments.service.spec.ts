
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
    BadRequestException,
    NotFoundException,
} from '@nestjs/common';

import {
    StatusAgendamento,
    StatusSolicitacao,
    PapelUsuario,
} from '../../generated/prisma/client.js';

import type { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAppointmentDto } from './dto/create-appointment.dto.js';
import { validate } from 'class-validator';
import { AdminAppointmentsService } from './admin-appointments.service.js';

describe('AdminAppointmentsService', () => {
    const organizacaoId = 'organizacao-teste';
    const administradorId = 'admin-teste';

    let service: AdminAppointmentsService;
    let dto: CreateAppointmentDto;

    const tx = {
        agendamento: {
            findFirst: vi.fn(),
            create: vi.fn(),
            updateMany: vi.fn(),
        },
        solicitacao: {
            updateMany: vi.fn(),
        },
        historicoSolicitacao: {
            create: vi.fn(),
        },
    };

    const prisma = {
        solicitacao: {
            findFirst: vi.fn(),
        },
        equipe: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
        },
        usuario: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
        },
        recurso: {
            findFirst: vi.fn(),
            findMany: vi.fn(),
        },
        agendamento: {
            findMany: vi.fn(),
        },
        $transaction: vi.fn(),
    };

    function criar(
        alteracoes: Partial<CreateAppointmentDto> = {},
    ) {
        return service.criarAgendamento(
            organizacaoId,
            administradorId,
            { ...dto, ...alteracoes },
        );
    }

    beforeEach(() => {
        vi.resetAllMocks();

        service = new AdminAppointmentsService(
            prisma as unknown as PrismaService,
        );

        dto = {
            solicitacaoId: 'solicitacao-teste',
            data: '2027-01-20',
            horaInicio: '08:00',
            horaFim: '09:00',
            local: 'Nucleo de Zoonoses',
            responsavelUsuarioId: administradorId,
        };

        prisma.solicitacao.findFirst.mockResolvedValue({
            id: dto.solicitacaoId,
            status: StatusSolicitacao.APROVADA,
        });

        prisma.equipe.findFirst.mockResolvedValue({
            id: 'equipe-teste',
        });

        prisma.usuario.findFirst.mockResolvedValue({
            id: administradorId,
        });

        prisma.recurso.findFirst.mockResolvedValue({
            id: 'recurso-teste',
        });

        tx.agendamento.findFirst.mockResolvedValue(null);

        tx.solicitacao.updateMany.mockResolvedValue({
            count: 1,
        });

        tx.historicoSolicitacao.create.mockResolvedValue({
            id: 'historico-teste',
        });

        tx.agendamento.create.mockResolvedValue({
            id: 'agendamento-teste',
            status: StatusAgendamento.AGENDADO,
            solicitacao: {
                id: dto.solicitacaoId,
                status: StatusSolicitacao.AGENDADA,
            },
        });

        prisma.$transaction.mockImplementation(
            async (callback) => callback(tx),
        );
    });

    describe('Criacao de agendamentos', () => {
        it('deve criar um agendamento valido', async () => {
            const resultado = await criar();

            expect(resultado).toMatchObject({
                id: 'agendamento-teste',
                status: StatusAgendamento.AGENDADO,
            });

            expect(tx.agendamento.create).toHaveBeenCalledTimes(1);

            expect(tx.agendamento.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        organizacaoId,
                        solicitacaoId: dto.solicitacaoId,
                        responsavelUsuarioId: administradorId,
                        local: dto.local,
                        status: StatusAgendamento.AGENDADO,
                        criadoPorId: administradorId,
                    }),
                }),
            );
        });

        it('deve rejeitar solicitacao inexistente', async () => {
            prisma.solicitacao.findFirst.mockResolvedValue(null);

            await expect(criar()).rejects.toThrow(
                NotFoundException,
            );

            expect(tx.agendamento.create).not.toHaveBeenCalled();
        });

        it.each([
            StatusSolicitacao.PENDENTE,
            StatusSolicitacao.EM_ANALISE,
            StatusSolicitacao.RECUSADA,
            StatusSolicitacao.AGENDADA,
            StatusSolicitacao.CONCLUIDA,
            StatusSolicitacao.CANCELADA,
        ])(
            'deve rejeitar solicitacao com status %s',
            async (status) => {
                prisma.solicitacao.findFirst.mockResolvedValue({
                    id: dto.solicitacaoId,
                    status,
                });

                await expect(criar()).rejects.toThrow(
                    BadRequestException,
                );

                expect(
                    tx.agendamento.create,
                ).not.toHaveBeenCalled();
            },
        );

        it('deve rejeitar horario final anterior ao inicial', async () => {
            await expect(
                criar({ horaFim: '07:00' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve rejeitar horarios iguais', async () => {
            await expect(
                criar({ horaFim: '08:00' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve rejeitar data invalida', async () => {
            await expect(
                criar({ data: 'data-invalida' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve rejeitar local vazio', async () => {
            await expect(
                criar({ local: '   ' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve consultar a solicitacao na organizacao correta', async () => {
            await criar();

            expect(
                prisma.solicitacao.findFirst,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        id: dto.solicitacaoId,
                        organizacaoId,
                    },
                }),
            );
        });
    });

        describe('Listagem e filtros de datas', () => {
        beforeEach(() => {
            prisma.agendamento.findMany.mockResolvedValue([]);
        });

        it('deve listar sem filtro de datas', async () => {
            await service.listarAgendamentos(organizacaoId);

            expect(prisma.agendamento.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { organizacaoId },
                    orderBy: { inicio: 'asc' },
                }),
            );
        });

        it.each([
            [
                '2026-12-19',
                '2026-12-19',
                {
                    gte: new Date('2026-12-19T03:00:00Z'),
                    lt: new Date('2026-12-20T03:00:00Z'),
                },
            ],
            [
                '2026-12-01',
                '2026-12-31',
                {
                    gte: new Date('2026-12-01T03:00:00Z'),
                    lt: new Date('2027-01-01T03:00:00Z'),
                },
            ],
            [
                '2026-12-19',
                undefined,
                {
                    gte: new Date('2026-12-19T03:00:00Z'),
                },
            ],
            [
                undefined,
                '2026-12-19',
                {
                    lt: new Date('2026-12-20T03:00:00Z'),
                },
            ],
            [
                '2026-12-19T08:00:00-03:00',
                '2026-12-19T18:00:00-03:00',
                {
                    gte: new Date('2026-12-19T11:00:00Z'),
                    lte: new Date('2026-12-19T21:00:00Z'),
                },
            ],
            [
                '2028-02-29',
                '2028-02-29',
                {
                    gte: new Date('2028-02-29T03:00:00Z'),
                    lt: new Date('2028-03-01T03:00:00Z'),
                },
            ],
        ])(
            'deve aplicar corretamente o periodo %s ate %s',
            async (inicio, fim, esperado) => {
                await service.listarAgendamentos(
                    organizacaoId,
                    inicio,
                    fim,
                );

                expect(prisma.agendamento.findMany).toHaveBeenCalledWith(
                    expect.objectContaining({
                        where: {
                            organizacaoId,
                            inicio: esperado,
                        },
                    }),
                );
            },
        );

        it.each([
            ['data-invalida', undefined],
            [undefined, 'data-invalida'],
            ['2026-02-30', undefined],
            [undefined, '2026-02-30'],
            ['2026-02-29', undefined],
            ['2026-13-01', undefined],
            ['2026-12-20', '2026-12-19'],
            [
                '2026-12-19T18:00:00-03:00',
                '2026-12-19T08:00:00-03:00',
            ],
        ])(
            'deve rejeitar periodo invalido: %s ate %s',
            async (inicio, fim) => {
                await expect(
                    service.listarAgendamentos(
                        organizacaoId,
                        inicio,
                        fim,
                    ),
                ).rejects.toThrow(BadRequestException);

                expect(
                    prisma.agendamento.findMany,
                ).not.toHaveBeenCalled();
            },
        );
    });

        describe('Observacoes do agendamento', () => {
        it.each([
            ['Orientacoes para atendimento', 'Orientacoes para atendimento'],
            ['  Orientacoes para atendimento  ', 'Orientacoes para atendimento'],
            [undefined, null],
            ['', null],
            ['   ', null],
        ])(
            'deve tratar observacoes corretamente: %s',
            async (observacoes, esperado) => {
                await criar({ observacoes });

                expect(tx.agendamento.create).toHaveBeenCalledWith(
                    expect.objectContaining({
                        data: expect.objectContaining({
                            observacoes: esperado,
                        }),
                    }),
                );
            },
        );

        it.each([
            undefined,
            '',
            'Observacao valida',
            'a'.repeat(2000),
        ])(
            'deve aceitar observacoes opcionais e validas',
            async (observacoes) => {
                const dados = Object.assign(
                    new CreateAppointmentDto(),
                    dto,
                    { observacoes },
                );

                const erros = await validate(dados);

                expect(
                    erros.find(
                        (erro) => erro.property === 'observacoes',
                    ),
                ).toBeUndefined();
            },
        );

        it('deve rejeitar observacoes acima de 2000 caracteres', async () => {
            const dados = Object.assign(
                new CreateAppointmentDto(),
                dto,
                { observacoes: 'a'.repeat(2001) },
            );

            const erros = await validate(dados);

            expect(
                erros.find(
                    (erro) => erro.property === 'observacoes',
                )?.constraints,
            ).toHaveProperty('maxLength');
        });

        it.each([123, true, {}, []])(
            'deve rejeitar observacoes de tipo invalido',
            async (observacoes) => {
                const dados = Object.assign(
                    new CreateAppointmentDto(),
                    dto,
                    { observacoes },
                );

                const erros = await validate(dados);

                expect(
                    erros.find(
                        (erro) => erro.property === 'observacoes',
                    )?.constraints,
                ).toHaveProperty('isString');
            },
        );
    });

    describe('RN32 - Equipe e responsavel', () => {
        it('deve rejeitar agendamento sem equipe e responsavel', async () => {
            await expect(
                criar({
                    equipeId: undefined,
                    responsavelUsuarioId: undefined,
                }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve rejeitar responsavel invalido', async () => {
            prisma.usuario.findFirst.mockResolvedValue(null);

            await expect(criar()).rejects.toThrow(
                BadRequestException,
            );
        });

        it('deve rejeitar equipe invalida', async () => {
            prisma.equipe.findFirst.mockResolvedValue(null);

            await expect(
                criar({ equipeId: 'equipe-invalida' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve permitir agendamento somente com equipe', async () => {
            await criar({
                equipeId: 'equipe-teste',
                responsavelUsuarioId: undefined,
            });

            expect(tx.agendamento.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        equipeId: 'equipe-teste',
                        responsavelUsuarioId: null,
                    }),
                }),
            );
        });

        it('deve permitir equipe e responsavel juntos', async () => {
            await criar({
                equipeId: 'equipe-teste',
            });

            expect(tx.agendamento.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        equipeId: 'equipe-teste',
                        responsavelUsuarioId: administradorId,
                    }),
                }),
            );
        });

        it('deve consultar somente responsaveis ativos e autorizados', async () => {
            await criar();

            expect(prisma.usuario.findFirst).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        id: administradorId,
                        organizacaoId,
                        ativo: true,
                        papel: {
                            in: [
                                PapelUsuario.ADMIN,
                                PapelUsuario.EQUIPE,
                            ],
                        },
                    }),
                }),
            );
        });
    });

    describe('RN33 - Conflitos de horarios', () => {
        it('deve rejeitar recurso invalido', async () => {
            prisma.recurso.findFirst.mockResolvedValue(null);

            await expect(
                criar({ recursoId: 'recurso-invalido' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('deve salvar recurso valido', async () => {
            await criar({
                recursoId: 'recurso-teste',
            });

            expect(tx.agendamento.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({
                        recursoId: 'recurso-teste',
                    }),
                }),
            );
        });

        it('deve bloquear conflito de horario', async () => {
            tx.agendamento.findFirst
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({
                    id: 'agendamento-conflitante',
                });

            await expect(criar()).rejects.toThrow(
                'Já existe um agendamento nesse intervalo',
            );

            expect(tx.agendamento.create).not.toHaveBeenCalled();
            expect(tx.solicitacao.updateMany).not.toHaveBeenCalled();
            expect(
                tx.historicoSolicitacao.create,
            ).not.toHaveBeenCalled();
        });

        it('deve verificar conflitos pelo responsavel', async () => {
            await criar();

            expect(tx.agendamento.findFirst).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        organizacaoId,
                        OR: [
                            {
                                responsavelUsuarioId: administradorId,
                            },
                        ],
                    }),
                }),
            );
        });

        it('deve verificar conflitos pela equipe', async () => {
            await criar({
                equipeId: 'equipe-teste',
                responsavelUsuarioId: undefined,
            });

            expect(tx.agendamento.findFirst).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        OR: [{ equipeId: 'equipe-teste' }],
                    }),
                }),
            );
        });

        it('deve incluir o recurso na verificacao de conflitos', async () => {
            await criar({
                recursoId: 'recurso-teste',
            });

            expect(tx.agendamento.findFirst).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        OR: expect.arrayContaining([
                            { recursoId: 'recurso-teste' },
                        ]),
                    }),
                }),
            );
        });

        it('deve usar limites estritos para permitir horarios consecutivos', async () => {
            await criar();

            expect(tx.agendamento.findFirst).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        inicio: {
                            lt: new Date('2027-01-20T09:00:00-03:00'),
                        },
                        fim: {
                            gt: new Date('2027-01-20T08:00:00-03:00'),
                        },
                    }),
                }),
            );
        });

        it('deve verificar conflitos somente com agendamentos ativos', async () => {
            await criar();

            expect(tx.agendamento.findFirst).toHaveBeenNthCalledWith(
                2,
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: {
                            in: [
                                StatusAgendamento.AGENDADO,
                                StatusAgendamento.CONFIRMADO,
                            ],
                        },
                    }),
                }),
            );
        });
    });

    describe('Integracao com solicitacao e historico', () => {
        it('deve bloquear solicitacao com agendamento ativo', async () => {
            tx.agendamento.findFirst.mockResolvedValueOnce({
                id: 'agendamento-existente',
            });

            await expect(criar()).rejects.toThrow(
                'Esta solicitação já possui um agendamento ativo.',
            );

            expect(tx.agendamento.create).not.toHaveBeenCalled();
            expect(tx.solicitacao.updateMany).not.toHaveBeenCalled();
        });

        it('deve verificar duplicidade na organizacao correta', async () => {
            await criar();

            expect(tx.agendamento.findFirst).toHaveBeenNthCalledWith(
                1,
                expect.objectContaining({
                    where: {
                        organizacaoId,
                        solicitacaoId: dto.solicitacaoId,
                        status: {
                            in: [
                                StatusAgendamento.AGENDADO,
                                StatusAgendamento.CONFIRMADO,
                            ],
                        },
                    },
                }),
            );
        });

        it('deve atualizar solicitacao de APROVADA para AGENDADA', async () => {
            await criar();

            expect(tx.solicitacao.updateMany).toHaveBeenCalledWith({
                where: {
                    id: dto.solicitacaoId,
                    organizacaoId,
                    status: StatusSolicitacao.APROVADA,
                },
                data: {
                    status: StatusSolicitacao.AGENDADA,
                },
            });
        });

        it('deve registrar o historico da solicitacao', async () => {
            await criar();

            expect(
                tx.historicoSolicitacao.create,
            ).toHaveBeenCalledWith({
                data: {
                    solicitacaoId: dto.solicitacaoId,
                    statusAnterior: StatusSolicitacao.APROVADA,
                    statusNovo: StatusSolicitacao.AGENDADA,
                    observacao: 'Atendimento agendado.',
                    alteradoPorId: administradorId,
                },
            });
        });

        it('deve solicitar o status atualizado no retorno do agendamento', async () => {
            await criar();

            expect(tx.agendamento.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    include: expect.objectContaining({
                        solicitacao: expect.objectContaining({
                            select: expect.objectContaining({
                                status: true,
                            }),
                        }),
                    }),
                }),
            );
        });

        it('deve bloquear solicitacao alterada por outro processo', async () => {
            tx.solicitacao.updateMany.mockResolvedValue({
                count: 0,
            });

            await expect(criar()).rejects.toThrow(
                'Esta solicitação não está mais disponível para agendamento.',
            );

            expect(
                tx.historicoSolicitacao.create,
            ).not.toHaveBeenCalled();

            expect(tx.agendamento.create).not.toHaveBeenCalled();
        });

        it('deve utilizar transacao Serializable', async () => {
            await criar();

            expect(prisma.$transaction).toHaveBeenCalledWith(
                expect.any(Function),
                {
                    isolationLevel: 'Serializable',
                },
            );
        });

        it('deve tratar conflito de concorrencia P2034', async () => {
            prisma.$transaction.mockRejectedValue({
                code: 'P2034',
            });

            await expect(criar()).rejects.toThrow(
                'Outro agendamento está sendo registrado simultaneamente.',
            );
        });

        it('deve interromper criacao quando o historico falhar', async () => {
            tx.historicoSolicitacao.create.mockRejectedValue(
                new Error('Falha no historico'),
            );

            await expect(criar()).rejects.toThrow(
                'Falha no historico',
            );

            expect(tx.agendamento.create).not.toHaveBeenCalled();
        });

        it('deve propagar falha na criacao do agendamento', async () => {
            tx.agendamento.create.mockRejectedValue(
                new Error('Falha na criacao'),
            );

            await expect(criar()).rejects.toThrow(
                'Falha na criacao',
            );
        });
    });

describe('Gerenciamento de status - RN34 e RN35', () => {
    const agendamentoId = 'agendamento-teste';

    function prepararAgendamento(
        status: StatusAgendamento = StatusAgendamento.AGENDADO,
        statusSolicitacao: StatusSolicitacao =
            StatusSolicitacao.AGENDADA,
    ) {
        tx.agendamento.findFirst.mockResolvedValue({
            id: agendamentoId,
            status,
            solicitacaoId: dto.solicitacaoId,
            solicitacao: {
                status: statusSolicitacao,
            },
        });

        tx.agendamento.updateMany.mockResolvedValue({
            count: 1,
        });
    }

    function atualizar(
        status: StatusAgendamento,
        motivoCancelamento?: string,
    ) {
        return service.atualizarStatus(
            agendamentoId,
            organizacaoId,
            administradorId,
            {
                status,
                motivoCancelamento,
            },
        );
    }

    beforeEach(() => {
        prepararAgendamento();
    });

    it('deve confirmar atendimento agendado', async () => {
        await atualizar(StatusAgendamento.CONFIRMADO);

        expect(tx.agendamento.updateMany).toHaveBeenCalledWith({
            where: {
                id: agendamentoId,
                organizacaoId,
                status: StatusAgendamento.AGENDADO,
            },
            data: {
                status: StatusAgendamento.CONFIRMADO,
            },
        });

        expect(
            tx.solicitacao.updateMany,
        ).not.toHaveBeenCalled();

        expect(
            tx.historicoSolicitacao.create,
        ).toHaveBeenCalledWith({
            data: {
                solicitacaoId: dto.solicitacaoId,
                statusAnterior: StatusSolicitacao.AGENDADA,
                statusNovo: StatusSolicitacao.AGENDADA,
                observacao: 'Atendimento confirmado.',
                alteradoPorId: administradorId,
            },
        });
    });

    it.each([
        StatusAgendamento.AGENDADO,
        StatusAgendamento.CONFIRMADO,
    ])(
        'deve realizar atendimento com status %s',
        async (status) => {
            prepararAgendamento(status);

            await atualizar(StatusAgendamento.REALIZADO);

            expect(
                tx.agendamento.updateMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        status: StatusAgendamento.REALIZADO,
                    },
                }),
            );

            expect(
                tx.solicitacao.updateMany,
            ).toHaveBeenCalledWith({
                where: {
                    id: dto.solicitacaoId,
                    organizacaoId,
                    status: StatusSolicitacao.AGENDADA,
                },
                data: {
                    status: StatusSolicitacao.CONCLUIDA,
                },
            });

            expect(
                tx.historicoSolicitacao.create,
            ).toHaveBeenCalledWith({
                data: {
                    solicitacaoId: dto.solicitacaoId,
                    statusAnterior: StatusSolicitacao.AGENDADA,
                    statusNovo: StatusSolicitacao.CONCLUIDA,
                    observacao: 'Atendimento realizado.',
                    alteradoPorId: administradorId,
                },
            });
        },
    );

    it.each([
        StatusAgendamento.AGENDADO,
        StatusAgendamento.CONFIRMADO,
    ])(
        'deve cancelar atendimento com status %s',
        async (status) => {
            prepararAgendamento(status);

            await atualizar(
                StatusAgendamento.CANCELADO,
                '  Atendimento indisponível  ',
            );

            expect(
                tx.agendamento.updateMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        status: StatusAgendamento.CANCELADO,
                        canceladoEm: expect.any(Date),
                        motivoCancelamento:
                            'Atendimento indisponível',
                    },
                }),
            );

            expect(
                tx.solicitacao.updateMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        status: StatusSolicitacao.APROVADA,
                    },
                }),
            );

            expect(
                tx.historicoSolicitacao.create,
            ).toHaveBeenCalledWith({
                data: {
                    solicitacaoId: dto.solicitacaoId,
                    statusAnterior: StatusSolicitacao.AGENDADA,
                    statusNovo: StatusSolicitacao.APROVADA,
                    observacao:
                        'Atendimento cancelado. Motivo: Atendimento indisponível',
                    alteradoPorId: administradorId,
                },
            });
        },
    );

    it.each([undefined, '', '   '])(
        'deve rejeitar cancelamento sem motivo valido',
        async (motivo) => {
            await expect(
                atualizar(
                    StatusAgendamento.CANCELADO,
                    motivo,
                ),
            ).rejects.toThrow(
                'Informe o motivo do cancelamento.',
            );

            expect(
                tx.agendamento.updateMany,
            ).not.toHaveBeenCalled();
        },
    );

    it.each([
        StatusAgendamento.AGENDADO,
        StatusAgendamento.CONFIRMADO,
    ])(
        'deve registrar ausencia no status %s',
        async (status) => {
            prepararAgendamento(status);

            await atualizar(
                StatusAgendamento.NAO_COMPARECEU,
            );

            expect(
                tx.agendamento.updateMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        status:
                            StatusAgendamento.NAO_COMPARECEU,
                    },
                }),
            );

            expect(
                tx.solicitacao.updateMany,
            ).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: {
                        status: StatusSolicitacao.APROVADA,
                    },
                }),
            );

            expect(
                tx.historicoSolicitacao.create,
            ).toHaveBeenCalledWith({
                data: {
                    solicitacaoId: dto.solicitacaoId,
                    statusAnterior: StatusSolicitacao.AGENDADA,
                    statusNovo: StatusSolicitacao.APROVADA,
                    observacao:
                        'Tutor não compareceu ao atendimento.',
                    alteradoPorId: administradorId,
                },
            });
        },
    );

    it.each([
        StatusAgendamento.REALIZADO,
        StatusAgendamento.CANCELADO,
        StatusAgendamento.NAO_COMPARECEU,
    ])(
        'deve impedir alteracao de atendimento encerrado: %s',
        async (status) => {
            prepararAgendamento(status);

            await expect(
                atualizar(StatusAgendamento.CONFIRMADO),
            ).rejects.toThrow(BadRequestException);

            expect(
                tx.agendamento.updateMany,
            ).not.toHaveBeenCalled();
        },
    );

    it('deve rejeitar retorno para AGENDADO', async () => {
        prepararAgendamento(
            StatusAgendamento.CONFIRMADO,
        );

        await expect(
            atualizar(StatusAgendamento.AGENDADO),
        ).rejects.toThrow(BadRequestException);
    });

    it('deve rejeitar agendamento inexistente', async () => {
        tx.agendamento.findFirst.mockResolvedValue(null);

        await expect(
            atualizar(StatusAgendamento.CONFIRMADO),
        ).rejects.toThrow(NotFoundException);
    });

    it('deve consultar somente agendamento da organizacao', async () => {
        await atualizar(StatusAgendamento.CONFIRMADO);

        expect(
            tx.agendamento.findFirst,
        ).toHaveBeenNthCalledWith(
            1,
            expect.objectContaining({
                where: {
                    id: agendamentoId,
                    organizacaoId,
                },
            }),
        );
    });

    it('deve rejeitar solicitacao ja concluida', async () => {
        prepararAgendamento(
            StatusAgendamento.AGENDADO,
            StatusSolicitacao.CONCLUIDA,
        );

        await expect(
            atualizar(StatusAgendamento.REALIZADO),
        ).rejects.toThrow(BadRequestException);

        expect(
            tx.agendamento.updateMany,
        ).not.toHaveBeenCalled();
    });

    it('deve tratar agendamento antigo com solicitacao aprovada', async () => {
        prepararAgendamento(
            StatusAgendamento.AGENDADO,
            StatusSolicitacao.APROVADA,
        );

        await atualizar(StatusAgendamento.CONFIRMADO);

        expect(
            tx.solicitacao.updateMany,
        ).toHaveBeenCalledWith({
            where: {
                id: dto.solicitacaoId,
                organizacaoId,
                status: StatusSolicitacao.APROVADA,
            },
            data: {
                status: StatusSolicitacao.AGENDADA,
            },
        });
    });

    it('deve bloquear atualizacao simultanea do agendamento', async () => {
        tx.agendamento.updateMany.mockResolvedValue({
            count: 0,
        });

        await expect(
            atualizar(StatusAgendamento.REALIZADO),
        ).rejects.toThrow(
            'O agendamento foi alterado por outro administrador.',
        );

        expect(
            tx.solicitacao.updateMany,
        ).not.toHaveBeenCalled();
    });

    it('deve bloquear atualizacao simultanea da solicitacao', async () => {
        tx.solicitacao.updateMany.mockResolvedValue({
            count: 0,
        });

        await expect(
            atualizar(StatusAgendamento.REALIZADO),
        ).rejects.toThrow(
            'A solicitação foi alterada por outro processo.',
        );

        expect(
            tx.historicoSolicitacao.create,
        ).not.toHaveBeenCalled();
    });

    it('deve tratar conflito de transacao P2034', async () => {
        prisma.$transaction.mockRejectedValue({
            code: 'P2034',
        });

        await expect(
            atualizar(StatusAgendamento.CONFIRMADO),
        ).rejects.toThrow(
            'O agendamento está sendo atualizado simultaneamente.',
        );
    });

    it('deve utilizar transacao Serializable', async () => {
        await atualizar(StatusAgendamento.REALIZADO);

        expect(prisma.$transaction).toHaveBeenCalledWith(
            expect.any(Function),
            {
                isolationLevel: 'Serializable',
            },
        );
    });

    it('deve propagar falha no registro do historico', async () => {
        tx.historicoSolicitacao.create.mockRejectedValue(
            new Error('Falha no historico'),
        );

        await expect(
            atualizar(StatusAgendamento.REALIZADO),
        ).rejects.toThrow('Falha no historico');
    });
});
});
