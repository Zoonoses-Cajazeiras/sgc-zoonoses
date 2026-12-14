
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import {
    FiArrowLeft,
    FiAlertTriangle,
    FiLoader,
    FiAlertCircle,
    FiCheckCircle,
} from "react-icons/fi";

import { listarMeusAnimais } from "../services/animals";
import type { Animal } from "../services/animals";

import {
    listarTiposOcorrencia,
    criarOcorrencia,
} from "../services/occurrences";
import type { TipoOcorrencia } from "../services/occurrences";

export default function NewOccurrence() {
    const navigate = useNavigate();

    const [animais, setAnimais] = useState<Animal[]>([]);
    const [tipos, setTipos] = useState<TipoOcorrencia[]>([]);

    const [tipoOcorrenciaId, setTipoOcorrenciaId] = useState("");
    const [dataOcorrencia, setDataOcorrencia] = useState("");
    const [localReferencia, setLocalReferencia] = useState("");
    const [endereco, setEndereco] = useState("");
    const [descricao, setDescricao] = useState("");
    const [informacoesAdicionais, setInformacoesAdicionais] = useState("");
    const [animalId, setAnimalId] = useState("");

    const [carregando, setCarregando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [erro, setErro] = useState("");
    const [sucesso, setSucesso] = useState("");

    const hoje = new Date().toLocaleDateString("en-CA");

    useEffect(() => {
        async function carregarDados() {
            try {
                const [animaisResponse, tiposResponse] = await Promise.all([
                    listarMeusAnimais(),
                    listarTiposOcorrencia(),
                ]);

                setAnimais(animaisResponse);
                setTipos(tiposResponse);
            } catch (error: any) {
                console.error("Erro ao carregar formulário:", error);

                setErro(
                    error.response?.data?.message ||
                    "Não foi possível carregar os dados. Tente novamente."
                );
            } finally {
                setCarregando(false);
            }
        }

        carregarDados();
    }, []);

    async function enviar(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setErro("");
        setSucesso("");

        if (
            !tipoOcorrenciaId ||
            !dataOcorrencia ||
            !endereco.trim() ||
            !descricao.trim()
        ) {
            setErro("Preencha tipo, data, endereço e descrição.");
            return;
        }

        try {
            setEnviando(true);

            await criarOcorrencia({
                tipoOcorrenciaId,
                dataOcorrencia,
                localReferencia: localReferencia.trim() || undefined,
                endereco: endereco.trim(),
                descricao: descricao.trim(),
                informacoesAdicionais:
                    informacoesAdicionais.trim() || undefined,
                animalId: animalId || undefined,
            });

            setSucesso("Sua ocorrência foi registrada com sucesso!");

            setTipoOcorrenciaId("");
            setDataOcorrencia("");
            setLocalReferencia("");
            setEndereco("");
            setDescricao("");
            setInformacoesAdicionais("");
            setAnimalId("");
        } catch (error: any) {
            console.error("Erro ao registrar ocorrência:", error);

            const mensagem = error.response?.data?.message;

            setErro(
                Array.isArray(mensagem)
                    ? mensagem.join(" ")
                    : mensagem ||
                      "Não foi possível registrar a ocorrência. Tente novamente."
            );
        } finally {
            setEnviando(false);
        }
    }

    const campo =
        "w-full border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-700 outline-none focus:border-[#05ABAD] focus:ring-2 focus:ring-[#05ABAD]/10";

    if (carregando) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-[#F5F8F8] text-[#026B6D]">
                <FiLoader className="animate-spin text-4xl mb-3" />
                <p className="font-medium">Carregando formulário...</p>
            </div>
        );
    }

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

                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => navigate("/ocorrencias/minhas")}
                            className="flex items-center gap-2 text-sm font-semibold text-[#05ABAD] hover:text-[#026B6D] transition cursor-pointer"
                        >
                            <FiAlertTriangle />
                            Minhas ocorrências
                        </button>

                        <button
                            type="button"
                            onClick={() => navigate("/perfil")}
                            className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#026B6D] transition cursor-pointer"
                        >
                            <FiArrowLeft />
                            Voltar ao perfil
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-3xl mx-auto px-5 py-8 md:py-12">
                <div className="mb-8">
                    <p className="text-sm text-gray-500 mb-1">
                        Área do cidadão
                    </p>

                    <h2 className="text-2xl md:text-3xl font-bold text-gray-800">
                        Registrar ocorrência
                    </h2>

                    <p className="text-gray-500 mt-2">
                        Comunique ao Núcleo uma situação envolvendo animais.
                    </p>
                </div>

                <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8">
                    <div className="flex items-center gap-3 mb-7">
                        <div className="w-12 h-12 rounded-xl bg-[#E8F7F7] flex items-center justify-center">
                            <FiAlertTriangle className="text-[#05ABAD] text-xl" />
                        </div>

                        <div>
                            <h3 className="font-bold text-gray-800">
                                Dados da ocorrência
                            </h3>

                            <p className="text-xs text-gray-500">
                                Os campos marcados com * são obrigatórios.
                            </p>
                        </div>
                    </div>

                    {erro && (
                        <div className="flex items-start gap-2 bg-red-50 text-red-600 rounded-xl p-4 mb-5 text-sm">
                            <FiAlertCircle className="shrink-0 mt-0.5" />
                            <p>{erro}</p>
                        </div>
                    )}

                    {sucesso && (
                        <div className="flex items-start gap-2 bg-green-50 text-green-700 rounded-xl p-4 mb-5 text-sm">
                            <FiCheckCircle className="shrink-0 mt-0.5" />

                            <div>
                                <p className="font-semibold">{sucesso}</p>

                                <button
                                    type="button"
                                    onClick={() => navigate("/ocorrencias/minhas")}
                                    className="font-semibold underline mt-2 cursor-pointer"
                                >
                                    Ver minhas ocorrências
                                </button>
                            </div>
                        </div>
                    )}

                    <form onSubmit={enviar} className="space-y-6">
                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Tipo da ocorrência *
                            </label>

                            <select
                                value={tipoOcorrenciaId}
                                onChange={(e) => setTipoOcorrenciaId(e.target.value)}
                                className={campo}
                                required
                            >
                                <option value="">Selecione o tipo</option>

                                {tipos.map((tipo) => (
                                    <option key={tipo.id} value={tipo.id}>
                                        {tipo.nome}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Data da ocorrência *
                            </label>

                            <input
                                type="date"
                                value={dataOcorrencia}
                                onChange={(e) => setDataOcorrencia(e.target.value)}
                                max={hoje}
                                className={campo}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Endereço *
                            </label>

                            <input
                                type="text"
                                value={endereco}
                                onChange={(e) => setEndereco(e.target.value)}
                                placeholder="Informe o endereço da ocorrência"
                                className={campo}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Ponto de referência
                            </label>

                            <input
                                type="text"
                                value={localReferencia}
                                onChange={(e) => setLocalReferencia(e.target.value)}
                                placeholder="Ex.: próximo à praça, escola..."
                                className={campo}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Descrição da ocorrência *
                            </label>

                            <textarea
                                value={descricao}
                                onChange={(e) => setDescricao(e.target.value)}
                                placeholder="Descreva o que aconteceu..."
                                rows={4}
                                className={campo}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Informações adicionais
                            </label>

                            <textarea
                                value={informacoesAdicionais}
                                onChange={(e) =>
                                    setInformacoesAdicionais(e.target.value)
                                }
                                placeholder="Acrescente outras informações, se necessário..."
                                rows={3}
                                className={campo}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-2">
                                Animal relacionado (opcional)
                            </label>

                            <select
                                value={animalId}
                                onChange={(e) => setAnimalId(e.target.value)}
                                className={campo}
                            >
                                <option value="">Nenhum animal selecionado</option>

                                {animais.map((animal) => (
                                    <option key={animal.id} value={animal.id}>
                                        {animal.nome}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 pt-3">
                            <button
                                type="button"
                                onClick={() => navigate("/perfil")}
                                className="w-full sm:w-1/2 border border-gray-200 text-gray-600 font-semibold rounded-xl py-3 hover:bg-gray-50 transition"
                            >
                                Cancelar
                            </button>

                            <button
                                type="submit"
                                disabled={enviando}
                                className="w-full sm:w-1/2 bg-[#05ABAD] text-white font-semibold rounded-xl py-3 hover:bg-[#026B6D] transition disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {enviando ? (
                                    <>
                                        <FiLoader className="animate-spin" />
                                        Enviando...
                                    </>
                                ) : (
                                    "Registrar ocorrência"
                                )}
                            </button>
                        </div>
                    </form>
                </section>
            </main>
        </div>
    );
}
