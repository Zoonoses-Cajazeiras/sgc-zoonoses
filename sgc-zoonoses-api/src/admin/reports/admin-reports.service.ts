import {
    BadRequestException,
    Injectable,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';

import {
    StatusSolicitacao,
    StatusOcorrencia,
    StatusAgendamento,
} from '../../generated/prisma/client.js';

export interface FiltrosComplementares {
    statusSolicitacao?: string;
    servicoSolicitacaoId?: string;
    statusOcorrencia?: string;
    tipoOcorrenciaId?: string;
    statusAgendamento?: string;
    servicoAgendamentoId?: string;
}

interface FiltroPeriodo {
    gte?: Date;
    lt?: Date;
}

export interface ItemIndicador {
    nome: string;
    total: number;
}

@Injectable()
export class AdminReportsService {
    constructor(private readonly prisma: PrismaService) {}

    private validarData(valor: string): Date {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
            throw new BadRequestException(
                'Informe as datas no formato AAAA-MM-DD.',
            );
        }

        const data = new Date(`${valor}T00:00:00.000Z`);

        if (
            Number.isNaN(data.getTime()) ||
            data.toISOString().slice(0, 10) !== valor
        ) {
            throw new BadRequestException('Data inválida.');
        }

        return data;
    }

    private criarPeriodo(
        inicio?: string,
        fim?: string,
        somenteData = false,
    ): FiltroPeriodo | undefined {
        if (!inicio && !fim) {
            return undefined;
        }

        const periodo: FiltroPeriodo = {};

        if (inicio) {
            const dataInicio = this.validarData(inicio);

            if (!somenteData) {
                dataInicio.setUTCHours(3);
            }

            periodo.gte = dataInicio;
        }

        if (fim) {
            const dataFim = this.validarData(fim);

            dataFim.setUTCDate(dataFim.getUTCDate() + 1);

            if (!somenteData) {
                dataFim.setUTCHours(3);
            }

            periodo.lt = dataFim;
        }

        if (
            periodo.gte &&
            periodo.lt &&
            periodo.gte >= periodo.lt
        ) {
            throw new BadRequestException(
                'A data inicial não pode ser posterior à data final.',
            );
        }

        return periodo;
    }

    private somar(itens: ItemIndicador[]): number {
        return itens.reduce(
            (total, item) => total + item.total,
            0,
        );
    }

    private agruparPorMes(
        datas: Date[],
        somenteData = false,
    ): ItemIndicador[] {
        const grupos = new Map<string, number>();

        const formatador = new Intl.DateTimeFormat('en-CA', {
            year: 'numeric',
            month: '2-digit',
            timeZone: somenteData
                ? 'UTC'
                : 'America/Fortaleza',
        });

        for (const data of datas) {
            const partes = formatador.formatToParts(data);

            const ano = partes.find(
                (parte) => parte.type === 'year',
            )?.value;

            const mes = partes.find(
                (parte) => parte.type === 'month',
            )?.value;

            const chave = `${ano}-${mes}`;

            grupos.set(
                chave,
                (grupos.get(chave) ?? 0) + 1,
            );
        }

        return Array.from(grupos.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([nome, total]) => ({
                nome,
                total,
            }));
    }

        private validarStatus<T extends string>(
        valor: string | undefined,
        permitidos: Record<string, T>,
        campo: string,
    ): T | undefined {
        if (valor === undefined) {
            return undefined;
        }

        if (!Object.values(permitidos).includes(valor as T)) {
            throw new BadRequestException(
                `Status de ${campo} inválido.`,
            );
        }

        return valor as T;
    }

    private validarId(
        valor: string | undefined,
        campo: string,
    ): string | undefined {
        if (valor === undefined) {
            return undefined;
        }

        const formatoUuid =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

        if (!formatoUuid.test(valor)) {
            throw new BadRequestException(
                `Identificador de ${campo} inválido.`,
            );
        }

        return valor;
    }

        async gerarResumo(
        organizacaoId: string,
        inicio?: string,
        fim?: string,
        filtros: FiltrosComplementares = {},
    ) {
        const periodo = this.criarPeriodo(inicio, fim);

        const periodoOcorrencias = this.criarPeriodo(
            inicio,
            fim,
            true,
        );

        const statusSolicitacao = this.validarStatus(
            filtros.statusSolicitacao,
            StatusSolicitacao,
            'solicitação',
        );

        const statusOcorrencia = this.validarStatus(
            filtros.statusOcorrencia,
            StatusOcorrencia,
            'ocorrência',
        );

        const statusAgendamento = this.validarStatus(
            filtros.statusAgendamento,
            StatusAgendamento,
            'agendamento',
        );

        const servicoSolicitacaoId = this.validarId(
            filtros.servicoSolicitacaoId,
            'serviço da solicitação',
        );

        const tipoOcorrenciaId = this.validarId(
            filtros.tipoOcorrenciaId,
            'tipo de ocorrência',
        );

        const servicoAgendamentoId = this.validarId(
            filtros.servicoAgendamentoId,
            'serviço do agendamento',
        );

        const filtroCadastro = {
            organizacaoId,
            ...(periodo
                ? { createdAt: periodo }
                : {}),
        };

        const filtroTutores = {
            ...filtroCadastro,
            usuario: {
                is: {
                    organizacaoId,
                    papel: 'TUTOR' as const,
                },
            },
        };

        const filtroAnimais = {
            ...filtroCadastro,
            ativo: true,
        };

        const filtroSolicitacoes = {
            ...filtroCadastro,
            ...(statusSolicitacao
                ? { status: statusSolicitacao }
                : {}),
            ...(servicoSolicitacaoId
                ? { servicoId: servicoSolicitacaoId }
                : {}),
        };

        const filtroOcorrencias = {
            organizacaoId,
            ...(periodoOcorrencias
                ? { dataOcorrencia: periodoOcorrencias }
                : {}),
            ...(statusOcorrencia
                ? { status: statusOcorrencia }
                : {}),
            ...(tipoOcorrenciaId
                ? { tipoOcorrenciaId }
                : {}),
        };

        const filtroAgendamentos = {
            organizacaoId,
            ...(periodo
                ? { inicio: periodo }
                : {}),
            ...(statusAgendamento
                ? { status: statusAgendamento }
                : {}),
            ...(servicoAgendamentoId
                ? {
                    solicitacao: {
                        is: {
                            organizacaoId,
                            servicoId: servicoAgendamentoId,
                        },
                    },
                }
                : {}),
        };

        const [
            tutores,
            animaisPorEspecie,
            animaisPorSexo,
            solicitacoesPorStatus,
            solicitacoesPorServico,
            ocorrenciasPorStatus,
            ocorrenciasPorTipo,
            datasOcorrencias,
            agendamentosPorStatus,
            agendamentosPorSolicitacao,
            datasAgendamentos,
            campanhasPorStatus,
            servicos,
            tiposOcorrencia,
        ] = await this.prisma.$transaction(
            [
                this.prisma.tutor.findMany({
                    where: filtroTutores,
                    select: {
                        usuario: {
                            select: {
                                ativo: true,
                                emailVerificadoEm: true,
                            },
                        },
                    },
                }),

                this.prisma.animal.groupBy({
                    by: ['especie'],
                    where: filtroAnimais,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.animal.groupBy({
                    by: ['sexo'],
                    where: filtroAnimais,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.solicitacao.groupBy({
                    by: ['status'],
                    where: filtroSolicitacoes,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.solicitacao.groupBy({
                    by: ['servicoId'],
                    where: filtroSolicitacoes,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.ocorrencia.groupBy({
                    by: ['status'],
                    where: filtroOcorrencias,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.ocorrencia.groupBy({
                    by: ['tipoOcorrenciaId'],
                    where: filtroOcorrencias,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.ocorrencia.findMany({
                    where: filtroOcorrencias,
                    select: {
                        dataOcorrencia: true,
                    },
                }),

                this.prisma.agendamento.groupBy({
                    by: ['status'],
                    where: filtroAgendamentos,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.agendamento.findMany({
                    where: filtroAgendamentos,
                    select: {
                        solicitacao: {
                            select: {
                                servicoId: true,
                            },
                        },
                    },
                }),

                this.prisma.agendamento.findMany({
                    where: filtroAgendamentos,
                    select: {
                        inicio: true,
                    },
                }),

                this.prisma.campaign.groupBy({
                    by: ['status'],
                    where: filtroCadastro,
                    _count: {
                        _all: true,
                    },
                }),

                this.prisma.servico.findMany({
                    where: {
                        organizacaoId,
                    },
                    select: {
                        id: true,
                        nome: true,
                    },
                }),

                this.prisma.tipoOcorrencia.findMany({
                    where: {
                        organizacaoId,
                    },
                    select: {
                        id: true,
                        nome: true,
                    },
                }),
            ],
            {
                isolationLevel: 'RepeatableRead',
            },
        );

        const mapaServicos = new Map(
            servicos.map((servico) => [
                servico.id,
                servico.nome,
            ]),
        );

        const mapaTipos = new Map(
            tiposOcorrencia.map((tipo) => [
                tipo.id,
                tipo.nome,
            ]),
        );

        const especies = animaisPorEspecie.map(
            (item) => ({
                nome: item.especie,
                total: item._count._all,
            }),
        );

        const sexos = animaisPorSexo.map(
            (item) => ({
                nome: item.sexo,
                total: item._count._all,
            }),
        );

        const statusSolicitacoes =
            solicitacoesPorStatus.map((item) => ({
                nome: item.status,
                total: item._count._all,
            }));

        const servicosSolicitacoes =
            solicitacoesPorServico.map((item) => ({
                nome:
                    mapaServicos.get(item.servicoId) ??
                    'Serviço não identificado',
                total: item._count._all,
            }));

        const statusOcorrencias =
            ocorrenciasPorStatus.map((item) => ({
                nome: item.status,
                total: item._count._all,
            }));

        const tipos = ocorrenciasPorTipo.map(
            (item) => ({
                nome:
                    mapaTipos.get(item.tipoOcorrenciaId) ??
                    'Tipo não identificado',
                total: item._count._all,
            }),
        );

        const statusAgendamentos =
            agendamentosPorStatus.map((item) => ({
                nome: item.status,
                total: item._count._all,
            }));

        const mapaAgendamentos = new Map<
            string,
            number
        >();

        for (const item of agendamentosPorSolicitacao) {
            const servicoId =
                item.solicitacao.servicoId;

            mapaAgendamentos.set(
                servicoId,
                (mapaAgendamentos.get(servicoId) ?? 0) + 1,
            );
        }

        const servicosAgendamentos = Array.from(
            mapaAgendamentos.entries(),
        ).map(([servicoId, total]) => ({
            nome:
                mapaServicos.get(servicoId) ??
                'Serviço não identificado',
            total,
        }));

        const statusCampanhas =
            campanhasPorStatus.map((item) => ({
                nome: item.status,
                total: item._count._all,
            }));

        return {
            periodo: {
                inicio: inicio ?? null,
                fim: fim ?? null,
            },

            opcoesFiltros: {
                servicos,
                tiposOcorrencia,
            },

            tutores: {
                total: tutores.length,

                verificados: tutores.filter(
                    (item) =>
                        item.usuario.emailVerificadoEm !== null,
                ).length,

                pendentesVerificacao: tutores.filter(
                    (item) =>
                        item.usuario.emailVerificadoEm === null,
                ).length,

                ativos: tutores.filter(
                    (item) => item.usuario.ativo,
                ).length,

                inativos: tutores.filter(
                    (item) => !item.usuario.ativo,
                ).length,
            },

            animais: {
                total: this.somar(especies),

                caes:
                    especies.find(
                        (item) => item.nome === 'CAO',
                    )?.total ?? 0,

                gatos:
                    especies.find(
                        (item) => item.nome === 'GATO',
                    )?.total ?? 0,

                porEspecie: especies,
                porSexo: sexos,
            },

            solicitacoes: {
                total: this.somar(statusSolicitacoes),
                porStatus: statusSolicitacoes,
                porServico: servicosSolicitacoes,
            },

            ocorrencias: {
                total: this.somar(statusOcorrencias),
                porStatus: statusOcorrencias,
                porTipo: tipos,

                porPeriodo: this.agruparPorMes(
                    datasOcorrencias.map(
                        (item) => item.dataOcorrencia,
                    ),
                    true,
                ),
            },

            atendimentos: {
                total: this.somar(statusAgendamentos),
                porStatus: statusAgendamentos,
                porServico: servicosAgendamentos,

                porPeriodo: this.agruparPorMes(
                    datasAgendamentos.map(
                        (item) => item.inicio,
                    ),
                ),
            },

            campanhas: {
                total: this.somar(statusCampanhas),
                porStatus: statusCampanhas,
            },
        };
    }
}