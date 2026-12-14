
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiArrowLeft,
  FiClipboard,
  FiCalendar,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiLoader,
  FiPlus,
  FiCopy,
  FiCheck,
  FiMapPin,
} from "react-icons/fi";

import { listarMinhasOcorrencias } from "../services/occurrences";

import type {
  Ocorrencia,
  StatusOcorrencia,
} from "../services/occurrences";

const statusConfig: Record<
  StatusOcorrencia,
  { label: string; className: string; icon: typeof FiClock }
> = {
  PENDENTE: {
    label: "Pendente",
    className: "bg-yellow-50 text-yellow-700",
    icon: FiClock,
  },
  EM_ANALISE: {
    label: "Em análise",
    className: "bg-blue-50 text-blue-700",
    icon: FiAlertCircle,
  },
  EM_ATENDIMENTO: {
    label: "Em atendimento",
    className: "bg-purple-50 text-purple-700",
    icon: FiLoader,
  },
  EM_ACOMPANHAMENTO: {
    label: "Em acompanhamento",
    className: "bg-indigo-50 text-indigo-700",
    icon: FiAlertCircle,
  },
  RESOLVIDA: {
    label: "Resolvida",
    className: "bg-green-50 text-green-700",
    icon: FiCheckCircle,
  },
  RECUSADA: {
    label: "Recusada",
    className: "bg-red-50 text-red-700",
    icon: FiXCircle,
  },
  CANCELADA: {
    label: "Cancelada",
    className: "bg-gray-100 text-gray-600",
    icon: FiXCircle,
  },
};

function formatarData(data: string) {
  return new Date(data).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export default function MyOccurrences() {
  const navigate = useNavigate();

  const [ocorrencias, setOcorrencias] = useState<Ocorrencia[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [protocoloCopiado, setProtocoloCopiado] = useState<string | null>(null);

  async function copiarProtocolo(protocolo: string | null) {
    if (!protocolo) return;

    try {
      await navigator.clipboard.writeText(protocolo);

      setProtocoloCopiado(protocolo);

      window.setTimeout(() => {
        setProtocoloCopiado((atual) =>
          atual === protocolo ? null : atual
        );
      }, 2000);
    } catch (error) {
      console.error("Erro ao copiar protocolo:", error);
    }
  }

  useEffect(() => {
    async function carregarOcorrencias() {
      try {
        setErro("");

        const resposta = await listarMinhasOcorrencias();

        setOcorrencias(resposta);
      } catch (error: any) {
        console.error("Erro ao carregar ocorrências:", error);

        setErro(
          error.response?.data?.message ||
            "Não foi possível carregar suas ocorrências."
        );
      } finally {
        setCarregando(false);
      }
    }

    carregarOcorrencias();
  }, []);

  return (
    <div className="min-h-screen bg-[#F5F8F8]">
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-5xl mx-auto px-5 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-[#026B6D]">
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

      <main className="max-w-5xl mx-auto px-5 py-8 md:py-12">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <p className="text-sm text-gray-500 mb-1">
              Área do cidadão
            </p>

            <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
              Minhas ocorrências
            </h2>

            <p className="text-gray-500 mt-2">
              Acompanhe as ocorrências que você registrou.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/ocorrencias/nova")}
            className="inline-flex items-center justify-center gap-2 bg-[#05ABAD] hover:bg-[#026B6D] text-white px-5 py-3 rounded-xl font-semibold transition cursor-pointer"
          >
            <FiPlus />
            Nova ocorrência
          </button>
        </div>

        {carregando ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#026B6D]">
            <FiLoader className="animate-spin text-4xl mb-3" />
            <p className="font-medium">
              Carregando ocorrências...
            </p>
          </div>
        ) : erro ? (
          <section className="bg-white rounded-2xl border border-red-100 p-8 text-center">
            <FiAlertCircle className="text-red-500 text-4xl mx-auto mb-4" />

            <h3 className="font-bold text-gray-800">
              Não foi possível carregar os dados
            </h3>

            <p className="text-sm text-gray-500 mt-2">
              {erro}
            </p>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 bg-[#05ABAD] hover:bg-[#026B6D] text-white px-5 py-2.5 rounded-xl font-semibold transition cursor-pointer"
            >
              Tentar novamente
            </button>
          </section>
        ) : ocorrencias.length === 0 ? (
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
            <FiClipboard className="text-[#05ABAD] text-5xl mx-auto mb-4" />

            <h3 className="text-lg font-bold text-gray-800">
              Você ainda não possui ocorrências
            </h3>

            <p className="text-sm text-gray-500 mt-2 mb-6">
              Quando você registrar uma ocorrência, ela aparecerá nesta página.
            </p>

            <button
              type="button"
              onClick={() => navigate("/ocorrencias/nova")}
              className="bg-[#05ABAD] hover:bg-[#026B6D] text-white px-6 py-3 rounded-xl font-semibold transition cursor-pointer"
            >
              Registrar ocorrência
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>
                {ocorrencias.length}{" "}
                {ocorrencias.length === 1
                  ? "ocorrência encontrada"
                  : "ocorrências encontradas"}
              </span>
            </div>

            {ocorrencias.map((ocorrencia) => {
              const config = statusConfig[ocorrencia.status];
              const StatusIcon = config.icon;
              const copiado =
                protocoloCopiado === ocorrencia.protocolo;

              return (
                <article
                  key={ocorrencia.id}
                  className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 md:p-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-gray-800 text-lg">
                        {ocorrencia.tipo.nome}
                      </h3>

                      {ocorrencia.animal && (
                        <p className="text-sm text-gray-500 mt-1">
                          Animal:{" "}
                          <span className="font-semibold text-gray-700">
                            {ocorrencia.animal.nome}
                          </span>
                        </p>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-2 w-fit px-3 py-2 rounded-full text-xs font-semibold ${config.className}`}
                    >
                      <StatusIcon />
                      {config.label}
                    </span>
                  </div>

                  <div className="flex flex-col gap-3 mt-5 pt-4 border-t border-gray-100">
                    <p className="flex items-center gap-2 text-sm text-gray-500">
                      <FiCalendar className="text-[#05ABAD]" />
                      Registrada em {formatarData(ocorrencia.createdAt)}
                    </p>

                    <p className="flex items-center gap-2 text-sm text-gray-500">
                      <FiCalendar className="text-[#05ABAD]" />
                      Data da ocorrência: {formatarData(ocorrencia.dataOcorrencia)}
                    </p>

                    <p className="flex items-start gap-2 text-sm text-gray-500">
                      <FiMapPin className="text-[#05ABAD] mt-0.5" />
                      {ocorrencia.endereco}
                    </p>

                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span>
                        Protocolo: {ocorrencia.protocolo || "Não disponível"}
                      </span>

                      <button
                        type="button"
                        onClick={() => copiarProtocolo(ocorrencia.protocolo)}
                        disabled={!ocorrencia.protocolo}
                        title={
                          copiado
                            ? "Protocolo copiado!"
                            : "Copiar protocolo"
                        }
                        aria-label={
                          copiado
                            ? "Protocolo copiado!"
                            : "Copiar protocolo"
                        }
                        className="inline-flex items-center justify-center w-7 h-7 rounded-md text-[#05ABAD] hover:bg-[#E2F7F7] hover:text-[#026B6D] disabled:text-gray-300 disabled:cursor-not-allowed transition cursor-pointer"
                      >
                        {copiado ? (
                          <FiCheck className="text-base" />
                        ) : (
                          <FiCopy className="text-base" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 bg-[#F5F8F8] rounded-xl p-4">
                    <p className="text-xs font-semibold text-gray-600 mb-1">
                      Descrição
                    </p>

                    <p className="text-sm text-gray-600 whitespace-pre-line">
                      {ocorrencia.descricao}
                    </p>
                  </div>

                  {ocorrencia.informacoesAdicionais && (
                    <div className="mt-3 bg-blue-50 rounded-xl p-4">
                      <p className="text-xs font-semibold text-blue-700 mb-1">
                        Informações adicionais
                      </p>

                      <p className="text-sm text-blue-700 whitespace-pre-line">
                        {ocorrencia.informacoesAdicionais}
                      </p>
                    </div>
                  )}

                  {ocorrencia.conclusao && (
                    <div className="mt-3 bg-green-50 rounded-xl p-4">
                      <p className="text-xs font-semibold text-green-700 mb-1">
                        Conclusão da ocorrência
                      </p>

                      <p className="text-sm text-green-700">
                        {ocorrencia.conclusao}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
