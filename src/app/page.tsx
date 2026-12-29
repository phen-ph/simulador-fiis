"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Plus,
  Trash2,
  TrendingUp,
  TrendingDown,
  Minus,
  AlertCircle,
  CheckCircle2,
  Clock,
  Info,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

interface DividendoItem {
  rate: number;
  relatedTo: string;
  paymentDate: string;
}

type TipoFii = "Tijolo" | "Papel" | "Híbrido" | "FOF";

interface FiiCarteira {
  ticker: string;
  nome: string;
  tipo: TipoFii;
  precoAtual: number;
  precoMedio: number;
  cotas: number;
  ultimoDividendo: number;
  mediaDividendo12m: number;
  magicNumber: number;
  dividendosRecentes?: DividendoItem[];
}

const STORAGE_KEY = "simulador_fiis_carteira_v1";

const CORES_TIPO: Record<TipoFii, string> = {
  Tijolo: "#10b981",
  Papel: "#38bdf8",
  Híbrido: "#f59e0b",
  FOF: "#a855f7",
};

const TIPOS_OPCOES: TipoFii[] = ["Tijolo", "Papel", "Híbrido", "FOF"];

function gerarMotivoOscilacao(item: FiiCarteira): {
  variacaoPct: number;
  status: "alta" | "queda" | "estavel";
  explicacao: string;
} {
  if (item.mediaDividendo12m <= 0) {
    return {
      variacaoPct: 0,
      status: "estavel",
      explicacao: "Sem histórico suficiente dos últimos 12 meses para comparar.",
    };
  }

  const variacaoPct =
    ((item.ultimoDividendo - item.mediaDividendo12m) / item.mediaDividendo12m) *
    100;

  if (Math.abs(variacaoPct) < 2.5) {
    return {
      variacaoPct,
      status: "estavel",
      explicacao: `Rendimento em linha com a média de 12m (${item.tipo}). Previsibilidade saudável.`,
    };
  }

  if (variacaoPct > 0) {
    const porTipo: Record<TipoFii, string> = {
      Papel:
        "Acima da média: comum quando há inflação (IPCA) ou juros (CDI) mais altos nos CRIs, ou ganho extra de marcação.",
      Tijolo:
        "Acima da média: geralmente ligado a reajuste de aluguéis, menor vacância ou venda pontual de imóvel.",
      Híbrido:
        "Acima da média: pode refletir resultado extraordinário de venda, juros dos CRIs ou reajuste de contratos.",
      FOF: "Acima da média: costuma vir de lucro na venda de cotas de outros FIIs (ganho de capital).",
    };
    return { variacaoPct, status: "alta", explicacao: porTipo[item.tipo] };
  }

  const porTipoQueda: Record<TipoFii, string> = {
    Papel:
      "Abaixo da média: comum em meses de IPCA/CDI menor, ou redução na distribuição após meses muito fortes.",
    Tijolo:
      "Abaixo da média: pode indicar vacância temporária, obra/manutenção ou fim de receita extraordinária do mês anterior.",
    Híbrido:
      "Abaixo da média: normalização após meses com ganho extraordinário ou variação nos indexadores.",
    FOF: "Abaixo da média: menos vendas com lucro no mês ou queda temporária nos dividendos dos fundos da carteira.",
  };
  return { variacaoPct, status: "queda", explicacao: porTipoQueda[item.tipo] };
}

export default function Home() {
  const [tickerInput, setTickerInput] = useState("");
  const [cotasInput, setCotasInput] = useState("10");
  const [precoMedioInput, setPrecoMedioInput] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carteira, setCarteira] = useState<FiiCarteira[]>([]);
  const [hidratado, setHidratado] = useState(false);
  const [motivoAberto, setMotivoAberto] = useState<string | null>(null);

  // Premissas da projeção
  const [aporteMensal, setAporteMensal] = useState(200);
  const [prazoMeses, setPrazoMeses] = useState(24);
  const [metaMensal, setMetaMensal] = useState(50);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(STORAGE_KEY);
      if (salvo) {
        const parsed = JSON.parse(salvo);
        if (Array.isArray(parsed)) setCarteira(parsed);
      }
    } catch {
      // ignora
    } finally {
      setHidratado(true);
    }
  }, []);

  useEffect(() => {
    if (!hidratado) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(carteira));
    } catch {
      // ignora
    }
  }, [carteira, hidratado]);

  async function adicionarFii(e: React.FormEvent) {
    e.preventDefault();
    const symbol = tickerInput.trim().toUpperCase();
    if (!symbol) return;

    setCarregando(true);
    setErro(null);

    try {
      const res = await fetch(`/api/fii/${symbol}`);
      if (!res.ok) throw new Error(`FII "${symbol}" não encontrado.`);

      const data = await res.json();
      const divs: DividendoItem[] = data.dividendosRecentes ?? [];
      const ultimoDiv = divs.length > 0 ? Number(divs[0].rate) : 0;
      const mediaDiv =
        divs.length > 0
          ? divs.reduce((acc, d) => acc + Number(d.rate), 0) / divs.length
          : 0;

      const precoAtual = Number(data.precoAtual ?? 0);
      const cotas = Math.max(1, Number(cotasInput) || 1);
      const precoMedio =
        precoMedioInput.trim() !== ""
          ? Number(precoMedioInput.replace(",", "."))
          : precoAtual;

      const magicNumber = ultimoDiv > 0 ? Math.ceil(precoAtual / ultimoDiv) : 0;
      const tipoValido: TipoFii = TIPOS_OPCOES.includes(data.tipo)
        ? data.tipo
        : "Híbrido";

      const novoItem: FiiCarteira = {
        ticker: data.ticker,
        nome: data.nome,
        tipo: tipoValido,
        precoAtual,
        precoMedio,
        cotas,
        ultimoDividendo: ultimoDiv,
        mediaDividendo12m: mediaDiv,
        magicNumber,
        dividendosRecentes: divs.slice(0, 12),
      };

      setCarteira((prev) => {
        const semDuplicado = prev.filter(
          (item) => item.ticker !== novoItem.ticker
        );
        return [...semDuplicado, novoItem];
      });

      setTickerInput("");
      setPrecoMedioInput("");
    } catch (err: any) {
      setErro(err.message ?? "Erro ao consultar FII.");
    } finally {
      setCarregando(false);
    }
  }

  function atualizarTipo(ticker: string, novoTipo: TipoFii) {
    setCarteira((prev) =>
      prev.map((item) =>
        item.ticker === ticker ? { ...item, tipo: novoTipo } : item
      )
    );
  }

  function atualizarCotas(ticker: string, valor: string) {
    const num = Math.max(1, Number(valor) || 1);
    setCarteira((prev) =>
      prev.map((item) =>
        item.ticker === ticker ? { ...item, cotas: num } : item
      )
    );
  }

  function atualizarPrecoMedio(ticker: string, valor: string) {
    const num = Number(valor.replace(",", "."));
    if (isNaN(num) || num <= 0) return;
    setCarteira((prev) =>
      prev.map((item) =>
        item.ticker === ticker ? { ...item, precoMedio: num } : item
      )
    );
  }

  function removerFii(ticker: string) {
    setCarteira((prev) => prev.filter((item) => item.ticker !== ticker));
  }

  const totalInvestido = useMemo(
    () => carteira.reduce((acc, item) => acc + item.precoAtual * item.cotas, 0),
    [carteira]
  );

  const dividendoMensalTotal = useMemo(
    () =>
      carteira.reduce(
        (acc, item) => acc + item.ultimoDividendo * item.cotas,
        0
      ),
    [carteira]
  );

  const dyMensalCarteira =
    totalInvestido > 0 ? (dividendoMensalTotal / totalInvestido) * 100 : 0.85;

  const dadosConcentracao = useMemo(() => {
    const mapa: Record<TipoFii, number> = {
      Tijolo: 0,
      Papel: 0,
      Híbrido: 0,
      FOF: 0,
    };
    for (const item of carteira) {
      mapa[item.tipo] += item.precoAtual * item.cotas;
    }
    return TIPOS_OPCOES.map((tipo) => ({
      name: tipo,
      value: Number(mapa[tipo].toFixed(2)),
    })).filter((d) => d.value > 0);
  }, [carteira]);

  const dadosProjecao = useMemo(() => {
    const pontos = [];
    let patrimonio = totalInvestido;
    const taxa = (dyMensalCarteira > 0 ? dyMensalCarteira : 0.85) / 100;
    for (let mes = 0; mes <= prazoMeses; mes++) {
      const dividendoMes = patrimonio * taxa;
      pontos.push({
        mes: `M${mes}`,
        dividendo: Number(dividendoMes.toFixed(2)),
        meta: metaMensal,
      });
      patrimonio = patrimonio + dividendoMes + aporteMensal;
    }
    return pontos;
  }, [totalInvestido, dyMensalCarteira, aporteMensal, prazoMeses, metaMensal]);

  const dividendoFinalProjetado =
    dadosProjecao.length > 0
      ? dadosProjecao[dadosProjecao.length - 1].dividendo
      : 0;

  // Diagnóstico inteligente
  const diagnostico = useMemo(() => {
    if (carteira.length === 0) return [];
    const alertas: string[] = [];

    const maiorPagador = [...carteira].sort(
      (a, b) => b.ultimoDividendo * b.cotas - a.ultimoDividendo * a.cotas
    )[0];
    if (maiorPagador) {
      const valor = maiorPagador.ultimoDividendo * maiorPagador.cotas;
      alertas.push(
        `${maiorPagador.ticker} é o seu maior pagador atual (${valor.toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        })}/mês).`
      );
    }

    const maisConcentrado = [...carteira].sort(
      (a, b) => b.precoAtual * b.cotas - a.precoAtual * a.cotas
    )[0];
    if (carteira.length > 1 && totalInvestido > 0) {
      const peso =
        ((maisConcentrado.precoAtual * maisConcentrado.cotas) / totalInvestido) *
        100;
      if (peso > 35) {
        alertas.push(
          `Atenção à concentração: ${maisConcentrado.ticker} representa ${peso.toFixed(
            1
          )}% da carteira.`
        );
      }
    }

    const comQueda = carteira.filter(
      (i) => gerarMotivoOscilacao(i).status === "queda"
    );
    if (comQueda.length > 0) {
      alertas.push(
        `Oscilação para baixo vs. média 12m em: ${comQueda
          .map((i) => i.ticker)
          .join(", ")}. Clique em "Por quê?" na tabela para ver os motivos prováveis.`
      );
    }

    return alertas;
  }, [carteira, totalInvestido]);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Cabeçalho */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2 text-emerald-400">
              <TrendingUp className="w-7 h-7" />
              Simulador de FIIs
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Magic Number, motivo das oscilações de dividendos, auto-save e projeção de renda passiva.
            </p>
          </div>
          {carteira.length > 0 && (
            <button
              onClick={() => setCarteira([])}
              className="self-start md:self-auto inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-rose-400 border border-slate-800 hover:border-rose-500/40 rounded-lg px-3 py-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar carteira
            </button>
          )}
        </header>

        {/* Cards de Resumo */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">
              Patrimônio Simulado
            </p>
            <p className="text-2xl font-bold mt-1">
              {totalInvestido.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">
              Dividendo Mensal Estimado
            </p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              {dividendoMensalTotal.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">
              Yield Mensal Médio
            </p>
            <p className="text-2xl font-bold text-sky-400 mt-1">
              {(totalInvestido > 0 ? dyMensalCarteira : 0).toFixed(2)}%
            </p>
          </div>
        </section>

        {/* Formulário de Adição */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <form
            onSubmit={adicionarFii}
            className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Ticker do FII
              </label>
              <input
                type="text"
                placeholder="Ex: MXRF11"
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm uppercase focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Qtd. de Cotas
              </label>
              <input
                type="number"
                min="1"
                value={cotasInput}
                onChange={(e) => setCotasInput(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Preço Médio (opcional)
              </label>
              <input
                type="text"
                placeholder="Usa o preço atual se vazio"
                value={precoMedioInput}
                onChange={(e) => setPrecoMedioInput(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={carregando}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-semibold rounded-lg px-4 py-2 text-sm flex items-center justify-center gap-2 transition"
            >
              <Plus className="w-4 h-4" />
              {carregando ? "Buscando..." : "Adicionar FII"}
            </button>
          </form>

          {erro && (
            <p className="text-rose-400 text-xs mt-3 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {erro}
            </p>
          )}
        </section>

        {/* Diagnóstico da Carteira */}
        {diagnostico.length > 0 && (
          <section className="bg-slate-900/70 border border-emerald-500/20 rounded-xl p-4 space-y-1.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Diagnóstico rápido
            </h2>
            <ul className="text-xs text-slate-300 space-y-1 list-disc list-inside">
              {diagnostico.map((msg, i) => (
                <li key={i}>{msg}</li>
              ))}
            </ul>
          </section>
        )}

        {/* Tabela da Carteira */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          {carteira.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              Adicione um FII acima (ex.:{" "}
              <strong className="text-slate-200">MXRF11</strong>,{" "}
              <strong className="text-slate-200">KNCR11</strong>,{" "}
              <strong className="text-slate-200">GARE11</strong>) para iniciar a
              simulação.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">FII / Tipo</th>
                    <th className="px-4 py-3">Preço / PM</th>
                    <th className="px-4 py-3">Cotas</th>
                    <th className="px-4 py-3">Último Div. & Média 12m</th>
                    <th
                      className="px-4 py-3"
                      title="Quantidade de cotas necessária para o dividendo mensal pagar 1 nova cota sozinho."
                    >
                      <span className="inline-flex items-center gap-1 cursor-help">
                        Magic Number <Info className="w-3 h-3" />
                      </span>
                    </th>
                    <th className="px-4 py-3">Peso</th>
                    <th className="px-4 py-3">Observação</th>
                    <th className="px-4 py-3 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {carteira.map((item) => {
                    const peso =
                      totalInvestido > 0
                        ? ((item.precoAtual * item.cotas) / totalInvestido) * 100
                        : 0;
                    const abaixoDoPM = item.precoAtual < item.precoMedio;
                    const concentrado = carteira.length > 1 && peso > 35;
                    const analise = gerarMotivoOscilacao(item);
                    const faltam = Math.max(0, item.magicNumber - item.cotas);

                    return (
                      <tr key={item.ticker} className="hover:bg-slate-800/40">
                        <td className="px-4 py-3 align-top">
                          <div className="font-bold text-slate-100">
                            {item.ticker}
                          </div>
                          <select
                            value={item.tipo}
                            onChange={(e) =>
                              atualizarTipo(
                                item.ticker,
                                e.target.value as TipoFii
                              )
                            }
                            className="mt-1 bg-slate-950 border border-slate-700 text-xs rounded px-1.5 py-0.5 text-slate-300 focus:outline-none focus:border-emerald-500"
                          >
                            {TIPOS_OPCOES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div>
                            R$ {item.precoAtual.toFixed(2).replace(".", ",")}
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                            <span>PM:</span>
                            <input
                              type="number"
                              step="0.01"
                              defaultValue={item.precoMedio.toFixed(2)}
                              onBlur={(e) =>
                                atualizarPrecoMedio(item.ticker, e.target.value)
                              }
                              className="w-16 bg-slate-950 border border-slate-700 rounded px-1 py-0.5 text-slate-200 text-xs"
                            />
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top">
                          <input
                            type="number"
                            min="1"
                            value={item.cotas}
                            onChange={(e) =>
                              atualizarCotas(item.ticker, e.target.value)
                            }
                            className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-sm text-slate-100"
                          />
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="flex items-center gap-1.5">
                            <span className="text-emerald-400 font-medium">
                              R${" "}
                              {item.ultimoDividendo
                                .toFixed(3)
                                .replace(".", ",")}
                            </span>
                            {analise.status === "alta" && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-400">
                                <TrendingUp className="w-3 h-3" />+
                                {analise.variacaoPct.toFixed(1)}%
                              </span>
                            )}
                            {analise.status === "queda" && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-rose-400">
                                <TrendingDown className="w-3 h-3" />
                                {analise.variacaoPct.toFixed(1)}%
                              </span>
                            )}
                            {analise.status === "estavel" && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
                                <Minus className="w-3 h-3" /> estável
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Média 12m: R${" "}
                            {item.mediaDividendo12m
                              .toFixed(3)
                              .replace(".", ",")}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setMotivoAberto(
                                motivoAberto === item.ticker
                                  ? null
                                  : item.ticker
                              )
                            }
                            className="text-[11px] text-sky-400 hover:underline mt-1"
                          >
                            {motivoAberto === item.ticker
                              ? "Ocultar motivo"
                              : "Por quê?"}
                          </button>
                          {motivoAberto === item.ticker && (
                            <p className="text-[11px] text-slate-300 bg-slate-950 border border-slate-800 rounded p-2 mt-1 max-w-xs">
                              {analise.explicacao}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          {item.magicNumber > 0 ? (
                            <>
                              <div>{item.magicNumber} cotas</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {faltam === 0
                                  ? "Meta batida!"
                                  : `Faltam ${faltam} cotas`}
                              </div>
                            </>
                          ) : (
                            "-"
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          {peso.toFixed(1)}%
                        </td>

                        <td className="px-4 py-3 align-top">
                          {concentrado ? (
                            <span className="inline-flex items-center gap-1 text-xs text-amber-400 bg-amber-400/10 px-2 py-1 rounded-full">
                              <AlertCircle className="w-3.5 h-3.5" /> Equilibrar
                            </span>
                          ) : abaixoDoPM ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-full">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Abaixo do
                              PM
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-300 bg-slate-800 px-2 py-1 rounded-full">
                              <Clock className="w-3.5 h-3.5" /> Aguardar /
                              Manter
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right align-top">
                          <button
                            onClick={() => removerFii(item.ticker)}
                            className="text-slate-500 hover:text-rose-400 transition"
                            title="Remover"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Gráficos */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Projeção de Dividendos (reinvestindo 100%)
              </h2>
              <p className="text-xs text-slate-400">
                Estimativa em {prazoMeses} meses:{" "}
                <strong className="text-emerald-400">
                  {dividendoFinalProjetado.toLocaleString("pt-BR", {
                    style: "currency",
                    currency: "BRL",
                  })}
                  /mês
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Aporte mensal</span>
                  <span className="text-slate-200 font-medium">
                    R$ {aporteMensal}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2000}
                  step={50}
                  value={aporteMensal}
                  onChange={(e) => setAporteMensal(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Prazo</span>
                  <span className="text-slate-200 font-medium">
                    {prazoMeses} meses
                  </span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={60}
                  step={6}
                  value={prazoMeses}
                  onChange={(e) => setPrazoMeses(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>

              <div>
                <div className="flex justify-between text-slate-400 mb-1">
                  <span>Meta mensal</span>
                  <span className="text-slate-200 font-medium">
                    R$ {metaMensal}
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={500}
                  step={10}
                  value={metaMensal}
                  onChange={(e) => setMetaMensal(Number(e.target.value))}
                  className="w-full accent-sky-500"
                />
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dadosProjecao}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="mes" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) =>
                      val.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: "BRL",
                      })
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="dividendo"
                    name="Dividendo Projetado"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="meta"
                    name="Meta Mensal"
                    stroke="#38bdf8"
                    fill="none"
                    strokeDasharray="4 4"
                    strokeWidth={1.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col">
            <h2 className="text-base font-semibold text-slate-100">
              Concentração por Tipo
            </h2>
            <p className="text-xs text-slate-400 mb-3">
              Ajuste o tipo direto na tabela se precisar.
            </p>
            {dadosConcentracao.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center">
                Adicione FIIs para ver o gráfico de distribuição.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={dadosConcentracao}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                    >
                      {dadosConcentracao.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={CORES_TIPO[entry.name as TipoFii]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                      formatter={(val: number) =>
                        val.toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })
                      }
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
