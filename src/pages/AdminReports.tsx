import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
    FiArrowLeft,
    FiUsers,
    FiHeart,
    FiClipboard,
    FiAlertCircle,
    FiCalendar,
    FiBell,
    FiBarChart2,
    FiFilter,
    FiRefreshCw,
    FiLoader,
} from "react-icons/fi";

import { getSession } from "../services/auth";

import {
    buscarResumoRelatorios,
    type ResumoRelatorios,
    type ItemIndicador,
    type FiltroRelatorios,
} from "../services/reports";

type Categoria =
    | "geral"
    | "tutores"
    | "animais"
    | "solicitacoes"
    | "ocorrencias"
    | "atendimentos"
    | "campanhas";

const CATEGORIAS: {
    valor: Categoria;
    nome: string;
}[] = [
    { valor: "geral", nome: "Visão geral" },
    { valor: "tutores", nome: "Tutores" },
    { valor: "animais", nome: "Animais" },
    { valor: "solicitacoes", nome: "Solicitações" },
    { valor: "ocorrencias", nome: "Ocorrências" },
    { valor: "atendimentos", nome: "Agendamentos" },
    { valor: "campanhas", nome: "Campanhas" },
];

const LABELS: Record<string, string> = {
    CAO: "Cães",
    GATO: "Gatos",
    OUTRA: "Outras espécies",

    MACHO: "Machos",
    FEMEA: "Fêmeas",
    NAO_INFORMADO: "Não informado",

    PENDENTE: "Pendente",
    EM_ANALISE: "Em análise",
    APROVADA: "Aprovada",
    RECUSADA: "Recusada",
    AGENDADA: "Agendada",
    CONCLUIDA: "Concluída",
    CANCELADA: "Cancelada",

    EM_ATENDIMENTO: "Em atendimento",
    EM_ACOMPANHAMENTO: "Em acompanhamento",
    RESOLVIDA: "Resolvida",

    AGENDADO: "Agendado",
    CONFIRMADO: "Confirmado",
    REALIZADO: "Realizado",
    CANCELADO: "Cancelado",
    NAO_COMPARECEU: "Não compareceu",

    ATIVA: "Ativa",
    ENCERRADA: "Encerrada",
    RASCUNHO: "Rascunho",
};

const ESPECIES = [
    "CAO",
    "GATO",
    "OUTRA",
];

const SEXOS = [
    "MACHO",
    "FEMEA",
    "NAO_INFORMADO",
];

const STATUS_SOLICITACOES = [
    "PENDENTE",
    "EM_ANALISE",
    "APROVADA",
    "RECUSADA",
    "AGENDADA",
    "CONCLUIDA",
    "CANCELADA",
];

const STATUS_OCORRENCIAS = [
    "PENDENTE",
    "EM_ANALISE",
    "EM_ATENDIMENTO",
    "EM_ACOMPANHAMENTO",
    "RESOLVIDA",
    "RECUSADA",
    "CANCELADA",
];

const STATUS_AGENDAMENTOS = [
    "AGENDADO",
    "CONFIRMADO",
    "REALIZADO",
    "CANCELADO",
    "NAO_COMPARECEU",
];

const STATUS_CAMPANHAS = [
    "ATIVA",
    "ENCERRADA",
    "RASCUNHO",
];

const CORES: Record<string, string> = {
    CAO: "bg-teal-600",
    GATO: "bg-blue-500",
    OUTRA: "bg-violet-500",

    MACHO: "bg-blue-500",
    FEMEA: "bg-violet-500",
    NAO_INFORMADO: "bg-gray-400",

    PENDENTE: "bg-amber-500",
    EM_ANALISE: "bg-blue-500",
    APROVADA: "bg-emerald-500",
    RECUSADA: "bg-red-500",
    AGENDADA: "bg-teal-500",
    CONCLUIDA: "bg-emerald-600",
    CANCELADA: "bg-red-400",

    EM_ATENDIMENTO: "bg-blue-600",
    EM_ACOMPANHAMENTO: "bg-violet-500",
    RESOLVIDA: "bg-emerald-600",

    AGENDADO: "bg-blue-500",
    CONFIRMADO: "bg-teal-500",
    REALIZADO: "bg-emerald-600",
    CANCELADO: "bg-red-500",
    NAO_COMPARECEU: "bg-amber-500",

    ATIVA: "bg-emerald-500",
    ENCERRADA: "bg-gray-500",
    RASCUNHO: "bg-amber-500",
};

function formatarNumero(valor: number) {
    return valor.toLocaleString("pt-BR");
}

function formatarData(valor: string) {
    const [ano, mes, dia] = valor.split("-");

    return `${dia}/${mes}/${ano}`;
}

function formatarNome(nome: string) {
    if (/^\d{4}-\d{2}$/.test(nome)) {
        const [ano, mes] = nome.split("-");

        return `${mes}/${ano}`;
    }

    return LABELS[nome] ?? nome;
}

function completarIndicadores(
    itens: ItemIndicador[],
    valores: string[],
): ItemIndicador[] {
    return valores.map((nome) => ({
        nome,
        total:
            itens.find((item) => item.nome === nome)
                ?.total ?? 0,
    }));
}

interface CardTotalProps {
    titulo: string;
    total: number;
    icon: typeof FiUsers;
    selecionado?: boolean;
    onClick: () => void;
}

function CardTotal({
    titulo,
    total,
    icon: Icon,
    selecionado,
    onClick,
}: CardTotalProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-pressed={selecionado ?? false}
            className={`w-full min-w-0 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-teal-400 hover:shadow-md sm:p-5 ${
                selecionado
                    ? "border-teal-500 ring-2 ring-teal-100"
                    : "border-gray-100"
            }`}
        >
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Icon size={22} aria-hidden="true" />
            </div>

            <p className="break-words text-sm font-medium text-gray-500">
                {titulo}
            </p>

            <p className="mt-1 break-words text-2xl font-bold text-gray-900 sm:text-3xl">
                {formatarNumero(total)}
            </p>
        </button>
    );
}

interface GraficoBarrasProps {
    titulo: string;
    itens: ItemIndicador[];
    descricao?: string;
}

function GraficoBarras({
    titulo,
    itens,
    descricao,
}: GraficoBarrasProps) {
    const [filtro, setFiltro] = useState("");

    const total = itens.reduce(
        (soma, item) => soma + item.total,
        0,
    );

    const itensVisiveis = filtro
        ? itens.filter((item) => item.nome === filtro)
        : itens;

    return (
        <section className="min-w-0 self-start rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                    <h3 className="break-words text-lg font-semibold text-gray-800">
                        {titulo}
                    </h3>

                    {descricao && (
                        <p className="mt-1 text-sm text-gray-500">
                            {descricao}
                        </p>
                    )}
                </div>

                {itens.length > 1 && (
                    <select
                        aria-label={`Filtrar ${titulo}`}
                        value={filtro}
                        onChange={(event) =>
                            setFiltro(event.target.value)
                        }
                        className="w-full min-w-0 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 outline-none focus:border-teal-500 sm:w-auto sm:max-w-48"
                    >
                        <option value="">Todos</option>

                        {itens.map((item) => (
                            <option
                                key={item.nome}
                                value={item.nome}
                            >
                                {formatarNome(item.nome)}
                            </option>
                        ))}
                    </select>
                )}
            </div>

            {total === 0 && (
                <p className="mb-4 rounded-lg bg-gray-50 p-3 text-sm text-gray-500">
                    Nenhum registro encontrado neste período.
                </p>
            )}

            {itensVisiveis.length === 0 ? (
                <p className="py-5 text-center text-sm text-gray-500">
                    Nenhum dado disponível para exibição.
                </p>
            ) : (
                <div className="space-y-4">
                    {itensVisiveis.map((item) => {
                        const largura =
                            total > 0
                                ? (item.total / total) * 100
                                : 0;

                        const percentual =
                            total > 0
                                ? (item.total / total) * 100
                                : 0;

                        return (
                            <div key={item.nome}>
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="min-w-0 break-words font-medium text-gray-700">
                                        {formatarNome(item.nome)}
                                    </span>

                                    <span className="shrink-0 text-gray-500">
                                        <strong className="text-gray-800">
                                            {formatarNumero(
                                                item.total,
                                            )}
                                        </strong>

                                        {" · "}

                                        {percentual.toLocaleString(
                                            "pt-BR",
                                            {
                                                maximumFractionDigits: 1,
                                            },
                                        )}
                                        %
                                    </span>
                                </div>

                                <div
                                    className="h-3 overflow-hidden rounded-full bg-gray-100"
                                    aria-hidden="true"
                                >
                                    <div
                                        className={`h-full rounded-full transition-all duration-300 ${
                                            CORES[item.nome] ??
                                            "bg-teal-500"
                                        }`}
                                        style={{
                                            width: `${largura}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-4 text-sm">
                <span className="text-gray-500">
                    Total do agrupamento
                </span>

                <strong className="text-gray-800">
                    {formatarNumero(total)}
                </strong>
            </div>
        </section>
    );
}

function Secao({
    titulo,
    descricao,
}: {
    titulo: string;
    descricao: string;
}) {
    return (
        <div className="mb-5">
            <h2 className="text-xl font-bold text-gray-800 sm:text-2xl">
                {titulo}
            </h2>

            <p className="mt-1 text-sm text-gray-500">
                {descricao}
            </p>
        </div>
    );
}

interface SeletorFiltroProps {
    id: string;
    titulo: string;
    valor: string;
    opcoes: {
        valor: string;
        nome: string;
    }[];
    onChange: (valor: string) => void;
}

function SeletorFiltro({
    id,
    titulo,
    valor,
    opcoes,
    onChange,
}: SeletorFiltroProps) {
    return (
        <div className="min-w-0">
            <label
                htmlFor={id}
                className="mb-2 block text-sm font-medium text-gray-700"
            >
                {titulo}
            </label>

            <select
                id={id}
                value={valor}
                onChange={(event) =>
                    onChange(event.target.value)
                }
                className="w-full min-w-0 rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm text-gray-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
            >
                <option value="">Todos</option>

                {opcoes.map((opcao) => (
                    <option
                        key={opcao.valor}
                        value={opcao.valor}
                    >
                        {opcao.nome}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default function AdminReports() {
    const navigate = useNavigate();

    const [resumo, setResumo] =
        useState<ResumoRelatorios | null>(null);

    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [erroFiltro, setErroFiltro] = useState("");

    const [inicio, setInicio] = useState("");
    const [fim, setFim] = useState("");

    const [statusSolicitacao, setStatusSolicitacao] = useState("");
    const [servicoSolicitacaoId, setServicoSolicitacaoId] = useState("");

    const [statusOcorrencia, setStatusOcorrencia] = useState("");
    const [tipoOcorrenciaId, setTipoOcorrenciaId] = useState("");

    const [statusAgendamento, setStatusAgendamento] = useState("");
    const [servicoAgendamentoId, setServicoAgendamentoId] = useState("");

    const [filtros, setFiltros] =
        useState<FiltroRelatorios>({});

    const [categoria, setCategoria] =
        useState<Categoria>("geral");

    const [tentativa, setTentativa] = useState(0);

    useEffect(() => {
        let ativo = true;

        async function carregar() {
            setCarregando(true);
            setErro("");

            try {
                const session = await getSession();

                if (!ativo) return;

                if (!session) {
                    navigate("/login", { replace: true });
                    return;
                }

                if (session.user.papel !== "ADMIN") {
                    navigate("/", { replace: true });
                    return;
                }

                const dados =
                    await buscarResumoRelatorios(filtros);

                if (ativo) {
                    setResumo(dados);
                }
            } catch {
                if (ativo) {
                    setResumo(null);

                    setErro(
                        "Não foi possível carregar os indicadores. Tente novamente.",
                    );
                }
            } finally {
                if (ativo) {
                    setCarregando(false);
                }
            }
        }

        void carregar();

        return () => {
            ativo = false;
        };
    }, [navigate, filtros, tentativa]);

    function aplicarFiltros(
       event: React.FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        setErroFiltro("");

        if (inicio && fim && inicio > fim) {
            setErroFiltro(
                "A data inicial não pode ser posterior à data final.",
            );

            return;
        }

        setFiltros({
            inicio: inicio || undefined,
            fim: fim || undefined,
            statusSolicitacao: statusSolicitacao || undefined,
            servicoSolicitacaoId: servicoSolicitacaoId || undefined,
            statusOcorrencia: statusOcorrencia || undefined,
            tipoOcorrenciaId: tipoOcorrenciaId || undefined,
            statusAgendamento: statusAgendamento || undefined,
            servicoAgendamentoId: servicoAgendamentoId || undefined,
        });
    }

    function limparFiltros() {
        setInicio("");
        setFim("");

        setStatusSolicitacao("");
        setServicoSolicitacaoId("");

        setStatusOcorrencia("");
        setTipoOcorrenciaId("");

        setStatusAgendamento("");
        setServicoAgendamentoId("");

        setErroFiltro("");
        setFiltros({});
    }

    function exibir(categoriaSecao: Categoria) {
        return (
            categoria === "geral" ||
            categoria === categoriaSecao
        );
    }

    return (
        <div className="min-h-screen bg-[#F5F8F8]">
            <header className="border-b border-gray-100 bg-white">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
                    <button
                        type="button"
                        onClick={() => navigate("/admin")}
                        className="flex items-center gap-2 text-sm font-medium text-teal-700 transition hover:text-teal-900"
                    >
                        <FiArrowLeft size={18} />
                        Voltar ao painel
                    </button>

                    <span className="font-bold text-teal-800">
                        SGC Zoonoses
                    </span>
                </div>
            </header>

            <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
                <div className="mb-8">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                        <FiBarChart2 size={25} />
                    </div>

                    <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                        Indicadores e relatórios
                    </h1>

                    <p className="mt-2 text-sm text-gray-500 sm:text-base">
                        Consulte os dados consolidados do
                        sistema e acompanhe os serviços de
                        zoonoses.
                    </p>
                </div>

                <section className="mb-8 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="mb-4 flex items-center gap-2 font-semibold text-gray-800">
                        <FiFilter
                            className="text-teal-600"
                            size={18}
                        />

                        Filtros dos relatórios
                    </h2>

                    <form
                        onSubmit={aplicarFiltros}
                        className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4"
                    >
                        <div className="min-w-0">
                            <label
                                htmlFor="relatorio-inicio"
                                className="mb-2 block text-sm font-medium text-gray-700"
                            >
                                Data inicial
                            </label>

                            <input
                                id="relatorio-inicio"
                                type="date"
                                value={inicio}
                                onChange={(event) => {
                                    setInicio(
                                        event.target.value,
                                    );
                                    setErroFiltro("");
                                }}
                                className="w-full min-w-0 rounded-xl border border-gray-200 px-3 py-3 text-sm text-gray-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>

                        <div className="min-w-0">
                            <label
                                htmlFor="relatorio-fim"
                                className="mb-2 block text-sm font-medium text-gray-700"
                            >
                                Data final
                            </label>

                            <input
                                id="relatorio-fim"
                                type="date"
                                value={fim}
                                onChange={(event) => {
                                    setFim(event.target.value);
                                    setErroFiltro("");
                                }}
                                className="w-full min-w-0 rounded-xl border border-gray-200 px-3 py-3 text-sm text-gray-700 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                            />
                        </div>

                        <div className="grid min-w-0 grid-cols-1 gap-4 rounded-xl border border-gray-100 bg-gray-50 p-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-4">
                            <h3 className="font-semibold text-gray-800 sm:col-span-2">
                                Solicitações
                            </h3>

                            <SeletorFiltro
                                id="filtro-status-solicitacao"
                                titulo="Status da solicitação"
                                valor={statusSolicitacao}
                                opcoes={STATUS_SOLICITACOES.map((status) => ({
                                    valor: status,
                                    nome: formatarNome(status),
                                }))}
                                onChange={setStatusSolicitacao}
                            />

                            <SeletorFiltro
                                id="filtro-servico-solicitacao"
                                titulo="Serviço solicitado"
                                valor={servicoSolicitacaoId}
                                opcoes={(resumo?.opcoesFiltros?.servicos ?? []).map(
                                    (servico) => ({
                                        valor: servico.id,
                                        nome: servico.nome,
                                    }),
                                )}
                                onChange={setServicoSolicitacaoId}
                            />

                            <h3 className="border-t border-gray-200 pt-4 font-semibold text-gray-800 sm:col-span-2">
                                Ocorrências
                            </h3>

                            <SeletorFiltro
                                    id="filtro-status-ocorrencia"
                                    titulo="Status da ocorrência"
                                    valor={statusOcorrencia}
                                    opcoes={STATUS_OCORRENCIAS.map((status) => ({
                                    valor: status,
                                    nome: formatarNome(status),
                                }))}
                                onChange={setStatusOcorrencia}
                            />

                            <SeletorFiltro
                                id="filtro-tipo-ocorrencia"
                                titulo="Tipo de ocorrência"
                                valor={tipoOcorrenciaId}
                                opcoes={(resumo?.opcoesFiltros?.tiposOcorrencia ?? []).map(
                                    (tipo) => ({
                                        valor: tipo.id,
                                        nome: tipo.nome,
                                    }),
                                )}
                                onChange={setTipoOcorrenciaId}
                            />

                            <h3 className="border-t border-gray-200 pt-4 font-semibold text-gray-800 sm:col-span-2">
                                Agendamentos
                            </h3>

                            <SeletorFiltro
                                id="filtro-status-agendamento"
                                titulo="Status do agendamento"
                                valor={statusAgendamento}
                                opcoes={STATUS_AGENDAMENTOS.map((status) => ({
                                valor: status,
                                nome: formatarNome(status),
                            }))}
                            onChange={setStatusAgendamento}
                        />

                        <SeletorFiltro
                            id="filtro-servico-agendamento"
                            titulo="Serviço do agendamento"
                            valor={servicoAgendamentoId}
                            opcoes={(resumo?.opcoesFiltros?.servicos ?? []).map(
                                    (servico) => ({
                                        valor: servico.id,
                                        nome: servico.nome,
                                    }),
                                )}
                                onChange={setServicoAgendamentoId}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={carregando}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            <FiFilter size={16} />
                            Aplicar filtros
                        </button>

                        <button
                            type="button"
                            onClick={limparFiltros}
                            disabled={carregando}
                            className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-60"
                        >
                            Limpar filtros
                        </button>
                    </form>

                    {erroFiltro && (
                        <p
                            role="alert"
                            className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
                        >
                            {erroFiltro}
                        </p>
                    )}

                    <p className="mt-4 text-xs leading-relaxed text-gray-500">
                        O período considera a data de cadastro
                        dos tutores, animais, solicitações e
                        campanhas, a data da ocorrência e a
                        data prevista dos agendamentos.
                        Os status exibidos são os atuais.
                    </p>
                </section>

                {carregando ? (
                    <div
                        role="status"
                        className="flex min-h-60 flex-col items-center justify-center gap-3 rounded-2xl bg-white p-8 text-gray-500"
                    >
                        <FiLoader
                            size={28}
                            className="animate-spin text-teal-600"
                        />

                        Carregando indicadores...
                    </div>
                ) : erro ? (
                    <div
                        role="alert"
                        className="rounded-2xl border border-red-100 bg-white p-8 text-center"
                    >
                        <FiAlertCircle
                            size={32}
                            className="mx-auto mb-3 text-red-500"
                        />

                        <p className="text-sm text-red-700">
                            {erro}
                        </p>

                        <button
                            type="button"
                            onClick={() =>
                                setTentativa(
                                    (valor) => valor + 1,
                                )
                            }
                            className="mx-auto mt-4 flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
                        >
                            <FiRefreshCw size={16} />
                            Tentar novamente
                        </button>
                    </div>
                ) : resumo ? (
                    <>
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-gray-500">
                                {resumo.periodo.inicio ||
                                resumo.periodo.fim ? (
                                    <>
                                        Período:{" "}
                                        {resumo.periodo.inicio
                                            ? formatarData(
                                                  resumo.periodo
                                                      .inicio,
                                              )
                                            : "Desde o início"}

                                        {" até "}

                                        {resumo.periodo.fim
                                            ? formatarData(
                                                  resumo.periodo
                                                      .fim,
                                              )
                                            : "Sem limite final"}
                                    </>
                                ) : (
                                    "Período: todos os registros"
                                )}
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    setTentativa(
                                        (valor) => valor + 1,
                                    )
                                }
                                className="flex items-center gap-2 text-sm font-medium text-teal-700 hover:text-teal-900"
                            >
                                <FiRefreshCw size={16} />
                                Atualizar dados
                            </button>
                        </div>

                        <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                            <CardTotal
                                titulo="Tutores"
                                total={resumo.tutores.total}
                                icon={FiUsers}
                                selecionado={
                                    categoria === "tutores"
                                }
                                onClick={() =>
                                    setCategoria("tutores")
                                }
                            />

                            <CardTotal
                                titulo="Animais ativos"
                                total={resumo.animais.total}
                                icon={FiHeart}
                                selecionado={
                                    categoria === "animais"
                                }
                                onClick={() =>
                                    setCategoria("animais")
                                }
                            />

                            <CardTotal
                                titulo="Solicitações"
                                total={
                                    resumo.solicitacoes.total
                                }
                                icon={FiClipboard}
                                selecionado={
                                    categoria ===
                                    "solicitacoes"
                                }
                                onClick={() =>
                                    setCategoria(
                                        "solicitacoes",
                                    )
                                }
                            />

                            <CardTotal
                                titulo="Ocorrências"
                                total={
                                    resumo.ocorrencias.total
                                }
                                icon={FiAlertCircle}
                                selecionado={
                                    categoria ===
                                    "ocorrencias"
                                }
                                onClick={() =>
                                    setCategoria("ocorrencias")
                                }
                            />

                            <CardTotal
                                titulo="Agendamentos"
                                total={
                                    resumo.atendimentos.total
                                }
                                icon={FiCalendar}
                                selecionado={
                                    categoria ===
                                    "atendimentos"
                                }
                                onClick={() =>
                                    setCategoria(
                                        "atendimentos",
                                    )
                                }
                            />

                            <CardTotal
                                titulo="Campanhas"
                                total={resumo.campanhas.total}
                                icon={FiBell}
                                selecionado={
                                    categoria === "campanhas"
                                }
                                onClick={() =>
                                    setCategoria("campanhas")
                                }
                            />
                        </div>

                        <section className="mb-8 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                            <label
                                htmlFor="categoria-relatorio"
                                className="mb-2 block text-sm font-medium text-gray-700"
                            >
                                Categoria do relatório
                            </label>

                            <select
                                id="categoria-relatorio"
                                value={categoria}
                                onChange={(event) =>
                                    setCategoria(
                                        event.target
                                            .value as Categoria,
                                    )
                                }
                                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-700 outline-none focus:border-teal-500 sm:max-w-xs"
                            >
                                {CATEGORIAS.map((item) => (
                                    <option
                                        key={item.valor}
                                        value={item.valor}
                                    >
                                        {item.nome}
                                    </option>
                                ))}
                            </select>
                        </section>

                        <div className="space-y-10">
                            {exibir("tutores") && (
                                <section>
                                    <Secao
                                        titulo="Tutores"
                                        descricao="Situação cadastral e verificação de e-mail."
                                    />

                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                        <GraficoBarras
                                            titulo="Verificação de e-mail"
                                            itens={[
                                                {
                                                    nome: "Verificados",
                                                    total: resumo
                                                        .tutores
                                                        .verificados,
                                                },
                                                {
                                                    nome: "Pendentes de verificação",
                                                    total: resumo
                                                        .tutores
                                                        .pendentesVerificacao,
                                                },
                                            ]}
                                        />

                                        <GraficoBarras
                                            titulo="Situação das contas"
                                            itens={[
                                                {
                                                    nome: "Ativas",
                                                    total: resumo
                                                        .tutores
                                                        .ativos,
                                                },
                                                {
                                                    nome: "Inativas",
                                                    total: resumo
                                                        .tutores
                                                        .inativos,
                                                },
                                            ]}
                                        />
                                    </div>
                                </section>
                            )}

                            {exibir("animais") && (
                                <section>
                                    <Secao
                                        titulo="Animais"
                                        descricao="Distribuição dos animais ativos cadastrados."
                                    />

                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                        <GraficoBarras
                                            titulo="Animais por espécie"
                                            itens={completarIndicadores(
                                                resumo.animais
                                                    .porEspecie,
                                                ESPECIES,
                                            )}
                                        />

                                        <GraficoBarras
                                            titulo="Animais por sexo"
                                            itens={completarIndicadores(
                                                resumo.animais
                                                    .porSexo,
                                                SEXOS,
                                            )}
                                        />
                                    </div>
                                </section>
                            )}

                            {exibir("solicitacoes") && (
                                <section>
                                    <Secao
                                        titulo="Solicitações"
                                        descricao="Acompanhamento das solicitações de serviços."
                                    />

                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                        <GraficoBarras
                                            titulo="Solicitações por status"
                                            itens={completarIndicadores(
                                                resumo
                                                    .solicitacoes
                                                    .porStatus,
                                                STATUS_SOLICITACOES,
                                            )}
                                        />

                                        <GraficoBarras
                                            titulo="Solicitações por serviço"
                                            itens={
                                                resumo
                                                    .solicitacoes
                                                    .porServico
                                            }
                                        />
                                    </div>
                                </section>
                            )}

                            {exibir("ocorrencias") && (
                                <section>
                                    <Secao
                                        titulo="Ocorrências"
                                        descricao="Distribuição por situação, tipo e mês da ocorrência."
                                    />

                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                        <GraficoBarras
                                            titulo="Ocorrências por status"
                                            itens={completarIndicadores(
                                                resumo
                                                    .ocorrencias
                                                    .porStatus,
                                                STATUS_OCORRENCIAS,
                                            )}
                                        />

                                        <GraficoBarras
                                            titulo="Ocorrências por tipo"
                                            itens={
                                                resumo
                                                    .ocorrencias
                                                    .porTipo
                                            }
                                        />

                                        <div className="min-w-0 lg:col-span-2">
                                            <GraficoBarras
                                                titulo="Ocorrências por mês"
                                                itens={
                                                    resumo
                                                        .ocorrencias
                                                        .porPeriodo
                                                }
                                            />
                                        </div>
                                    </div>
                                </section>
                            )}

                            {exibir("atendimentos") && (
                                <section>
                                    <Secao
                                        titulo="Agendamentos"
                                        descricao="Acompanhamento dos atendimentos agendados e suas situações."
                                    />

                                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                        <GraficoBarras
                                            titulo="Agendamentos por status"
                                            itens={completarIndicadores(
                                                resumo
                                                    .atendimentos
                                                    .porStatus,
                                                STATUS_AGENDAMENTOS,
                                            )}
                                        />

                                        <GraficoBarras
                                            titulo="Agendamentos por serviço"
                                            itens={
                                                resumo
                                                    .atendimentos
                                                    .porServico
                                            }
                                        />

                                        <div className="min-w-0 lg:col-span-2">
                                            <GraficoBarras
                                                titulo="Agendamentos por mês"
                                                itens={
                                                    resumo
                                                        .atendimentos
                                                        .porPeriodo
                                                }
                                            />
                                        </div>
                                    </div>
                                </section>
                            )}

                            {exibir("campanhas") && (
                                <section>
                                    <Secao
                                        titulo="Campanhas"
                                        descricao="Acompanhamento das campanhas cadastradas."
                                    />

                                    <GraficoBarras
                                        titulo="Campanhas por status"
                                        itens={completarIndicadores(
                                            resumo.campanhas
                                                .porStatus,
                                            STATUS_CAMPANHAS,
                                        )}
                                    />
                                </section>
                            )}
                        </div>

                        <div className="mt-10 rounded-xl border border-teal-100 bg-teal-50 p-4 text-sm leading-relaxed text-teal-800">
                            <strong>
                                Sobre os indicadores:
                            </strong>{" "}
                            os dados são calculados
                            automaticamente a partir dos
                            registros do sistema. Esta página
                            é exclusivamente de consulta.
                        </div>
                    </>
                ) : null}
            </main>

            <footer className="mt-8 border-t border-gray-100 bg-white px-4 py-6 text-center text-xs text-gray-500">
                SGC Zoonoses — Painel administrativo
            </footer>
        </div>
    );
}