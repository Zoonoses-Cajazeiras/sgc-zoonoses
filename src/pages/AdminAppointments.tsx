
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiArrowLeft,
    FiCalendar,
    FiChevronLeft,
    FiChevronRight,
    FiClock,
    FiMapPin,
    FiPlus,
    FiRefreshCw,
    FiX,
    FiAlertCircle,
    FiCheckCircle,
} from "react-icons/fi";

import { getSession, logout } from "../services/auth";
import {
    listarAgendamentos,
    criarAgendamento,
    listarResponsaveis,
    atualizarStatusAgendamento,
    type Agendamento,
    type StatusAgendamento,
    type EquipeAgendamento,
    type ResponsavelAgendamento,
    type RecursoAgendamento,
} from "../services/appointments";
import {
    listarSolicitacoesAdmin,
    type SolicitacaoAdmin,
} from "../services/adminSolicitations";

const STATUS_LABELS: Record<StatusAgendamento, string> = {
    AGENDADO: "Agendado",
    CONFIRMADO: "Confirmado",
    REALIZADO: "Realizado",
    CANCELADO: "Cancelado",
    NAO_COMPARECEU: "Não compareceu",
};

const STATUS_CORES: Record<StatusAgendamento, string> = {
    AGENDADO: "bg-blue-50 text-blue-700",
    CONFIRMADO: "bg-teal-50 text-teal-700",
    REALIZADO: "bg-green-50 text-green-700",
    CANCELADO: "bg-red-50 text-red-700",
    NAO_COMPARECEU: "bg-amber-50 text-amber-700",
};

const MESES = [
    "Janeiro", "Fevereiro", "Março", "Abril",
    "Maio", "Junho", "Julho", "Agosto",
    "Setembro", "Outubro", "Novembro", "Dezembro",
];

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function dataLocal(data: Date): string {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, "0");
    const dia = String(data.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
}

function formatarData(data: string): string {
    return new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR");
}

function formatarHora(data: string): string {
    return new Date(data).toLocaleTimeString("pt-BR", {
        timeZone: "America/Fortaleza",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function mesmoDia(data: string, dia: Date): boolean {
    return dataLocal(new Date(data)) === dataLocal(dia);
}

export default function AdminAppointments() {
    const navigate = useNavigate();

    const [mesAtual, setMesAtual] = useState(() => {
        const hoje = new Date();
        return new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    });

    const [agendamentos, setAgendamentos] = useState<Agendamento[]>([]);
    const [solicitacoes, setSolicitacoes] = useState<SolicitacaoAdmin[]>([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [modalAberto, setModalAberto] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [sucesso, setSucesso] = useState("");
    const [acaoStatus, setAcaoStatus] = useState<{
        id: string;
        status: StatusAgendamento;
    } | null>(null);

    const [motivoCancelamento, setMotivoCancelamento] =
        useState("");

    const [atualizandoStatus, setAtualizandoStatus] =
        useState(false);

    const [erroStatus, setErroStatus] = useState("");

    const [solicitacaoId, setSolicitacaoId] = useState("");
    const [data, setData] = useState(dataLocal(new Date()));
    const [horaInicio, setHoraInicio] = useState("08:00");
    const [horaFim, setHoraFim] = useState("09:00");
    const [local, setLocal] = useState("");
    const [observacoes, setObservacoes] = useState("");


    const [equipes, setEquipes] = useState<EquipeAgendamento[]>([]);
    const [responsaveis, setResponsaveis] = useState<ResponsavelAgendamento[]>([]);

    const [equipeId, setEquipeId] = useState("");
    const [responsavelUsuarioId, setResponsavelUsuarioId] = useState("");

    const [recursos, setRecursos] = useState<RecursoAgendamento[]>([]);
    const [recursoId, setRecursoId] = useState("");
    const [diaSelecionado, setDiaSelecionado] = useState<string | null>(
        dataLocal(new Date()),
    );

    const diasDoMes = useMemo(() => {
        const inicio = new Date(
            mesAtual.getFullYear(),
            mesAtual.getMonth(),
            1,
        );

        const deslocamento = (inicio.getDay() + 6) % 7;
        const quantidade = new Date(
            mesAtual.getFullYear(),
            mesAtual.getMonth() + 1,
            0,
        ).getDate();

        return [
            ...Array.from({ length: deslocamento }, () => null),
            ...Array.from({ length: quantidade }, (_, i) =>
                new Date(mesAtual.getFullYear(), mesAtual.getMonth(), i + 1),
            ),
        ];
    }, [mesAtual]);

    const carregarDados = useCallback(async () => {
        setCarregando(true);
        setErro("");

        try {
            const inicio = new Date(
                mesAtual.getFullYear(),
                mesAtual.getMonth(),
                1,
            );

            const fim = new Date(
                mesAtual.getFullYear(),
                mesAtual.getMonth() + 1,
                0,
                23, 59, 59,
            );


    const [
        listaAgendamentos,
        listaSolicitacoes,
        opcoesResponsaveis,
    ] = await Promise.all([
        listarAgendamentos(
            inicio.toISOString(),
            fim.toISOString(),
        ),
        listarSolicitacoesAdmin({
            status: "APROVADA",
            page: 1,
            limit: 100,
        }),
            listarResponsaveis(),
        ]);

        setAgendamentos(listaAgendamentos);
        setSolicitacoes(listaSolicitacoes.data);
        setEquipes(opcoesResponsaveis.equipes);
        setResponsaveis(opcoesResponsaveis.responsaveis);
        setRecursos(opcoesResponsaveis.recursos);

        } catch (error) {
            console.error(error);
            setErro("Não foi possível carregar os dados da agenda.");
        } finally {
            setCarregando(false);
        }
    }, [mesAtual]);

    useEffect(() => {
        async function verificarAcesso() {
            const session = await getSession();

            if (!session || session.user.papel !== "ADMIN") {
                await logout();
                navigate("/login");
                return;
            }

            carregarDados();
        }

        verificarAcesso();
    }, [navigate, carregarDados]);

    const agendamentosDoDia = useMemo(() => {
        if (!diaSelecionado) return [];

        return agendamentos
            .filter((item) => mesmoDia(item.inicio, new Date(`${diaSelecionado}T12:00:00`)))
            .sort(
                (a, b) =>
                    new Date(a.inicio).getTime() -
                    new Date(b.inicio).getTime(),
            );
    }, [agendamentos, diaSelecionado]);

    function abrirCadastro() {
        setErro("");
        setSucesso("");
        setSolicitacaoId("");
        setData(dataLocal(new Date()));
        setHoraInicio("08:00");
        setHoraFim("09:00");
        setLocal("");
        setObservacoes("");
        setEquipeId("");
        setResponsavelUsuarioId("");
        setRecursoId("");
        setModalAberto(true);
    }

    async function handleCadastrar(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setErro("");
        setSucesso("");

        if (!solicitacaoId) {
            setErro("Selecione uma solicitação aprovada.");
            return;
        }

        if (horaFim <= horaInicio) {
            setErro("O horário final deve ser posterior ao inicial.");
            return;
        }


        if (!equipeId && !responsavelUsuarioId) {
            setErro("Selecione uma equipe ou um responsável pelo atendimento.");
            return;
        }

        setSalvando(true);

        try {
            await criarAgendamento({
                solicitacaoId,
                data,
                horaInicio,
                horaFim,
                local: local.trim(),
                observacoes: observacoes.trim() || undefined,
                equipeId: equipeId || undefined,
                responsavelUsuarioId: responsavelUsuarioId || undefined,
                recursoId: recursoId || undefined,
            });

            setModalAberto(false);
            setSucesso("Agendamento cadastrado com sucesso!");

            setMesAtual(
                new Date(
                    Number(data.slice(0, 4)),
                    Number(data.slice(5, 7)) - 1,
                    1,
                ),
            );
            setDiaSelecionado(data);

            await carregarDados();
        } catch (error: any) {
            console.error(error);
            setErro(
                error?.response?.data?.message ||
                "Não foi possível cadastrar o agendamento.",
            );
        } finally {
            setSalvando(false);
        }
    }

    function abrirAcaoStatus(
        id: string,
        status: StatusAgendamento,
    ) {
        setErroStatus("");
        setErro("");
        setSucesso("");
        setMotivoCancelamento("");
        setAcaoStatus({ id, status });
    }

    async function handleAtualizarStatus(
        event: React.FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        if (!acaoStatus || atualizandoStatus) return;

        setErroStatus("");

        if (
            acaoStatus.status === "CANCELADO" &&
            !motivoCancelamento.trim()
        ) {
            setErroStatus("Informe o motivo do cancelamento.");
            return;
        }

        setAtualizandoStatus(true);

        try {
            await atualizarStatusAgendamento(
                acaoStatus.id,
                {
                    status: acaoStatus.status,
                    ...(acaoStatus.status === "CANCELADO"
                        ? {
                            motivoCancelamento:
                                motivoCancelamento.trim(),
                        }
                        : {}),
                },
            );

            setAcaoStatus(null);
            setMotivoCancelamento("");

            setSucesso(
                "Status do agendamento atualizado com sucesso!",
            );

            await carregarDados();
        } catch (error: any) {
            const mensagem = error?.response?.data?.message;

            setErroStatus(
                Array.isArray(mensagem)
                    ? mensagem.join(" ")
                    : mensagem ||
                      "Não foi possível atualizar o agendamento.",
            );
        } finally {
            setAtualizandoStatus(false);
        }
    }

    function mudarMes(direcao: number) {
        setMesAtual(
            new Date(
                mesAtual.getFullYear(),
                mesAtual.getMonth() + direcao,
                1,
            ),
        );
        setDiaSelecionado(null);
    }

    return (
        <div className="min-h-screen bg-[#F5F8F8]">
            <header className="bg-white border-b border-gray-100">
                <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between">
                    <div>
                        <div className="flex items-center gap-2">
                            <FiCalendar className="text-[#026B6D] text-xl" />
                            <h1 className="text-xl font-bold text-[#026B6D]">
                                Núcleo de Zoonoses
                            </h1>
                        </div>
                        <p className="text-xs text-gray-500 ml-7">
                            Prefeitura de Cajazeiras
                        </p>
                    </div>

                    <Link
                        to="/admin"
                        className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#026B6D]"
                    >
                        <FiArrowLeft />
                        Voltar ao painel
                    </Link>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-5 py-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div>
                        <p className="text-sm text-[#05ABAD] font-semibold mb-1">
                            Área administrativa
                        </p>
                        <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
                            Agenda de atendimentos
                        </h2>
                        <p className="text-gray-500 mt-2">
                            Consulte as datas, horários e locais dos atendimentos.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={abrirCadastro}
                        className="inline-flex items-center justify-center gap-2 bg-[#026B6D] hover:bg-[#015759] text-white font-semibold px-5 py-3 rounded-xl transition"
                    >
                        <FiPlus />
                        Novo agendamento
                    </button>
                </div>

                {sucesso && (
                    <div className="mb-5 rounded-xl bg-green-50 text-green-700 p-4 flex items-center gap-2">
                        <FiCheckCircle />
                        {sucesso}
                    </div>
                )}

                {erro && !modalAberto && (
                    <div className="mb-5 rounded-xl bg-red-50 text-red-700 p-4 flex items-center gap-2">
                        <FiAlertCircle />
                        {erro}
                    </div>
                )}

                <section className="bg-white border border-gray-100 rounded-2xl shadow-sm p-5 md:p-7">
                    <div className="flex items-center justify-between gap-3 mb-6">
                        <div>
                            <h3 className="text-xl font-bold text-gray-800">
                                {MESES[mesAtual.getMonth()]} de {mesAtual.getFullYear()}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">
                                Calendário de agendamentos
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => mudarMes(-1)}
                                className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                                aria-label="Mês anterior"
                            >
                                <FiChevronLeft />
                            </button>
                            <button
                                type="button"
                                onClick={() => mudarMes(1)}
                                className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                                aria-label="Próximo mês"
                            >
                                <FiChevronRight />
                            </button>
                            <button
                                type="button"
                                onClick={carregarDados}
                                className="p-2 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50"
                                aria-label="Atualizar agenda"
                            >
                                <FiRefreshCw />
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-7 mb-2">
                        {DIAS.map((dia) => (
                            <div
                                key={dia}
                                className="text-center text-xs sm:text-sm font-semibold text-gray-500 py-3"
                            >
                                {dia}
                            </div>
                        ))}
                    </div>

                    {carregando ? (
                        <div className="py-16 text-center text-gray-500">
                            <FiRefreshCw className="animate-spin mx-auto text-2xl mb-3" />
                            Carregando calendário...
                        </div>
                    ) : (
                        <div className="grid grid-cols-7 border-l border-t border-gray-100">
                            {diasDoMes.map((dia, index) => {
                                if (!dia) {
                                    return (
                                        <div
                                            key={`vazio-${index}`}
                                            className="min-h-20 sm:min-h-28 border-r border-b border-gray-100 bg-gray-50/50"
                                        />
                                    );
                                }

                                const chave = dataLocal(dia);
                                const itens = agendamentos.filter((item) =>
                                    mesmoDia(item.inicio, dia),
                                );
                                const selecionado = diaSelecionado === chave;
                                const hoje = dataLocal(new Date()) === chave;

                                return (
                                    <button
                                        type="button"
                                        key={chave}
                                        onClick={() => setDiaSelecionado(chave)}
                                        className={`min-h-20 sm:min-h-28 border-r border-b border-gray-100 p-2 text-left transition hover:bg-[#F0FAFA] ${
                                            selecionado ? "bg-[#E2F7F7]" : "bg-white"
                                        }`}
                                    >
                                        <span
                                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-sm ${
                                                hoje
                                                    ? "bg-[#026B6D] text-white font-bold"
                                                    : selecionado
                                                        ? "text-[#026B6D] font-bold"
                                                        : "text-gray-700"
                                            }`}
                                        >
                                            {dia.getDate()}
                                        </span>

                                        <div className="mt-2 space-y-1">
                                            {itens.slice(0, 2).map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="rounded-md bg-[#E2F7F7] text-[#026B6D] text-[10px] sm:text-xs px-1.5 py-1 truncate"
                                                >
                                                    {formatarHora(item.inicio)} {item.solicitacao.animal.nome}
                                                </div>
                                            ))}

                                            {itens.length > 2 && (
                                                <p className="text-[10px] text-gray-500">
                                                    +{itens.length - 2} mais
                                                </p>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="mt-6 bg-white border border-gray-100 rounded-2xl shadow-sm p-5 md:p-7">
                    <div className="flex items-center justify-between gap-3 mb-5">
                        <div>
                            <h3 className="text-lg font-bold text-gray-800">
                                {diaSelecionado
                                    ? `Atendimentos de ${formatarData(diaSelecionado)}`
                                    : "Selecione um dia"}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1">
                                {agendamentosDoDia.length} agendamento(s)
                            </p>
                        </div>
                    </div>

                    {!diaSelecionado ? (
                        <p className="text-gray-500 text-sm">
                            Escolha uma data no calendário para consultar os atendimentos.
                        </p>
                    ) : agendamentosDoDia.length === 0 ? (
                        <div className="text-center py-10 text-gray-500">
                            <FiCalendar className="mx-auto text-3xl mb-3 text-gray-300" />
                            <p>Nenhum agendamento nesta data.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {agendamentosDoDia.map((item) => (
                                <article
                                    key={item.id}
                                    className="border border-gray-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                                >
                                    <div>
                                        <h4 className="font-bold text-gray-800">
                                            {item.solicitacao.servico.nome}
                                        </h4>
                                        <span
                                            className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold mt-2 ${
                                                STATUS_CORES[item.status]
                                            }`}
                                        >
                                            {STATUS_LABELS[item.status]}
                                        </span>

                                        {item.motivoCancelamento && (
                                        <p className="text-sm text-red-700 mt-2 break-words">
                                            Motivo do cancelamento: {item.motivoCancelamento}
                                        </p>
                                        )}
                                        <p className="text-sm text-gray-600 mt-1">
                                            {item.solicitacao.animal.nome} · {item.solicitacao.animal.especie}
                                        </p>
                                        <p className="text-sm text-gray-500 mt-1">
                                            Tutor: {item.solicitacao.tutor.usuario.nome}
                                        </p>
                                        <p className="text-xs text-gray-400 mt-1">
                                            Protocolo: {item.solicitacao.protocolo || "Não informado"}
                                        </p>


                                        {item.equipe && (
                                        <p className="text-sm text-gray-600 mt-1">
                                                Equipe: {item.equipe.nome}
                                            </p>
                                        )}

                                        {item.responsavelUsuario && (
                                        <p className="text-sm text-gray-600 mt-1">
                                                Responsável: {item.responsavelUsuario.nome}
                                            </p>
                                        )}

                                        {item.observacoes && (
                                            <div className="mt-3 rounded-lg bg-gray-50 p-3">
                                                <p className="text-xs font-semibold text-gray-700 mb-1">
                                                    Observações
                                                </p>
                                                <p className="text-sm text-gray-600 whitespace-pre-wrap break-all">
                                                    {item.observacoes}
                                                </p>
                                            </div>
                                        )}

                                        {item.recurso && (
                                            <p className="text-sm text-gray-600 mt-1">
                                                Recurso: {item.recurso.nome} ({item.recurso.tipo})
                                            </p>
                                        )}

                                        {!item.equipe && !item.responsavelUsuario && (
                                            <p className="text-xs text-gray-400 mt-1">
                                                Equipe ou responsável não informado
                                            </p>
                                        )}


                                    </div>

                                    <div className="flex flex-col gap-2 text-sm text-gray-600">
                                        <span className="flex items-center gap-2">
                                            <FiClock className="text-[#05ABAD]" />
                                            {formatarHora(item.inicio)} às {formatarHora(item.fim)}
                                        </span>
                                        <span className="flex items-center gap-2">
                                            <FiMapPin className="text-[#05ABAD]" />
                                            {item.local}
                                        </span>
                                    </div>
                                    {(
                                        item.status === "AGENDADO" ||
                                        item.status === "CONFIRMADO"
                                    ) && (
                                        <div className="flex flex-wrap gap-2 md:max-w-xs">
                                            {item.status === "AGENDADO" && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        abrirAcaoStatus(item.id, "CONFIRMADO")
                                                    }
                                                    className="px-3 py-2 rounded-lg bg-[#026B6D] text-white text-sm font-medium hover:bg-[#015759]"
                                                >
                                                    Confirmar
                                                </button>
                                            )}

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    abrirAcaoStatus(item.id, "REALIZADO")
                                                }
                                                className="px-3 py-2 rounded-lg bg-green-50 text-green-700 text-sm font-medium hover:bg-green-100"
                                            >
                                                Realizar
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    abrirAcaoStatus(item.id, "NAO_COMPARECEU")
                                                }
                                                className="px-3 py-2 rounded-lg bg-amber-50 text-amber-700 text-sm font-medium hover:bg-amber-100"
                                            >
                                                Não compareceu
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    abrirAcaoStatus(item.id, "CANCELADO")
                                                }
                                                className="px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100"
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    )}
                                </article>
                            ))}
                        </div>
                    )}
                </section>
            </main>

        {acaoStatus && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="titulo-status"
                    className="bg-white rounded-2xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
                >
                    <div className="flex items-center justify-between p-5 border-b border-gray-100">
                        <h3
                            id="titulo-status"
                            className="text-xl font-bold text-gray-800"
                        >
                            Atualizar atendimento
                        </h3>

                        <button
                            type="button"
                            disabled={atualizandoStatus}
                            onClick={() => setAcaoStatus(null)}
                            className="p-2 text-gray-500 hover:text-red-500 disabled:opacity-50"
                            aria-label="Fechar"
                        >
                            <FiX />
                        </button>
                    </div>

                    <form
                        onSubmit={handleAtualizarStatus}
                        className="p-5 space-y-4"
                    >
                        {erroStatus && (
                            <div
                                role="alert"
                                className="rounded-lg bg-red-50 text-red-700 p-3 text-sm"
                            >
                                {erroStatus}
                            </div>
                        )}

                        <p className="text-sm text-gray-600">
                            Deseja alterar o status deste atendimento para:
                        </p>

                        <span
                            className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${
                                    STATUS_CORES[acaoStatus.status]
                                }`}
                            >
                                {STATUS_LABELS[acaoStatus.status]}
                            </span>

                            {acaoStatus.status === "REALIZADO" && (
                                <p className="text-sm text-green-700">
                                    A solicitação relacionada será concluída.
                                </p>
                            )}

                            {(
                                acaoStatus.status === "CANCELADO" ||
                                acaoStatus.status === "NAO_COMPARECEU"
                            ) && (
                                <p className="text-sm text-amber-700">
                                    A solicitação ficará disponível para um
                                    novo agendamento.
                                </p>
                            )}

                            {acaoStatus.status === "CANCELADO" && (
                                <div>
                                    <label
                                        htmlFor="motivoCancelamento"
                                        className="block text-sm font-semibold text-gray-700 mb-2"
                                    >
                                        Motivo do cancelamento
                                    </label>

                                    <textarea
                                        id="motivoCancelamento"
                                        value={motivoCancelamento}
                                        onChange={(event) =>
                                            setMotivoCancelamento(
                                                event.target.value,
                                            )
                                        }
                                        required
                                        maxLength={500}
                                        rows={4}
                                        disabled={atualizandoStatus}
                                        className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD]"
                                        placeholder="Informe o motivo..."
                                    />
                                </div>
                            )}

                            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    disabled={atualizandoStatus}
                                    onClick={() => setAcaoStatus(null)}
                                    className="px-5 py-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Voltar
                                </button>

                                <button
                                    type="submit"
                                    disabled={atualizandoStatus}
                                    className="px-5 py-3 rounded-xl bg-[#026B6D] text-white font-semibold hover:bg-[#015759] disabled:opacity-50"
                                >
                                    {atualizandoStatus
                                        ? "Salvando..."
                                        : "Confirmar alteração"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {modalAberto && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between p-5 border-b border-gray-100">
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">
                                    Novo agendamento
                                </h3>
                                <p className="text-sm text-gray-500 mt-1">
                                    Informe a data, o horário, o local e os responsáveis pelo atendimento.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setModalAberto(false)}
                                className="p-2 text-gray-500 hover:text-red-500"
                                aria-label="Fechar"
                            >
                                <FiX />
                            </button>
                        </div>

                        <form onSubmit={handleCadastrar} className="p-5 space-y-4">
                            {erro && (
                                <div className="rounded-lg bg-red-50 text-red-700 p-3 text-sm">
                                    {erro}
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    Solicitação aprovada
                                </label>
                                <select
                                    value={solicitacaoId}
                                    onChange={(event) => setSolicitacaoId(event.target.value)}
                                    required
                                    className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD]"
                                >
                                    <option value="">Selecione uma solicitação</option>
                                    {solicitacoes.map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {item.protocolo || item.id} — {item.tutor.usuario.nome} — {item.animal.nome} ({item.servico.nome})
                                        </option>
                                    ))}
                                </select>
                                {solicitacoes.length === 0 && (
                                    <p className="text-xs text-amber-700 mt-2">
                                        Não há solicitações aprovadas disponíveis.
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    Data do atendimento
                                </label>
                                <input
                                    type="date"
                                    value={data}
                                    onChange={(event) => setData(event.target.value)}
                                    required
                                    className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD]"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Horário inicial
                                    </label>
                                    <input
                                        type="time"
                                        value={horaInicio}
                                        onChange={(event) => setHoraInicio(event.target.value)}
                                        required
                                        className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD]"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                                        Horário final
                                    </label>
                                    <input
                                        type="time"
                                        value={horaFim}
                                        onChange={(event) => setHoraFim(event.target.value)}
                                        required
                                        className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD]"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">
                                    Local do atendimento
                                </label>
                                <input
                                    type="text"
                                    value={local}
                                    onChange={(event) => setLocal(event.target.value)}
                                    required
                                    maxLength={250}
                                    placeholder="Ex.: Núcleo de Zoonoses"
                                    className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD]"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="observacoes"
                                    className="block text-sm font-semibold text-gray-700 mb-2"
                                >
                                    Observações (opcional)
                                </label>

                                <textarea
                                    id="observacoes"
                                    value={observacoes}
                                    onChange={(event) =>
                                        setObservacoes(event.target.value)
                                    }
                                    maxLength={2000}
                                    rows={3}
                                    placeholder="Informe orientações ou informações adicionais sobre o atendimento."
                                    className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD] resize-y"
                                />

                                <p className="text-xs text-gray-500 mt-1 text-right">
                                    {observacoes.length}/2000 caracteres
                                </p>
                            </div>

                            <div>
                                <label
                                    htmlFor="equipeId"
                                    className="block text-sm font-semibold text-gray-700 mb-2"
                                >
                                    Equipe de atendimento
                                </label>

                                <select
                                    id="equipeId"
                                    value={equipeId}
                                    onChange={(event) => setEquipeId(event.target.value)}
                                    disabled={equipes.length === 0}
                                    className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD] disabled:bg-gray-50"
                             >
                                <option value="">
                                    {equipes.length === 0
                                        ? "Nenhuma equipe disponível"
                                        : "Selecione uma equipe"}
                                </option>

                                {equipes.map((equipe) => (
                                    <option key={equipe.id} value={equipe.id}>
                                        {equipe.nome}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="responsavelUsuarioId"
                                className="block text-sm font-semibold text-gray-700 mb-2"
                            >
                                Responsável pelo atendimento
                            </label>

                            <select
                                id="responsavelUsuarioId"
                                value={responsavelUsuarioId}
                                onChange={(event) =>
                                    setResponsavelUsuarioId(event.target.value)
                                }
                                disabled={responsaveis.length === 0}
                                className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD] disabled:bg-gray-50"
                            >
                                <option value="">
                                    {responsaveis.length === 0
                                        ? "Nenhum responsável disponível"
                                        : "Selecione um responsável"}
                                </option>

                                    {responsaveis.map((responsavel) => (
                                        <option
                                            key={responsavel.id}
                                            value={responsavel.id}
                                        >
                                            {responsavel.nome} -{" "}
                                            {responsavel.papel === "ADMIN"
                                                ? "Administrador"
                                                : "Equipe"}
                                        </option>
                                    ))}
                                </select>

                                <p className="text-xs text-gray-500 mt-2">
                                    Informe pelo menos uma equipe ou um responsável
                                    pelo atendimento.
                                </p>
                            </div>

                            <div>
                                <label
                                    htmlFor="recursoId"
                                    className="block text-sm font-semibold text-gray-700 mb-2"
                                >
                                    Recurso (opcional)
                                </label>

                                <select
                                    id="recursoId"
                                    value={recursoId}
                                    onChange={(event) => setRecursoId(event.target.value)}
                                    disabled={recursos.length === 0}
                                    className="w-full border border-gray-200 rounded-xl p-3 outline-none focus:border-[#05ABAD] disabled:bg-gray-50"
                                >
                                    <option value="">
                                        {recursos.length === 0
                                            ? "Nenhum recurso disponível"
                                            : "Selecione um recurso"}
                                    </option>

                                    {recursos.map((recurso) => (
                                        <option key={recurso.id} value={recurso.id}>
                                            {recurso.nome} - {recurso.tipo}
                                        </option>
                                    ))}
                                </select>

                                <p className="text-xs text-gray-500 mt-2">
                                    Selecione um recurso quando necessário para o atendimento.
                                </p>
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setModalAberto(false)}
                                    className="px-5 py-3 rounded-xl border border-gray-200 text-gray-600 hover:bg-gray-50"
                                >
                                    Cancelar
                                </button>

                                <button
                                    type="submit"
                                    disabled={salvando || solicitacoes.length === 0}
                                    className="px-5 py-3 rounded-xl bg-[#026B6D] text-white font-semibold hover:bg-[#015759] disabled:opacity-50"
                                >
                                    {salvando ? "Salvando..." : "Cadastrar agendamento"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
