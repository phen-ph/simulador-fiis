import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function classificarTipo(nome: string, sector?: string | null): string {
  const texto = `${nome} ${sector ?? ""}`.toLowerCase();

  if (texto.includes("fof") || texto.includes("fundo de fundos")) {
    return "FOF";
  }

  if (
    texto.includes("receb") ||
    texto.includes("cri ") ||
    texto.includes("crédito") ||
    texto.includes("credito") ||
    texto.includes("papel") ||
    texto.includes("dívida") ||
    texto.includes("divida") ||
    texto.includes("maxi renda") ||
    texto.includes("kinea rendimentos")
  ) {
    return "Papel";
  }

  if (texto.includes("híbrido") || texto.includes("hibrido") || texto.includes("multiestrat")) {
    return "Híbrido";
  }

  if (
    texto.includes("log") ||
    texto.includes("galp") ||
    texto.includes("shop") ||
    texto.includes("laje") ||
    texto.includes("corporat") ||
    texto.includes("varejo") ||
    texto.includes("renda urbana") ||
    texto.includes("hotel") ||
    texto.includes("educac") ||
    texto.includes("hospital") ||
    texto.includes("agência") ||
    texto.includes("agencia")
  ) {
    return "Tijolo";
  }

  return "Híbrido";
}

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const token = process.env.BRAPI_TOKEN;
  const url = `https://brapi.dev/api/quote/list?type=fund&token=${token}`;
  const res = await fetch(url, { cache: "no-store" });

  if (!res.ok) {
    const text = await res.text();
    return NextResponse.json({ ok: false, statusBrapi: res.status, erro: text.slice(0, 200) }, { status: 500 });
  }

  const json = await res.json();
  const funds = json.stocks ?? [];

  const rows = funds.map((f: any) => {
    const nome = String(f.name ?? f.stock);
    return {
      ticker: String(f.stock).toUpperCase().trim(),
      nome,
      tipo: classificarTipo(nome, f.sector),
      segmento: f.sector ?? null,
      ultimo_preco: f.close ?? null,
      atualizado_em: new Date().toISOString(),
    };
  });

  const { error } = await supabase
    .from("fiis_catalogo")
    .upsert(rows, { onConflict: "ticker" });

  if (error) {
    return NextResponse.json({ ok: false, erroSupabase: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    totalAtualizados: rows.length,
    executadoEm: new Date().toISOString(),
  });
}
