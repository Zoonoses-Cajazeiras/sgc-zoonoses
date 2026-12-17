import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiArrowLeft,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiAlertCircle,
  FiCheckCircle,
  FiXCircle,
  FiLoader,
  FiEye,
} from "react-icons/fi";

import {
  listarMeusAgendamentos,
} from "../services/appointments";

import type {
  AgendamentoTutor,
  StatusAgendamento,
} from "../services/appointments";

import { getSession } from "../services/auth";

const statusConfig: Record<
  StatusAgendamento,
  {
    label: string;
    className: string;
    icon: typeof FiClock;
  }
> = {
  AGENDADO: {
    label: "Agendado",
    className: "bg-blue-50 text-blue-700",
    icon: FiCalendar,
  },
  CONFIRMADO: {
    label: "Confirmado",
    className: "bg-teal-50 text-teal-700",
    icon: FiCheckCircle,
  },
  REALIZADO: {
    label: "Realizado",
    className: "bg-green-50 text-green-700",
    icon: FiCheckCircle,
  },
  CANCELADO: {
    label: "Cancelado",
    className: "bg-red-50 text-red-700",
    icon: FiXCircle,
  },
  NAO_COMPARECEU: {
    label: "Não compareceu",
    className: "bg-amber-50 text-amber-700",
    icon: FiAlertCircle,
  },
};

function formatarData(data: string) {
  return new Date(data).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "America/Fortaleza",
  });
}

function formatarHora(data: string) {
  return new Date(data).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  });
}

export default function MyAppointments() {
  const navigate = useNavigate();

  const [agendamentos, setAgendamentos] = useState<
    AgendamentoTutor[]
  >([]);

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    async function carregarAgendamentos() {
      try {
        setCarregando(true);
        setErro("");

        const sessao = await getSession();

        if (!ativo) return;

        if (!sessao) {
          navigate("/login", { replace: true });
          return;
        }

        if (sessao.user.papel !== "TUTOR") {
          navigate("/", { replace: true });
          return;
        }

        const resposta = await listarMeusAgendamentos();

        if (ativo) {
          setAgendamentos(resposta);
        }
      } catch {
        if (ativo) {
          setErro(
            "Não foi possível carregar seus agendamentos. Tente novamente."
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarAgendamentos();

    return () => {
      ativo = false;
    };
  }, [navigate, tentativa]);

  return (
    <div className="min-h-screen bg-[#F5F8F8]">
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-[#026B6D]">
              Núcleo de Zoonoses
            </h1>

            <p className="text-xs text-gray-500">
              Prefeitura de Cajazeiras
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/perfil")}
            className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#026B6D] transition cursor-pointer"
          >
            <FiArrowLeft />
            Voltar ao perfil
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-5 py-8 md:py-12">
        <div className="mb-8">
          <p className="text-sm text-gray-500 mb-1">
            Área do cidadão
          </p>

          <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
            Meus agendamentos
          </h2>

          <p className="text-gray-500 mt-2">
            Acompanhe os atendimentos agendados para seus animais.
          </p>
        </div>

        {carregando ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center py-20 text-[#026B6D]"
          >
            <FiLoader className="animate-spin text-4xl mb-3" />

            <p className="font-medium">
              Carregando agendamentos...
            </p>
          </div>
        ) : erro ? (
          <section
            role="alert"
            className="bg-white rounded-2xl border border-red-100 p-6 sm:p-8 text-center"
          >
            <FiAlertCircle className="text-red-500 text-4xl mx-auto mb-4" />

            <h3 className="font-bold text-gray-800">
              Não foi possível carregar os dados
            </h3>

            <p className="text-sm text-gray-500 mt-2">
              {erro}
            </p>

            <button
              type="button"
              onClick={() => setTentativa((atual) => atual + 1)}
              className="mt-5 bg-[#05ABAD] hover:bg-[#026B6D] text-white px-5 py-2.5 rounded-xl font-semibold transition cursor-pointer"
            >
              Tentar novamente
            </button>
          </section>
        ) : agendamentos.length === 0 ? (
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 sm:p-10 text-center">
            <FiCalendar className="text-[#05ABAD] text-5xl mx-auto mb-4" />

            <h3 className="text-lg font-bold text-gray-800">
              Você ainda não possui agendamentos
            </h3>

            <p className="text-sm text-gray-500 mt-2 mb-6">
              Quando um atendimento for agendado pela equipe,
              ele aparecerá nesta página.
            </p>

            <button
              type="button"
              onClick={() => navigate("/solicitacoes/minhas")}
              className="bg-[#05ABAD] hover:bg-[#026B6D] text-white px-6 py-3 rounded-xl font-semibold transition cursor-pointer"
            >
              Minhas solicitações
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-gray-500">
              {agendamentos.length}{" "}
              {agendamentos.length === 1
                ? "agendamento encontrado"
                : "agendamentos encontrados"}
            </p>

            {agendamentos.map((agendamento) => {
              const config = statusConfig[agendamento.status];
              const StatusIcon = config.icon;

              return (
                <article
                  key={agendamento.id}
                  className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 md:p-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-800 text-lg break-words">
                        {agendamento.solicitacao.servico.nome}
                      </h3>

                      <p className="text-sm text-gray-500 mt-1 break-words">
                        Animal:{" "}
                        <span className="font-semibold text-gray-700">
                          {agendamento.solicitacao.animal.nome}
                        </span>
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-2 w-fit px-3 py-2 rounded-full text-xs font-semibold ${config.className}`}
                    >
                      <StatusIcon />
                      {config.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-5 pt-4 border-t border-gray-100">
                    <p className="flex items-center gap-2 text-sm text-gray-600">
                      <FiCalendar className="text-[#05ABAD] shrink-0" />
                      {formatarData(agendamento.inicio)}
                    </p>

                    <p className="flex items-center gap-2 text-sm text-gray-600">
                      <FiClock className="text-[#05ABAD] shrink-0" />

                      {formatarHora(agendamento.inicio)} às{" "}
                      {formatarHora(agendamento.fim)}
                    </p>

                    <p className="flex items-start gap-2 text-sm text-gray-600 sm:col-span-2">
                      <FiMapPin className="text-[#05ABAD] shrink-0 mt-0.5" />

                      <span className="min-w-0 break-words">
                        {agendamento.local}
                      </span>
                    </p>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-gray-500 break-words">
                    {agendamento.equipe && (
                      <p>
                        Equipe:{" "}
                        <span className="font-medium text-gray-700">
                          {agendamento.equipe.nome}
                        </span>
                      </p>
                    )}

                    {agendamento.responsavelUsuario && (
                      <p>
                        Responsável:{" "}
                        <span className="font-medium text-gray-700">
                          {agendamento.responsavelUsuario.nome}
                        </span>
                      </p>
                    )}

                    <p className="text-xs text-gray-500">
                      Protocolo:{" "}
                      {agendamento.solicitacao.protocolo ||
                        "Não disponível"}
                    </p>
                  </div>

                  {agendamento.status === "CANCELADO" &&
                    agendamento.motivoCancelamento && (
                      <div className="mt-4 bg-red-50 rounded-xl p-4 break-words">
                        <p className="text-xs font-semibold text-red-700 mb-1">
                          Motivo do cancelamento
                        </p>

                        <p className="text-sm text-red-700">
                          {agendamento.motivoCancelamento}
                        </p>
                      </div>
                    )}

                  <div className="mt-5 pt-4 border-t border-gray-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/agendamentos/meus/${agendamento.id}`
                        )
                      }
                      className="inline-flex items-center gap-2 text-sm font-semibold text-[#026B6D] hover:text-[#05ABAD] transition cursor-pointer"
                    >
                      <FiEye />
                      Ver detalhes
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}