
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowLeft,
  FiSearch,
  FiHeart,
  FiLogOut,
  FiEye,
  FiX,
  FiMapPin,
  FiCalendar,
  FiUser,
  FiFileText,
  FiRefreshCw,
  FiMessageSquare,
  FiAlertCircle,
} from "react-icons/fi";

import { getSession, logout } from "../services/auth";

import {
  listarOcorrenciasAdmin,
  consultarOcorrenciaAdmin,
  alterarStatusOcorrenciaAdmin,
  adicionarAtualizacaoOcorrenciaAdmin,
  type OcorrenciaAdmin,
  type DetalheOcorrenciaAdmin,
  type StatusOcorrencia,
} from "../services/adminOccurrences";

const STATUS: { valor: StatusOcorrencia; nome: string }[] = [
  { valor: "PENDENTE", nome: "Pendente" },
  { valor: "EM_ANALISE", nome: "Em análise" },
  { valor: "EM_ATENDIMENTO", nome: "Em atendimento" },
  { valor: "EM_ACOMPANHAMENTO", nome: "Em acompanhamento" },
  { valor: "RESOLVIDA", nome: "Resolvida" },
  { valor: "RECUSADA", nome: "Recusada" },
  { valor: "CANCELADA", nome: "Cancelada" },
];

function nomeStatus(status: StatusOcorrencia) {
  return STATUS.find((item) => item.valor === status)?.nome ?? status;
}

function classeStatus(status: StatusOcorrencia) {
  const classes: Record<StatusOcorrencia, string> = {
    PENDENTE: "bg-yellow-100 text-yellow-800",
    EM_ANALISE: "bg-blue-100 text-blue-800",
    EM_ATENDIMENTO: "bg-indigo-100 text-indigo-800",
    EM_ACOMPANHAMENTO: "bg-purple-100 text-purple-800",
    RESOLVIDA: "bg-green-100 text-green-800",
    RECUSADA: "bg-red-100 text-red-800",
    CANCELADA: "bg-gray-100 text-gray-700",
  };

  return classes[status];
}

function formatarData(data?: string | null) {
  if (!data) return "Não informado";

  const dataObj = new Date(data);

  if (Number.isNaN(dataObj.getTime())) return "Não informado";

  return dataObj.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatarDataHora(data?: string | null) {
  if (!data) return "Não informado";

  const dataObj = new Date(data);

  if (Number.isNaN(dataObj.getTime())) return "Não informado";

  return dataObj.toLocaleString("pt-BR");
}

function ItemDetalhe({
  titulo,
  valor,
}: {
  titulo: string;
  valor?: string | null;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
        {titulo}
      </p>
      <p className="text-sm text-gray-700 mt-1 break-words">
        {valor || "Não informado"}
      </p>
    </div>
  );
}

export default function AdminOccurrences() {
  const navigate = useNavigate();

  const [ocorrencias, setOcorrencias] = useState<OcorrenciaAdmin[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [filtroStatus, setFiltroStatus] = useState<StatusOcorrencia | "">("");

  const [pagina, setPagina] = useState(1);
  const [total, setTotal] = useState(0);
  const limite = 10;

  const [ocorrenciaSelecionada, setOcorrenciaSelecionada] =
    useState<DetalheOcorrenciaAdmin | null>(null);

  const [carregandoDetalhes, setCarregandoDetalhes] = useState(false);
  const [novoStatus, setNovoStatus] = useState<StatusOcorrencia>("PENDENTE");
  const [observacaoStatus, setObservacaoStatus] = useState("");
  const [novaAtualizacao, setNovaAtualizacao] = useState("");

  const [salvandoStatus, setSalvandoStatus] = useState(false);
  const [salvandoAtualizacao, setSalvandoAtualizacao] = useState(false);
  const [mensagemModal, setMensagemModal] = useState("");
  const [erroModal, setErroModal] = useState("");

  const totalPaginas = Math.max(1, Math.ceil(total / limite));

  useEffect(() => {
    async function verificarAcesso() {
      const session = await getSession();

      if (!session || session.user.papel !== "ADMIN") {
        await logout();
        navigate("/login");
      }
    }

    verificarAcesso();
  }, [navigate]);

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      setBuscaAplicada(busca.trim());
      setPagina(1);
    }, 350);

    return () => window.clearTimeout(temporizador);
  }, [busca]);

  const carregarOcorrencias = useCallback(async () => {
    try {
      setCarregando(true);
      setErro("");

      const resposta = await listarOcorrenciasAdmin({
        page: pagina,
        limit: limite,
        search: buscaAplicada || undefined,
        status: filtroStatus,
      });

      setOcorrencias(resposta.data);
      setTotal(resposta.total);
    } catch (error: any) {
      console.error("Erro ao carregar ocorrências:", error);

      setErro(
        error.response?.data?.message ||
          "Não foi possível carregar as ocorrências. Tente novamente.",
      );
    } finally {
      setCarregando(false);
    }
  }, [pagina, buscaAplicada, filtroStatus]);

  useEffect(() => {
    carregarOcorrencias();
  }, [carregarOcorrencias]);

  async function abrirDetalhes(id: string) {
    try {
      setCarregandoDetalhes(true);
      setOcorrenciaSelecionada(null);
      setMensagemModal("");
      setErroModal("");
      setObservacaoStatus("");
      setNovaAtualizacao("");

      const resposta = await consultarOcorrenciaAdmin(id);

      setOcorrenciaSelecionada(resposta);
      setNovoStatus(resposta.status);
    } catch (error: any) {
      console.error("Erro ao consultar ocorrência:", error);

      setErro(
        error.response?.data?.message ||
          "Não foi possível consultar os detalhes da ocorrência.",
      );
    } finally {
      setCarregandoDetalhes(false);
    }
  }

  async function atualizarStatus() {
    if (!ocorrenciaSelecionada) return;

    if (novoStatus === ocorrenciaSelecionada.status) {
      setErroModal("Selecione um status diferente do atual.");
      return;
    }

    if (novoStatus === "RESOLVIDA" && !observacaoStatus.trim()) {
      setErroModal("Informe a conclusão antes de resolver a ocorrência.");
      return;
    }

    try {
      setSalvandoStatus(true);
      setErroModal("");
      setMensagemModal("");

      await alterarStatusOcorrenciaAdmin(ocorrenciaSelecionada.id, {
        status: novoStatus,
        observacao: observacaoStatus.trim() || undefined,
      });

      const atualizada = await consultarOcorrenciaAdmin(
        ocorrenciaSelecionada.id,
      );

      setOcorrenciaSelecionada(atualizada);
      setNovoStatus(atualizada.status);
      setObservacaoStatus("");
      setMensagemModal("Status atualizado com sucesso!");

      await carregarOcorrencias();
    } catch (error: any) {
      console.error("Erro ao alterar status:", error);

      setErroModal(
        error.response?.data?.message ||
          "Não foi possível alterar o status da ocorrência.",
      );
    } finally {
      setSalvandoStatus(false);
    }
  }

  async function registrarAtualizacao() {
    if (!ocorrenciaSelecionada) return;

    if (!novaAtualizacao.trim()) {
      setErroModal("Digite uma observação antes de registrar.");
      return;
    }

    try {
      setSalvandoAtualizacao(true);
      setErroModal("");
      setMensagemModal("");

      await adicionarAtualizacaoOcorrenciaAdmin(ocorrenciaSelecionada.id, {
        observacao: novaAtualizacao.trim(),
      });

      const atualizada = await consultarOcorrenciaAdmin(
        ocorrenciaSelecionada.id,
      );

      setOcorrenciaSelecionada(atualizada);
      setNovaAtualizacao("");
      setMensagemModal("Atualização registrada com sucesso!");
    } catch (error: any) {
      console.error("Erro ao registrar atualização:", error);

      setErroModal(
        error.response?.data?.message ||
          "Não foi possível registrar a atualização.",
      );
    } finally {
      setSalvandoAtualizacao(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  return (
    <div className="min-h-screen bg-[#F5F8F8]">
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <FiHeart className="text-[#026B6D] text-xl" />
              <h1 className="text-xl font-bold text-[#026B6D]">
                Núcleo de Zoonoses
              </h1>
            </div>

            <p className="text-xs text-gray-500 ml-7">
              Prefeitura de Cajazeiras
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 text-gray-500 hover:text-red-500 transition text-sm font-medium cursor-pointer"
          >
            <FiLogOut />
            <span>Sair</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 py-8">
        <Link
          to="/admin"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#026B6D] transition mb-6"
        >
          <FiArrowLeft />
          Voltar ao painel
        </Link>

        <section className="mb-8">
          <p className="text-sm text-[#05ABAD] font-semibold mb-1">
            Área administrativa
          </p>

          <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
            Gerenciamento de ocorrências
          </h2>

          <p className="text-gray-500 mt-2">
            Consulte, analise e acompanhe as ocorrências registradas pelos
            cidadãos.
          </p>
        </section>

        <section className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Pesquisar por protocolo ou endereço..."
                className="w-full pl-11 pr-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#05ABAD] focus:ring-2 focus:ring-[#05ABAD]/10"
              />
            </div>

            <select
              value={filtroStatus}
              onChange={(e) => {
                setFiltroStatus(e.target.value as StatusOcorrencia | "");
                setPagina(1);
              }}
              className="md:w-64 px-4 py-3 border border-gray-200 rounded-xl text-sm text-gray-600 outline-none focus:border-[#05ABAD] bg-white"
            >
              <option value="">Todos os status</option>

              {STATUS.map((item) => (
                <option key={item.valor} value={item.valor}>
                  {item.nome}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-5 border-b border-gray-100">
            <div>
              <h3 className="font-bold text-gray-800">
                Ocorrências registradas
              </h3>

              <p className="text-sm text-gray-500 mt-1">
                {total} ocorrência(s) encontrada(s)
              </p>
            </div>

            <button
              type="button"
              onClick={carregarOcorrencias}
              disabled={carregando}
              className="flex items-center gap-2 text-sm font-semibold text-[#026B6D] hover:text-[#05ABAD] disabled:opacity-50"
            >
              <FiRefreshCw className={carregando ? "animate-spin" : ""} />
              Atualizar
            </button>
          </div>

          {erro && (
            <div className="m-5 p-4 rounded-xl bg-red-50 text-red-700 text-sm flex items-start gap-2">
              <FiAlertCircle className="mt-0.5 shrink-0" />
              <span>{erro}</span>
            </div>
          )}

          {carregando ? (
            <div className="py-16 text-center text-gray-500 text-sm">
              Carregando ocorrências...
            </div>
          ) : ocorrencias.length === 0 ? (
            <div className="py-16 text-center px-5">
              <FiFileText className="mx-auto text-4xl text-gray-300 mb-3" />

              <h4 className="font-semibold text-gray-700">
                Nenhuma ocorrência encontrada
              </h4>

              <p className="text-sm text-gray-400 mt-1">
                Tente alterar os filtros ou realizar outra pesquisa.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {ocorrencias.map((ocorrencia) => (
                <div
                  key={ocorrencia.id}
                  className="p-5 hover:bg-gray-50/70 transition"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-sm font-bold text-[#026B6D]">
                          {ocorrencia.protocolo}
                        </span>

                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${classeStatus(
                            ocorrencia.status,
                          )}`}
                        >
                          {nomeStatus(ocorrencia.status)}
                        </span>
                      </div>

                      <h4 className="font-semibold text-gray-800">
                        {ocorrencia.tipo?.nome || "Tipo não informado"}
                      </h4>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-2 mt-3 text-sm text-gray-500">
                        <span className="flex items-center gap-2">
                          <FiUser className="shrink-0" />
                          {ocorrencia.tutor?.usuario?.nome ||
                            "Tutor não informado"}
                        </span>

                        <span className="flex items-center gap-2">
                          <FiMapPin className="shrink-0" />
                          <span className="break-words">
                            {ocorrencia.endereco}
                          </span>
                        </span>

                        <span className="flex items-center gap-2">
                          <FiCalendar className="shrink-0" />
                          {formatarData(ocorrencia.dataOcorrencia)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => abrirDetalhes(ocorrencia.id)}
                      className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#E2F7F7] text-[#026B6D] font-semibold text-sm hover:bg-[#CFF0F0] transition"
                    >
                      <FiEye />
                      Ver detalhes
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!carregando && total > 0 && (
            <div className="px-5 py-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-sm text-gray-500">
                Página {pagina} de {totalPaginas}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={pagina <= 1}
                  onClick={() => setPagina((atual) => atual - 1)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Anterior
                </button>

                <button
                  type="button"
                  disabled={pagina >= totalPaginas}
                  onClick={() => setPagina((atual) => atual + 1)}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Próxima
                </button>
              </div>
            </div>
          )}
        </section>

        <footer className="text-center text-xs text-gray-400 mt-10 pb-4">
          Sistema de Gestão do Núcleo de Zoonoses — Prefeitura de Cajazeiras
        </footer>
      </main>

      {(carregandoDetalhes || ocorrenciaSelecionada) && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl shadow-xl">
            <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-800">
                  Detalhes da ocorrência
                </h3>

                {ocorrenciaSelecionada && (
                  <p className="text-xs text-gray-500 mt-1">
                    Protocolo: {ocorrenciaSelecionada.protocolo}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => setOcorrenciaSelecionada(null)}
                className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Fechar detalhes"
              >
                <FiX size={20} />
              </button>
            </div>

            {carregandoDetalhes ? (
              <div className="py-20 text-center text-gray-500">
                Carregando detalhes...
              </div>
            ) : ocorrenciaSelecionada && (
              <div className="p-5 space-y-7">
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h4 className="font-bold text-gray-800">
                      Informações gerais
                    </h4>

                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${classeStatus(
                        ocorrenciaSelecionada.status,
                      )}`}
                    >
                      {nomeStatus(ocorrenciaSelecionada.status)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 bg-gray-50 rounded-xl p-4">
                    <ItemDetalhe
                      titulo="Tipo de ocorrência"
                      valor={ocorrenciaSelecionada.tipo?.nome}
                    />

                    <ItemDetalhe
                      titulo="Protocolo"
                      valor={ocorrenciaSelecionada.protocolo}
                    />

                    <ItemDetalhe
                      titulo="Data da ocorrência"
                      valor={formatarData(
                        ocorrenciaSelecionada.dataOcorrencia,
                      )}
                    />

                    <ItemDetalhe
                      titulo="Data do registro"
                      valor={formatarDataHora(
                        ocorrenciaSelecionada.createdAt,
                      )}
                    />

                    <ItemDetalhe
                      titulo="Endereço"
                      valor={ocorrenciaSelecionada.endereco}
                    />

                    <ItemDetalhe
                      titulo="Local de referência"
                      valor={ocorrenciaSelecionada.localReferencia}
                    />
                  </div>
                </section>

                <section>
                  <h4 className="font-bold text-gray-800 mb-3">
                    Descrição da ocorrência
                  </h4>

                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">
                      {ocorrenciaSelecionada.descricao}
                    </p>

                    {ocorrenciaSelecionada.informacoesAdicionais && (
                      <div className="mt-4 pt-4 border-t border-gray-200">
                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
                          Informações adicionais
                        </p>

                        <p className="text-sm text-gray-700 whitespace-pre-wrap">
                          {ocorrenciaSelecionada.informacoesAdicionais}
                        </p>
                      </div>
                    )}

                    {ocorrenciaSelecionada.anexoUrl && (
                      <a
                        href={ocorrenciaSelecionada.anexoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 mt-4 text-sm font-semibold text-[#026B6D] hover:underline"
                      >
                        <FiFileText />
                        Visualizar anexo
                      </a>
                    )}
                  </div>
                </section>

                <section>
                  <h4 className="font-bold text-gray-800 mb-3">
                    Dados do tutor
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 bg-gray-50 rounded-xl p-4">
                    <ItemDetalhe
                      titulo="Nome"
                      valor={ocorrenciaSelecionada.tutor?.usuario?.nome}
                    />

                    <ItemDetalhe
                      titulo="E-mail"
                      valor={ocorrenciaSelecionada.tutor?.usuario?.email}
                    />

                    <ItemDetalhe
                      titulo="Telefone"
                      valor={ocorrenciaSelecionada.tutor?.telefone}
                    />
                  </div>
                </section>

                <section>
                  <h4 className="font-bold text-gray-800 mb-3">
                    Animal relacionado
                  </h4>

                  {ocorrenciaSelecionada.animal ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 bg-gray-50 rounded-xl p-4">
                      <ItemDetalhe
                        titulo="Nome"
                        valor={ocorrenciaSelecionada.animal.nome}
                      />

                      <ItemDetalhe
                        titulo="Espécie"
                        valor={ocorrenciaSelecionada.animal.especie}
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 bg-gray-50 rounded-xl p-4">
                      Nenhum animal específico foi vinculado a esta ocorrência.
                    </p>
                  )}
                </section>

                {ocorrenciaSelecionada.conclusao && (
                  <section>
                    <h4 className="font-bold text-gray-800 mb-3">
                      Conclusão
                    </h4>

                    <div className="bg-green-50 border border-green-100 rounded-xl p-4">
                      <p className="text-sm text-green-800 whitespace-pre-wrap">
                        {ocorrenciaSelecionada.conclusao}
                      </p>

                      <p className="text-xs text-green-700 mt-3">
                        Resolvida em:{" "}
                        {formatarDataHora(ocorrenciaSelecionada.resolvidaEm)}
                      </p>
                    </div>
                  </section>
                )}

                <section>
                  <h4 className="font-bold text-gray-800 mb-3">
                    Alterar status
                  </h4>

                  <div className="border border-gray-100 rounded-xl p-4 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Novo status
                      </label>

                      <select
                        value={novoStatus}
                        onChange={(e) =>
                          setNovoStatus(e.target.value as StatusOcorrencia)
                        }
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#05ABAD] bg-white"
                      >
                        {STATUS.map((item) => (
                          <option key={item.valor} value={item.valor}>
                            {item.nome}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Observação ou conclusão
                      </label>

                      <textarea
                        value={observacaoStatus}
                        onChange={(e) =>
                          setObservacaoStatus(e.target.value)
                        }
                        maxLength={2000}
                        rows={3}
                        placeholder={
                          novoStatus === "RESOLVIDA"
                            ? "Descreva como a ocorrência foi resolvida..."
                            : "Adicione uma observação sobre a mudança de status (opcional)..."
                        }
                        className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#05ABAD] resize-y"
                      />

                      <p className="text-xs text-gray-400 text-right mt-1">
                        {observacaoStatus.length}/2000 caracteres
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={atualizarStatus}
                      disabled={salvandoStatus}
                      className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#026B6D] text-white text-sm font-semibold hover:bg-[#015557] transition disabled:opacity-50"
                    >
                      {salvandoStatus ? "Salvando..." : "Salvar alteração"}
                    </button>
                  </div>
                </section>

                <section>
                  <h4 className="font-bold text-gray-800 mb-3 flex items-center gap-2">
                    <FiMessageSquare />
                    Registrar atualização
                  </h4>

                  <div className="border border-gray-100 rounded-xl p-4 space-y-3">
                    <textarea
                      value={novaAtualizacao}
                      onChange={(e) => setNovaAtualizacao(e.target.value)}
                      maxLength={2000}
                      rows={3}
                      placeholder="Registre uma informação ou atualização sobre esta ocorrência..."
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm outline-none focus:border-[#05ABAD] resize-y"
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs text-gray-400">
                        {novaAtualizacao.length}/2000 caracteres
                      </span>

                      <button
                        type="button"
                        onClick={registrarAtualizacao}
                        disabled={salvandoAtualizacao}
                        className="px-5 py-3 rounded-xl bg-[#E2F7F7] text-[#026B6D] text-sm font-semibold hover:bg-[#CFF0F0] transition disabled:opacity-50"
                      >
                        {salvandoAtualizacao
                          ? "Registrando..."
                          : "Registrar atualização"}
                      </button>
                    </div>
                  </div>
                </section>

                {mensagemModal && (
                  <div className="p-3 rounded-xl bg-green-50 text-green-700 text-sm">
                    {mensagemModal}
                  </div>
                )}

                {erroModal && (
                  <div className="p-3 rounded-xl bg-red-50 text-red-700 text-sm flex items-start gap-2">
                    <FiAlertCircle className="mt-0.5 shrink-0" />
                    {erroModal}
                  </div>
                )}

                <section>
                  <h4 className="font-bold text-gray-800 mb-4">
                    Histórico da ocorrência
                  </h4>

                  {!ocorrenciaSelecionada.historicos ||
                  ocorrenciaSelecionada.historicos.length === 0 ? (
                    <p className="text-sm text-gray-500 bg-gray-50 rounded-xl p-4">
                      Ainda não existem registros no histórico.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {ocorrenciaSelecionada.historicos.map((historico) => (
                        <div
                          key={historico.id}
                          className="relative pl-5 border-l-2 border-[#BCE7E7] pb-2"
                        >
                          <div className="absolute w-3 h-3 bg-[#05ABAD] rounded-full -left-[7px] top-1" />

                          <p className="text-xs text-gray-400">
                            {formatarDataHora(historico.createdAt)}
                          </p>

                          <p className="text-sm font-semibold text-gray-800 mt-1">
                            {historico.statusAnterior
                              ? `${nomeStatus(
                                  historico.statusAnterior,
                                )} → ${nomeStatus(historico.statusNovo)}`
                              : `Status inicial: ${nomeStatus(
                                  historico.statusNovo,
                                )}`}
                          </p>

                          {historico.observacao && (
                            <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap">
                              {historico.observacao}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
