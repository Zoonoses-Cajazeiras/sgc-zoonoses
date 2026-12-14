
import { api } from "./api";

export type StatusOcorrencia =
    | "PENDENTE"
    | "EM_ANALISE"
    | "EM_ATENDIMENTO"
    | "EM_ACOMPANHAMENTO"
    | "RESOLVIDA"
    | "RECUSADA"
    | "CANCELADA";

export interface TipoOcorrenciaAdmin {
    id: string;
    nome: string;
}

export interface OcorrenciaAdmin {
    id: string;
    protocolo: string;
    status: StatusOcorrencia;
    dataOcorrencia: string;
    endereco: string;
    localReferencia: string | null;
    descricao: string;
    informacoesAdicionais: string | null;
    anexoUrl: string | null;
    resolvidaEm: string | null;
    conclusao: string | null;
    createdAt: string;
    updatedAt: string;

    tipo: TipoOcorrenciaAdmin;

    tutor: {
        id: string;
        usuario: {
            nome: string;
        };
    };

    animal?: {
        id: string;
        nome: string;
        especie: string;
    } | null;
}

export interface DetalheOcorrenciaAdmin extends OcorrenciaAdmin {
    tutor: {
        id: string;
        telefone: string;
        usuario: {
            nome: string;
            email: string;
        };
    };

    animal: {
        id: string;
        nome: string;
        especie: string;
    } | null;

    historicos?: {
        id: string;
        statusAnterior: StatusOcorrencia | null;
        statusNovo: StatusOcorrencia;
        observacao: string | null;
        alteradoPorId: string | null;
        createdAt: string;
    }[];
}

export interface ListagemOcorrenciasAdmin {
    data: OcorrenciaAdmin[];
    total: number;
    page: number;
    limit: number;
}

export interface FiltrosOcorrenciasAdmin {
    page?: number;
    limit?: number;
    search?: string;
    status?: StatusOcorrencia | "";
    tipoId?: string;
}

export async function listarOcorrenciasAdmin(
    filtros: FiltrosOcorrenciasAdmin = {},
): Promise<ListagemOcorrenciasAdmin> {
    const response = await api.get<ListagemOcorrenciasAdmin>(
        "/admin/occurrences",
        {
            params: filtros,
        },
    );

    return response.data;
}

export async function consultarOcorrenciaAdmin(
    id: string,
): Promise<DetalheOcorrenciaAdmin> {
    const response = await api.get<DetalheOcorrenciaAdmin>(
        `/admin/occurrences/${id}`,
    );

    return response.data;
}

export async function consultarHistoricoOcorrenciaAdmin(
    id: string,
): Promise<DetalheOcorrenciaAdmin["historicos"]> {
    const response = await api.get<DetalheOcorrenciaAdmin["historicos"]>(
        `/admin/occurrences/${id}/history`,
    );

    return response.data;
}

export async function alterarStatusOcorrenciaAdmin(
    id: string,
    dados: {
        status: StatusOcorrencia;
        observacao?: string;
    },
): Promise<DetalheOcorrenciaAdmin> {
    const response = await api.patch<DetalheOcorrenciaAdmin>(
        `/admin/occurrences/${id}/status`,
        dados,
    );

    return response.data;
}

export async function adicionarAtualizacaoOcorrenciaAdmin(
    id: string,
    dados: {
        observacao: string;
    },
) {
    const response = await api.post(
        `/admin/occurrences/${id}/updates`,
        dados,
    );

    return response.data;
}
