
import { api } from "./api";

export interface CriarAgendamentoData {
    solicitacaoId: string;
    data: string;
    horaInicio: string;
    horaFim: string;
    local: string;
    equipeId?: string;
    responsavelUsuarioId?: string;
    recursoId?: string;
    observacoes?: string;
}

export type StatusAgendamento =
    | "AGENDADO"
    | "CONFIRMADO"
    | "REALIZADO"
    | "CANCELADO"
    | "NAO_COMPARECEU";

export interface EquipeAgendamento {
    id: string;
    nome: string;
}

export interface ResponsavelAgendamento {
    id: string;
    nome: string;
    papel: "ADMIN" | "EQUIPE";
}

export interface RecursoAgendamento {
    id: string;
    nome: string;
    tipo: string;
}

export interface OpcoesResponsaveis {
    equipes: EquipeAgendamento[];
    responsaveis: ResponsavelAgendamento[];
    recursos: RecursoAgendamento[];
}

export interface Agendamento {
    id: string;
    organizacaoId: string;
    solicitacaoId: string;
    equipeId: string | null;
    responsavelUsuarioId: string | null;
    recursoId: string | null;
    inicio: string;
    fim: string;
    local: string;
    status: StatusAgendamento;
    canceladoEm?: string | null;
    motivoCancelamento?: string | null;
    createdAt: string;
    updatedAt: string;
    equipe: EquipeAgendamento | null;
    responsavelUsuario: ResponsavelAgendamento | null;
    recurso: RecursoAgendamento | null;
    observacoes?: string | null;
    solicitacao: {
        id: string;
        protocolo: string | null;
        status?: string;
        tutor: {
            telefone: string | null;
            usuario: {
                nome: string;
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

export async function listarResponsaveis(): Promise<OpcoesResponsaveis> {
    const response = await api.get<OpcoesResponsaveis>(
        "/admin/appointments/responsaveis",
    );

    return response.data;
}

export interface AtualizarStatusAgendamentoData {
    status: StatusAgendamento;
    motivoCancelamento?: string;
}

export async function atualizarStatusAgendamento(
    id: string,
    dados: AtualizarStatusAgendamentoData,
): Promise<void> {
    await api.patch(
        `/admin/appointments/${id}/status`,
        dados,
    );
}

export interface AgendamentoTutor {
  id: string;
  inicio: string;
  fim: string;
  local: string;
  status: StatusAgendamento;
  canceladoEm: string | null;
  motivoCancelamento: string | null;

  equipe: {
    nome: string;
  } | null;

  responsavelUsuario: {
    nome: string;
  } | null;

  solicitacao: {
    id: string;
    protocolo: string | null;
    status: string;

    animal: {
      id: string;
      nome: string;
      especie: string;
    };

    servico: {
      id: string;
      nome: string;
    };
  };
}

export async function listarMeusAgendamentos(): Promise<
  AgendamentoTutor[]
> {
  const response = await api.get<AgendamentoTutor[]>(
    "/appointments/my"
  );

  return response.data;
}

export async function buscarMeuAgendamento(
  id: string
): Promise<AgendamentoTutor> {
  const response = await api.get<AgendamentoTutor>(
    `/appointments/my/${id}`
  );

  return response.data;
}