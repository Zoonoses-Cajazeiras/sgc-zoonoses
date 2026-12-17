import { api } from "./api";

export interface ItemIndicador {
    nome: string;
    total: number;
}

export interface OpcaoFiltro {
    id: string;
    nome: string;
}

export interface FiltroRelatorios {
    inicio?: string;
    fim?: string;
    statusSolicitacao?: string;
    servicoSolicitacaoId?: string;
    statusOcorrencia?: string;
    tipoOcorrenciaId?: string;
    statusAgendamento?: string;
    servicoAgendamentoId?: string;
}

export interface IndicadoresTutores {
    total: number;
    verificados: number;
    pendentesVerificacao: number;
    ativos: number;
    inativos: number;
}

export interface IndicadoresAnimais {
    total: number;
    caes: number;
    gatos: number;
    porEspecie: ItemIndicador[];
    porSexo: ItemIndicador[];
}

export interface IndicadoresSolicitacoes {
    total: number;
    porStatus: ItemIndicador[];
    porServico: ItemIndicador[];
}

export interface IndicadoresOcorrencias {
    total: number;
    porStatus: ItemIndicador[];
    porTipo: ItemIndicador[];
    porPeriodo: ItemIndicador[];
}

export interface IndicadoresAtendimentos {
    total: number;
    porStatus: ItemIndicador[];
    porServico: ItemIndicador[];
    porPeriodo: ItemIndicador[];
}

export interface IndicadoresCampanhas {
    total: number;
    porStatus: ItemIndicador[];
}

export interface ResumoRelatorios {
    periodo: {
        inicio: string | null;
        fim: string | null;
    };

    opcoesFiltros: {
        servicos: OpcaoFiltro[];
        tiposOcorrencia: OpcaoFiltro[];
    };

    tutores: IndicadoresTutores;
    animais: IndicadoresAnimais;
    solicitacoes: IndicadoresSolicitacoes;
    ocorrencias: IndicadoresOcorrencias;
    atendimentos: IndicadoresAtendimentos;
    campanhas: IndicadoresCampanhas;
}

export async function buscarResumoRelatorios(
    filtros: FiltroRelatorios = {},
): Promise<ResumoRelatorios> {
    const params = Object.fromEntries(
        Object.entries(filtros).filter(
            ([, valor]) =>
                valor !== undefined && valor !== "",
        ),
    );

    const response = await api.get<ResumoRelatorios>(
        "/admin/reports/summary",
        { params },
    );

    return response.data;
}