import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const MAP_SEGMENTO = [
  { apiValue: "tijolo", label: "Tijolo" },
  { apiValue: "papel", label: "Papel" },
  { apiValue: "hibrido", label: "Híbrido" },
  { apiValue: "fof", label: "FOF" },
] as const;

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  const token = process.env.BRAPI_TOKEN;
  let totalAtualizados = 0;
  const detalhes: any[] = [];

  for (const seg of MAP_SEGMENTO) {
    const url = `https://brapi.dev/api/quote/list?type=fund&segmentType=${seg.apiValue}&token=${token}`;
    const res = await fetch(url, { cache: "no-store" });

    if (!res.ok) {
      const text = await res.text();
      detalhes.push({ segmento: seg.label, statusBrapi: res.status, erroBrapi: text.slice(0, 200) });
      continue;
    }

    const json = await res.json();
    const funds = json.stocks ?? [];

    if (funds.length === 0) {
      detalhes.push({ segmento: seg.label, statusBrapi: res.status, qtdRecebida: 0 });
      continue;
    }

    const rows = funds.map((f: any) => ({
      ticker: String(f.stock).toUpperCase().trim(),
      nome: f.name ?? f.stock,
      tipo: seg.label,
      segmento: f.sector ?? null,
      ultimo_preco: f.close ?? null,
      atualizado_em: new Date().toISOString(),
    }));

    const { error } = await supabase
      .from("fiis_catalogo")
      .upsert(rows, { onConflict: "ticker" });

    if (error) {
      detalhes.push({ segmento: seg.label, qtdRecebida: rows.length, erroSupabase: error.message });
    } else {
      totalAtualizados += rows.length;
      detalhes.push({ segmento: seg.label, salvos: rows.length });
    }
  }

  return NextResponse.json({
    ok: true,
    totalAtualizados,
    detalhes,
    executadoEm: new Date().toISOString(),
  });
}
