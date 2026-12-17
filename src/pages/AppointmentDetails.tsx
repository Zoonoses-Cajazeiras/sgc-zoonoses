import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiUser,
  FiUsers,
  FiHeart,
  FiClipboard,
  FiAlertCircle,
  FiCheckCircle,
  FiXCircle,
  FiLoader,
} from "react-icons/fi";

import { buscarMeuAgendamento } from "../services/appointments";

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
    descricao: string;
  }
> = {
  AGENDADO: {
    label: "Agendado",
    className: "bg-blue-50 text-blue-700",
    icon: FiCalendar,
    descricao: "Seu atendimento está agendado.",
  },
  CONFIRMADO: {
    label: "Confirmado",
    className: "bg-teal-50 text-teal-700",
    icon: FiCheckCircle,
    descricao: "Seu atendimento foi confirmado pela equipe.",
  },
  REALIZADO: {
    label: "Realizado",
    className: "bg-green-50 text-green-700",
    icon: FiCheckCircle,
    descricao: "Seu atendimento foi realizado.",
  },
  CANCELADO: {
    label: "Cancelado",
    className: "bg-red-50 text-red-700",
    icon: FiXCircle,
    descricao: "Este atendimento foi cancelado.",
  },
  NAO_COMPARECEU: {
    label: "Não compareceu",
    className: "bg-amber-50 text-amber-700",
    icon: FiAlertCircle,
    descricao: "Foi registrado o não comparecimento ao atendimento.",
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

export default function AppointmentDetails() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [agendamento, setAgendamento] =
    useState<AgendamentoTutor | null>(null);

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;

    async function carregarAgendamento() {
      try {
        setCarregando(true);
        setErro("");
        setAgendamento(null);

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

        if (!id) {
          setErro("Agendamento não encontrado.");
          return;
        }

        const resposta = await buscarMeuAgendamento(id);

        if (ativo) {
          setAgendamento(resposta);
        }
      } catch {
        if (ativo) {
          setErro(
            "Não foi possível acessar este agendamento. Verifique se ele está disponível em sua lista."
          );
        }
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    carregarAgendamento();

    return () => {
      ativo = false;
    };
  }, [id, navigate, tentativa]);

  const config = agendamento
    ? statusConfig[agendamento.status]
    : null;

  const StatusIcon = config?.icon;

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
            onClick={() => navigate("/agendamentos/meus")}
            className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#026B6D] transition cursor-pointer"
          >
            <FiArrowLeft />
            Voltar aos agendamentos
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-5 py-8 md:py-12">
        <div className="mb-8">
          <p className="text-sm text-gray-500 mb-1">
            Área do cidadão
          </p>

          <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
            Detalhes do agendamento
          </h2>

          <p className="text-gray-500 mt-2">
            Consulte as informações do seu atendimento.
          </p>
        </div>

        {carregando ? (
          <div
            role="status"
            className="flex flex-col items-center justify-center py-20 text-[#026B6D]"
          >
            <FiLoader className="animate-spin text-4xl mb-3" />

            <p className="font-medium">
              Carregando agendamento...
            </p>
          </div>
        ) : erro || !agendamento || !config || !StatusIcon ? (
          <section
            role="alert"
            className="bg-white rounded-2xl border border-red-100 p-6 sm:p-8 text-center"
          >
            <FiAlertCircle className="text-red-500 text-4xl mx-auto mb-4" />

            <h3 className="font-bold text-gray-800">
              Agendamento indisponível
            </h3>

            <p className="text-sm text-gray-500 mt-2">
              {erro || "Agendamento não encontrado."}
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-3 mt-6">
              <button
                type="button"
                onClick={() => navigate("/agendamentos/meus")}
                className="border border-gray-200 text-gray-600 px-5 py-3 rounded-xl font-semibold hover:bg-gray-50 transition cursor-pointer"
              >
                Voltar à lista
              </button>

              <button
                type="button"
                onClick={() => setTentativa((atual) => atual + 1)}
                className="bg-[#05ABAD] hover:bg-[#026B6D] text-white px-5 py-3 rounded-xl font-semibold transition cursor-pointer"
              >
                Tentar novamente
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            <section className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 sm:p-6">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="text-xl font-bold text-gray-800 break-words">
                    {agendamento.solicitacao.servico.nome}
                  </h3>

                  <p className="text-sm text-gray-500 mt-2 break-words">
                    Protocolo:{" "}
                    {agendamento.solicitacao.protocolo ||
                      "Não disponível"}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-2 w-fit px-3 py-2 rounded-full text-xs font-semibold ${config.className}`}
                >
                  <StatusIcon />
                  {config.label}
                </span>
              </div>

              <div
                className={`mt-5 rounded-xl p-4 text-sm ${config.className}`}
              >
                {config.descricao}
              </div>
            </section>

            <section className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 sm:p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-5">
                Informações do atendimento
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="flex items-start gap-3">
                  <FiCalendar className="text-[#05ABAD] text-xl mt-1 shrink-0" />

                  <div>
                    <p className="text-xs text-gray-500 mb-1">
                      Data de início
                    </p>

                    <p className="text-sm font-semibold text-gray-700">
                      {formatarData(agendamento.inicio)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <FiClock className="text-[#05ABAD] text-xl mt-1 shrink-0" />

                  <div>
                    <p className="text-xs text-gray-500 mb-1">
                      Horário
                    </p>

                    <p className="text-sm font-semibold text-gray-700">
                      {formatarHora(agendamento.inicio)} às{" "}
                      {formatarHora(agendamento.fim)}
                    </p>

                    {formatarData(agendamento.inicio) !==
                      formatarData(agendamento.fim) && (
                      <p className="text-xs text-gray-500 mt-1">
                        Término em {formatarData(agendamento.fim)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-3 sm:col-span-2">
                  <FiMapPin className="text-[#05ABAD] text-xl mt-1 shrink-0" />

                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 mb-1">
                      Local do atendimento
                    </p>

                    <p className="text-sm font-semibold text-gray-700 break-words">
                      {agendamento.local}
                    </p>
                  </div>
                </div>

                {agendamento.equipe && (
                  <div className="flex items-start gap-3">
                    <FiUsers className="text-[#05ABAD] text-xl mt-1 shrink-0" />

                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 mb-1">
                        Equipe responsável
                      </p>

                      <p className="text-sm font-semibold text-gray-700 break-words">
                        {agendamento.equipe.nome}
                      </p>
                    </div>
                  </div>
                )}

                {agendamento.responsavelUsuario && (
                  <div className="flex items-start gap-3">
                    <FiUser className="text-[#05ABAD] text-xl mt-1 shrink-0" />

                    <div className="min-w-0">
                      <p className="text-xs text-gray-500 mb-1">
                        Responsável
                      </p>

                      <p className="text-sm font-semibold text-gray-700 break-words">
                        {agendamento.responsavelUsuario.nome}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 sm:p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-5">
                Animal vinculado
              </h3>

              <div className="flex items-center gap-4">
                <div className="w-12 h-12 shrink-0 rounded-xl bg-[#E8F7F7] flex items-center justify-center">
                  <FiHeart className="text-[#05ABAD] text-xl" />
                </div>

                <div className="min-w-0">
                  <p className="font-bold text-gray-800 break-words">
                    {agendamento.solicitacao.animal.nome}
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    {agendamento.solicitacao.animal.especie === "CAO"
                      ? "Cachorro"
                      : agendamento.solicitacao.animal.especie === "GATO"
                        ? "Gato"
                        : "Outro"}
                  </p>
                </div>
              </div>
            </section>

            {agendamento.status === "CANCELADO" && (
              <section className="bg-white border border-red-100 rounded-2xl shadow-sm p-5 sm:p-6">
                <h3 className="flex items-center gap-2 text-lg font-bold text-red-700 mb-4">
                  <FiXCircle />
                  Informações do cancelamento
                </h3>

                {agendamento.canceladoEm && (
                  <p className="text-sm text-gray-600 mb-4">
                    Cancelado em{" "}
                    {formatarData(agendamento.canceladoEm)} às{" "}
                    {formatarHora(agendamento.canceladoEm)}
                  </p>
                )}

                <div className="bg-red-50 rounded-xl p-4">
                  <p className="text-xs font-semibold text-red-700 mb-1">
                    Motivo do cancelamento
                  </p>

                  <p className="text-sm text-red-700 break-words">
                    {agendamento.motivoCancelamento ||
                      "Motivo não informado."}
                  </p>
                </div>
              </section>
            )}

            <section className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 sm:p-6">
              <h3 className="text-lg font-bold text-gray-800 mb-2">
                Solicitação vinculada
              </h3>

              <p className="text-sm text-gray-500 mb-5">
                Consulte a solicitação original e acompanhe seu histórico.
              </p>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/solicitacoes/${agendamento.solicitacao.id}`
                  )
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#05ABAD] hover:bg-[#026B6D] text-white px-5 py-3 rounded-xl font-semibold transition cursor-pointer"
              >
                <FiClipboard />
                Ver solicitação
              </button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}