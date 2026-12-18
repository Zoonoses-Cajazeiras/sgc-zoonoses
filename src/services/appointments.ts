
import { api } from "./api";

export interface CriarAgendamentoData {
    solicitacaoId: string;
    data: string;
    horaInicio: string;
    horaFim: string;
    local: string;
}

export type StatusAgendamento =
    | "AGENDADO"
    | "CONFIRMADO"
    | "REALIZADO"
    | "CANCELADO"
    | "NAO_COMPARECEU";

export interface Agendamento {
    id: string;
    organizacaoId: string;
    solicitacaoId: string;
    inicio: string;
    fim: string;
    local: string;
    status: StatusAgendamento;
    createdAt: string;
    updatedAt: string;
    solicitacao: {
        id: string;
        protocolo: string | null;
        status?: string;
        tutor: {
            usuario: {
                nome: string;
                telefone: string;
            };
        };
        animal: {
            nome: string;
            especie: string;
        };
        servico: {
            nome: string;
        };
    };
}

export async function listarAgendamentos(
    inicio?: string,
    fim?: string,
): Promise<Agendamento[]> {
    const response = await api.get<Agendamento[]>(
        "/admin/appointments",
        {
            params: {
                ...(inicio ? { inicio } : {}),
                ...(fim ? { fim } : {}),
            },
        },
    );

    return response.data;
}

export async function criarAgendamento(
    dados: CriarAgendamentoData,
): Promise<Agendamento> {
    const response = await api.post<Agendamento>(
        "/admin/appointments",
        dados,
    );

    return response.data;
}
