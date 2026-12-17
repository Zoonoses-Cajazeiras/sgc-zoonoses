import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminReportsService } from './admin-reports.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

describe('AdminReportsService', () => {
    let service: AdminReportsService;

    const organizacaoId = 'organizacao-teste';

    const prisma = {
        tutor: {
            findMany: vi.fn(),
        },
        animal: {
            groupBy: vi.fn(),
        },
        solicitacao: {
            groupBy: vi.fn(),
        },
        ocorrencia: {
            groupBy: vi.fn(),
            findMany: vi.fn(),
        },
        agendamento: {
            groupBy: vi.fn(),
            findMany: vi.fn(),
        },
        campaign: {
            groupBy: vi.fn(),
        },
        servico: {
            findMany: vi.fn(),
        },
        tipoOcorrencia: {
            findMany: vi.fn(),
        },
        $transaction: vi.fn(),
    };

    function prepararDadosVazios() {
        prisma.tutor.findMany.mockResolvedValue([]);
        prisma.animal.groupBy.mockResolvedValue([]);
        prisma.solicitacao.groupBy.mockResolvedValue([]);
        prisma.ocorrencia.groupBy.mockResolvedValue([]);
        prisma.ocorrencia.findMany.mockResolvedValue([]);
        prisma.agendamento.groupBy.mockResolvedValue([]);
        prisma.agendamento.findMany.mockResolvedValue([]);
        prisma.campaign.groupBy.mockResolvedValue([]);
        prisma.servico.findMany.mockResolvedValue([]);
        prisma.tipoOcorrencia.findMany.mockResolvedValue([]);
    }

    beforeEach(() => {
        vi.resetAllMocks();

        prepararDadosVazios();

        prisma.$transaction.mockImplementation(
            async (consultas: Promise<unknown>[]) =>
                Promise.all(consultas),
        );

        service = new AdminReportsService(
            prisma as unknown as PrismaService,
        );
    });

    describe('Resumo geral', () => {
        it('deve retornar todas as categorias', async () => {
            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado).toHaveProperty('tutores');
            expect(resultado).toHaveProperty('animais');
            expect(resultado).toHaveProperty('solicitacoes');
            expect(resultado).toHaveProperty('ocorrencias');
            expect(resultado).toHaveProperty('atendimentos');
            expect(resultado).toHaveProperty('campanhas');
        });

        it('deve retornar totais zerados quando não existem registros', async () => {
            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.tutores.total).toBe(0);
            expect(resultado.animais.total).toBe(0);
            expect(resultado.solicitacoes.total).toBe(0);
            expect(resultado.ocorrencias.total).toBe(0);
            expect(resultado.atendimentos.total).toBe(0);
            expect(resultado.campanhas.total).toBe(0);
        });

        it('deve retornar agrupamentos vazios quando não existem registros', async () => {
            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.animais.porEspecie).toEqual([]);
            expect(resultado.animais.porSexo).toEqual([]);
            expect(resultado.solicitacoes.porStatus).toEqual([]);
            expect(resultado.ocorrencias.porTipo).toEqual([]);
            expect(resultado.atendimentos.porPeriodo).toEqual([]);
            expect(resultado.campanhas.porStatus).toEqual([]);
        });

        it('deve utilizar uma transação com leitura consistente', async () => {
            await service.gerarResumo(organizacaoId);

            expect(prisma.$transaction).toHaveBeenCalledWith(
                expect.any(Array),
                {
                    isolationLevel: 'RepeatableRead',
                },
            );
        });

        it('deve propagar falhas de consulta ao banco', async () => {
            prisma.$transaction.mockRejectedValueOnce(
                new Error('Falha no banco'),
            );

            await expect(
                service.gerarResumo(organizacaoId),
            ).rejects.toThrow('Falha no banco');
        });
    });

    describe('Indicadores de tutores', () => {
        it('deve contabilizar tutores verificados e pendentes', async () => {
            prisma.tutor.findMany.mockResolvedValue([
                {
                    usuario: {
                        ativo: true,
                        emailVerificadoEm: new Date(),
                    },
                },
                {
                    usuario: {
                        ativo: true,
                        emailVerificadoEm: null,
                    },
                },
                {
                    usuario: {
                        ativo: false,
                        emailVerificadoEm: new Date(),
                    },
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.tutores).toEqual({
                total: 3,
                verificados: 2,
                pendentesVerificacao: 1,
                ativos: 2,
                inativos: 1,
            });
        });

        it('deve consultar somente usuários com papel TUTOR', async () => {
            await service.gerarResumo(organizacaoId);

            expect(prisma.tutor.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        organizacaoId,
                        usuario: {
                            is: {
                                organizacaoId,
                                papel: 'TUTOR',
                            },
                        },
                    }),
                }),
            );
        });

        it('não deve consultar informações pessoais desnecessárias', async () => {
            await service.gerarResumo(organizacaoId);

            expect(prisma.tutor.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    select: {
                        usuario: {
                            select: {
                                ativo: true,
                                emailVerificadoEm: true,
                            },
                        },
                    },
                }),
            );
        });
    });

    describe('Indicadores de animais', () => {
        it('deve calcular os totais por espécie e sexo', async () => {
            prisma.animal.groupBy
                .mockResolvedValueOnce([
                    {
                        especie: 'CAO',
                        _count: { _all: 5 },
                    },
                    {
                        especie: 'GATO',
                        _count: { _all: 3 },
                    },
                    {
                        especie: 'OUTRA',
                        _count: { _all: 2 },
                    },
                ])
                .mockResolvedValueOnce([
                    {
                        sexo: 'MACHO',
                        _count: { _all: 6 },
                    },
                    {
                        sexo: 'FEMEA',
                        _count: { _all: 3 },
                    },
                    {
                        sexo: 'NAO_INFORMADO',
                        _count: { _all: 1 },
                    },
                ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.animais.total).toBe(10);
            expect(resultado.animais.caes).toBe(5);
            expect(resultado.animais.gatos).toBe(3);

            expect(resultado.animais.porEspecie).toContainEqual({
                nome: 'OUTRA',
                total: 2,
            });

            expect(resultado.animais.porSexo).toContainEqual({
                nome: 'NAO_INFORMADO',
                total: 1,
            });
        });

        it('deve considerar somente animais ativos', async () => {
            await service.gerarResumo(organizacaoId);

            for (const [consulta] of prisma.animal.groupBy.mock.calls) {
                expect(consulta.where).toEqual(
                    expect.objectContaining({
                        organizacaoId,
                        ativo: true,
                    }),
                );
            }
        });

        it('deve retornar zero para espécies sem registros', async () => {
            prisma.animal.groupBy.mockResolvedValueOnce([
                {
                    especie: 'OUTRA',
                    _count: { _all: 2 },
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.animais.total).toBe(2);
            expect(resultado.animais.caes).toBe(0);
            expect(resultado.animais.gatos).toBe(0);
        });
    });

    describe('Indicadores de solicitações', () => {
        it('deve calcular totais por status', async () => {
            prisma.solicitacao.groupBy.mockResolvedValueOnce([
                {
                    status: 'PENDENTE',
                    _count: { _all: 3 },
                },
                {
                    status: 'APROVADA',
                    _count: { _all: 2 },
                },
                {
                    status: 'CONCLUIDA',
                    _count: { _all: 4 },
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.solicitacoes.total).toBe(9);

            expect(
                resultado.solicitacoes.porStatus,
            ).toContainEqual({
                nome: 'CONCLUIDA',
                total: 4,
            });
        });

        it('deve identificar os serviços pelos nomes cadastrados', async () => {
            prisma.solicitacao.groupBy
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([
                    {
                        servicoId: 'servico-1',
                        _count: { _all: 4 },
                    },
                ]);

            prisma.servico.findMany.mockResolvedValue([
                {
                    id: 'servico-1',
                    nome: 'Castração',
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.solicitacoes.porServico).toEqual([
                {
                    nome: 'Castração',
                    total: 4,
                },
            ]);
        });
    });

    describe('Indicadores de ocorrências', () => {
        it('deve calcular os totais por status', async () => {
            prisma.ocorrencia.groupBy.mockResolvedValueOnce([
                {
                    status: 'PENDENTE',
                    _count: { _all: 2 },
                },
                {
                    status: 'EM_ATENDIMENTO',
                    _count: { _all: 3 },
                },
                {
                    status: 'RESOLVIDA',
                    _count: { _all: 4 },
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.ocorrencias.total).toBe(9);

            expect(
                resultado.ocorrencias.porStatus,
            ).toContainEqual({
                nome: 'RESOLVIDA',
                total: 4,
            });
        });

        it('deve agrupar ocorrências pelo tipo cadastrado', async () => {
            prisma.ocorrencia.groupBy
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([
                    {
                        tipoOcorrenciaId: 'tipo-1',
                        _count: { _all: 3 },
                    },
                ]);

            prisma.tipoOcorrencia.findMany.mockResolvedValue([
                {
                    id: 'tipo-1',
                    nome: 'Tipo de teste',
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.ocorrencias.porTipo).toEqual([
                {
                    nome: 'Tipo de teste',
                    total: 3,
                },
            ]);
        });

        it('deve agrupar ocorrências por mês em ordem cronológica', async () => {
            prisma.ocorrencia.findMany.mockResolvedValue([
                {
                    dataOcorrencia: new Date(
                        '2026-12-01T00:00:00Z',
                    ),
                },
                {
                    dataOcorrencia: new Date(
                        '2026-11-01T00:00:00Z',
                    ),
                },
                {
                    dataOcorrencia: new Date(
                        '2026-12-15T00:00:00Z',
                    ),
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.ocorrencias.porPeriodo).toEqual([
                {
                    nome: '2026-11',
                    total: 1,
                },
                {
                    nome: '2026-12',
                    total: 2,
                },
            ]);
        });
    });

    describe('Indicadores de atendimentos', () => {
        it('deve contabilizar todos os status de agendamento', async () => {
            prisma.agendamento.groupBy.mockResolvedValue([
                {
                    status: 'AGENDADO',
                    _count: { _all: 2 },
                },
                {
                    status: 'CONFIRMADO',
                    _count: { _all: 1 },
                },
                {
                    status: 'REALIZADO',
                    _count: { _all: 3 },
                },
                {
                    status: 'CANCELADO',
                    _count: { _all: 1 },
                },
                {
                    status: 'NAO_COMPARECEU',
                    _count: { _all: 1 },
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.atendimentos.total).toBe(8);
            expect(resultado.atendimentos.porStatus).toHaveLength(5);
        });

        it('deve agrupar atendimentos por serviço vinculado', async () => {
            prisma.agendamento.findMany
                .mockResolvedValueOnce([
                    {
                        solicitacao: {
                            servicoId: 'servico-1',
                        },
                    },
                    {
                        solicitacao: {
                            servicoId: 'servico-1',
                        },
                    },
                    {
                        solicitacao: {
                            servicoId: 'servico-2',
                        },
                    },
                ])
                .mockResolvedValueOnce([]);

            prisma.servico.findMany.mockResolvedValue([
                {
                    id: 'servico-1',
                    nome: 'Castração',
                },
                {
                    id: 'servico-2',
                    nome: 'Vacinação',
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.atendimentos.porServico).toEqual([
                {
                    nome: 'Castração',
                    total: 2,
                },
                {
                    nome: 'Vacinação',
                    total: 1,
                },
            ]);
        });

        it('deve respeitar o horário local no agrupamento mensal', async () => {
            prisma.agendamento.findMany
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([
                    {
                        inicio: new Date(
                            '2026-12-01T02:00:00Z',
                        ),
                    },
                    {
                        inicio: new Date(
                            '2026-12-01T03:00:00Z',
                        ),
                    },
                ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.atendimentos.porPeriodo).toEqual([
                {
                    nome: '2026-11',
                    total: 1,
                },
                {
                    nome: '2026-12',
                    total: 1,
                },
            ]);
        });
    });

    describe('Indicadores de campanhas', () => {
        it('deve calcular os totais por status', async () => {
            prisma.campaign.groupBy.mockResolvedValue([
                {
                    status: 'ATIVA',
                    _count: { _all: 2 },
                },
                {
                    status: 'ENCERRADA',
                    _count: { _all: 3 },
                },
                {
                    status: 'RASCUNHO',
                    _count: { _all: 1 },
                },
            ]);

            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.campanhas.total).toBe(6);
            expect(resultado.campanhas.porStatus).toHaveLength(3);
        });
    });

    describe('Filtros por período', () => {
        it('deve permitir consulta sem período', async () => {
            const resultado =
                await service.gerarResumo(organizacaoId);

            expect(resultado.periodo).toEqual({
                inicio: null,
                fim: null,
            });

            expect(prisma.animal.groupBy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        organizacaoId,
                        ativo: true,
                    },
                }),
            );
        });

        it('deve aplicar o período considerando o horário local', async () => {
            const resultado = await service.gerarResumo(
                organizacaoId,
                '2026-12-01',
                '2026-12-31',
            );

            expect(resultado.periodo).toEqual({
                inicio: '2026-12-01',
                fim: '2026-12-31',
            });

            expect(prisma.animal.groupBy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        createdAt: {
                            gte: new Date(
                                '2026-12-01T03:00:00Z',
                            ),
                            lt: new Date(
                                '2027-01-01T03:00:00Z',
                            ),
                        },
                    }),
                }),
            );
        });

        it('deve utilizar dataOcorrencia para ocorrências', async () => {
            await service.gerarResumo(
                organizacaoId,
                '2026-12-01',
                '2026-12-31',
            );

            expect(prisma.ocorrencia.groupBy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        organizacaoId,
                        dataOcorrencia: {
                            gte: new Date(
                                '2026-12-01T00:00:00Z',
                            ),
                            lt: new Date(
                                '2027-01-01T00:00:00Z',
                            ),
                        },
                    },
                }),
            );
        });

        it('deve utilizar inicio para agendamentos', async () => {
            await service.gerarResumo(
                organizacaoId,
                '2026-12-01',
                '2026-12-31',
            );

            expect(prisma.agendamento.groupBy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        organizacaoId,
                        inicio: {
                            gte: new Date(
                                '2026-12-01T03:00:00Z',
                            ),
                            lt: new Date(
                                '2027-01-01T03:00:00Z',
                            ),
                        },
                    },
                }),
            );
        });

        it('deve permitir somente data inicial', async () => {
            await service.gerarResumo(
                organizacaoId,
                '2026-12-01',
            );

            expect(prisma.campaign.groupBy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        organizacaoId,
                        createdAt: {
                            gte: new Date(
                                '2026-12-01T03:00:00Z',
                            ),
                        },
                    },
                }),
            );
        });

        it('deve permitir somente data final', async () => {
            await service.gerarResumo(
                organizacaoId,
                undefined,
                '2026-12-31',
            );

            expect(prisma.campaign.groupBy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: {
                        organizacaoId,
                        createdAt: {
                            lt: new Date(
                                '2027-01-01T03:00:00Z',
                            ),
                        },
                    },
                }),
            );
        });

        it('deve permitir início e fim no mesmo dia', async () => {
            await expect(
                service.gerarResumo(
                    organizacaoId,
                    '2026-12-10',
                    '2026-12-10',
                ),
            ).resolves.toBeDefined();
        });

        it('deve rejeitar período invertido', async () => {
            await expect(
                service.gerarResumo(
                    organizacaoId,
                    '2026-12-31',
                    '2026-12-01',
                ),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(prisma.$transaction).not.toHaveBeenCalled();
        });

        it.each([
            '17/12/2026',
            '2026-13-01',
            '2026-02-30',
            '2026-12-32',
            'data-invalida',
        ])('deve rejeitar a data inválida %s', async (data) => {
            await expect(
                service.gerarResumo(organizacaoId, data),
            ).rejects.toBeInstanceOf(BadRequestException);

            expect(prisma.$transaction).not.toHaveBeenCalled();
        });
    });

    describe('Isolamento por organização', () => {
        it('deve restringir todas as consultas à organização informada', async () => {
            await service.gerarResumo(organizacaoId);

            const consultas = [
                prisma.tutor.findMany,
                prisma.animal.groupBy,
                prisma.solicitacao.groupBy,
                prisma.ocorrencia.groupBy,
                prisma.ocorrencia.findMany,
                prisma.agendamento.groupBy,
                prisma.agendamento.findMany,
                prisma.campaign.groupBy,
                prisma.servico.findMany,
                prisma.tipoOcorrencia.findMany,
            ];

            for (const consulta of consultas) {
                expect(consulta).toHaveBeenCalled();

                for (const [argumentos] of consulta.mock.calls) {
                    expect(argumentos.where).toEqual(
                        expect.objectContaining({
                            organizacaoId,
                        }),
                    );
                }
            }
        });
    });
});