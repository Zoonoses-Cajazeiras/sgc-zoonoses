import { api } from "./api";

export type StatusOcorrencia =
    | "PENDENTE"
    | "EM_ANALISE"
    | "EM_ATENDIMENTO"
    | "EM_ACOMPANHAMENTO"
    | "RESOLVIDA"
    | "RECUSADA"
    | "CANCELADA";

export interface TipoOcorrencia {
    id: string;
    nome: string;
    descricao: string | null;
}

export interface CriarOcorrenciaData {
    tipoOcorrenciaId: string;
    dataOcorrencia: string;
    localReferencia?: string;
    endereco: string;
    descricao: string;
    informacoesAdicionais?: string;
    anexoUrl?: string;
    animalId?: string;
}

export interface HistoricoOcorrencia {
    id: string;
    ocorrenciaId: string;
    statusAnterior: StatusOcorrencia | null;
    statusNovo: StatusOcorrencia;
    observacao: string | null;
    alteradoPorId: string | null;
    createdAt: string;
}

export interface Ocorrencia {
    id: string;
    protocolo: string;
    tutorId: string;
    tipoOcorrenciaId: string;
    animalId: string | null;
    dataOcorrencia: string;
    localReferencia: string | null;
    endereco: string;
    descricao: string;
    informacoesAdicionais: string | null;
    anexoUrl: string | null;
    status: StatusOcorrencia;
    resolvidaEm: string | null;
    conclusao: string | null;
    createdAt: string;
    updatedAt: string;
    tipo: { id: string; nome: string };
    animal: { id: string; nome: string; especie: string } | null;
    historicos?: HistoricoOcorrencia[];
}

export async function listarTiposOcorrencia(): Promise<TipoOcorrencia[]> {
    const response = await api.get<TipoOcorrencia[]>("/occurrences/types");
    return response.data;
}

export async function criarOcorrencia(
    dados: CriarOcorrenciaData,
): Promise<Ocorrencia> {
    const response = await api.post<Ocorrencia>("/occurrences", dados);
    return response.data;
}

export async function listarMinhasOcorrencias(): Promise<Ocorrencia[]> {
    const response = await api.get<Ocorrencia[]>("/occurrences/my");
    return response.data;
}

export async function consultarOcorrencia(id: string): Promise<Ocorrencia> {
    const response = await api.get<Ocorrencia>(`/occurrences/my/${id}`);
    return response.data;
}