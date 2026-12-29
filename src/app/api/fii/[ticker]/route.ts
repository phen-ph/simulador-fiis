import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await params;
  const symbol = ticker.toUpperCase().trim();
  const token = process.env.BRAPI_TOKEN;

  // 1. Busca o tipo salvo no Supabase
  const { data: catalogo } = await supabase
    .from("fiis_catalogo")
    .select("tipo, nome, segmento")
    .eq("ticker", symbol)
    .maybeSingle();

  // 2. Busca cotação e dividendos na brapi.dev (cache de 1 hora)
  const url = `https://brapi.dev/api/quote/${symbol}?range=1y&interval=1mo&dividends=true&token=${token}`;
  const res = await fetch(url, { next: { revalidate: 3600 } });

  if (!res.ok) {
    return NextResponse.json({ error: "FII não encontrado" }, { status: 404 });
  }

  const json = await res.json();
  const asset = json.results?.[0];

  return NextResponse.json({
    ticker: symbol,
    nome: catalogo?.nome ?? asset?.longName ?? symbol,
    tipo: catalogo?.tipo ?? "Tijolo",
    segmento: catalogo?.segmento ?? null,
    precoAtual: asset?.regularMarketPrice ?? 0,
    dividendosRecentes: asset?.dividendsData?.cashDividends?.slice(0, 12) ?? [],
  });
}