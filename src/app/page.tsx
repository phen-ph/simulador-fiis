"use client";

import { useState } from "react";
import { Plus, Trash2, TrendingUp, AlertCircle, CheckCircle2, Clock } from "lucide-react";

interface DividendoItem {
  rate: number;
  relatedTo: string;
  paymentDate: string;
}

interface FiiCarteira {
  ticker: string;
  nome: string;
  tipo: string;
  precoAtual: number;
  precoMedio: number;
  cotas: number;
  ultimoDividendo: number;
  mediaDividendo12m: number;
  magicNumber: number;
}

export default function Home() {
  const [tickerInput, setTickerInput] = useState("");
  const [cotasInput, setCotasInput] = useState("10");
  const [precoMedioInput, setPrecoMedioInput] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carteira, setCarteira] = useState<FiiCarteira[]>([]);

  async function adicionarFii(e: React.FormEvent) {
    e.preventDefault();
    const symbol = tickerInput.trim().toUpperCase();
    if (!symbol) return;

    setCarregando(true);
    setErro(null);

    try {
      const res = await fetch(`/api/fii/${symbol}`);
      if (!res.ok) {
        throw new Error(`FII "${symbol}" não encontrado.`);
      }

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

      const novoItem: FiiCarteira = {
        ticker: data.ticker,
        nome: data.nome,
        tipo: data.tipo ?? "Tijolo",
        precoAtual,
        precoMedio,
        cotas,
        ultimoDividendo: ultimoDiv,
        mediaDividendo12m: mediaDiv,
        magicNumber,
      };

      setCarteira((prev) => {
        const semDuplicado = prev.filter((item) => item.ticker !== novoItem.ticker);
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

  function removerFii(ticker: string) {
    setCarteira((prev) => prev.filter((item) => item.ticker !== ticker));
  }

  const totalInvestido = carteira.reduce(
    (acc, item) => acc + item.precoAtual * item.cotas,
    0
  );
  const dividendoMensalTotal = carteira.reduce(
    (acc, item) => acc + item.ultimoDividendo * item.cotas,
    0
  );
  const dyMensalCarteira =
    totalInvestido > 0 ? (dividendoMensalTotal / totalInvestido) * 100 : 0;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Cabeçalho */}
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 border-b border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2 text-emerald-400">
              <TrendingUp className="w-7 h-7" />
              Simulador de FIIs
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Consulte dividendos em tempo real, calcule o seu Magic Number e acompanhe a concentração da carteira.
            </p>
          </div>
        </header>

        {/* Cards de Resumo */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Património Simulado</p>
            <p className="text-2xl font-bold mt-1">
              {totalInvestido.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Dividendo Mensal Estimado</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1">
              {dividendoMensalTotal.toLocaleString("pt-BR", {
                style: "currency",
                currency: "BRL",
              })}
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Yield Mensal Médio</p>
            <p className="text-2xl font-bold text-sky-400 mt-1">
              {dyMensalCarteira.toFixed(2)}%
            </p>
          </div>
        </section>

        {/* Formulário de Adição */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <form onSubmit={adicionarFii} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Ticker do FII</label>
              <input
                type="text"
                placeholder="Ex: MXRF11"
                value={tickerInput}
                onChange={(e) => setTickerInput(e.target.value)}
                className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm uppercase focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Qtd. de Cotas</label>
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
              {carregando ? "A buscar..." : "Adicionar FII"}
            </button>
          </form>

          {erro && (
            <p className="text-rose-400 text-xs mt-3 flex items-center gap-1">
              <AlertCircle className="w-4 h-4" /> {erro}
            </p>
          )}
        </section>

        {/* Tabela da Carteira */}
        <section className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          {carteira.length === 0 ? (
            <div className="p-8 text-center text-slate-400 text-sm">
              Adicione um FII acima (por exemplo, <strong className="text-slate-200">MXRF11</strong>) para iniciar a simulação.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-950/60 text-slate-400 text-xs uppercase border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">FII</th>
                    <th className="px-4 py-3">Preço Atual</th>
                    <th className="px-4 py-3">Cotas</th>
                    <th className="px-4 py-3">Último Div.</th>
                    <th className="px-4 py-3">Magic Number</th>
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

                    return (
                      <tr key={item.ticker} className="hover:bg-slate-800/40">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-100">{item.ticker}</div>
                          <div className="text-xs text-slate-400">{item.tipo}</div>
                        </td>
                        <td className="px-4 py-3">
                          R$ {item.precoAtual.toFixed(2).replace(".", ",")}
                        </td>
                        <td className="px-4 py-3">{item.cotas}</td>
                        <td className="px-4 py-3 text-emerald-400 font-medium">
                          R$ {item.ultimoDividendo.toFixed(3).replace(".", ",")}
                        </td>
                        <td className="px-4 py-3">
                          {item.magicNumber > 0 ? `${item.magicNumber} cotas` : "-"}
                        </td>
                        <td className="px-4 py-3">{peso.toFixed(1)}%</td>
                        <td className="px-4 py-3">
                          {concentrado ? (
                            <span className="inline-flex items-center gap-1 text-xs text-amber-400 bg-amber-400/10 px-2 py-1 rounded-full">
                              <AlertCircle className="w-3.5 h-3.5" /> Equilibrar
                            </span>
                          ) : abaixoDoPM ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-full">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Abaixo do PM
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs text-slate-300 bg-slate-800 px-2 py-1 rounded-full">
                              <Clock className="w-3.5 h-3.5" /> Aguardar / Manter
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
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
      </div>
    </main>
  );
}
