import { NextResponse } from "next/server";

interface NoticiaItem {
  titulo: string;
  link: string;
  data: string;
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ ticker: string }> }
) {
  const { ticker } = await context.params;
  const symbol = ticker.toUpperCase().trim();

  if (!symbol) {
    return NextResponse.json({ noticias: [] });
  }

  try {
    const query = encodeURIComponent(
      `${symbol} FII dividendo OR queda OR fato relevante OR inquilino OR desdobramento`
    );
    const rssUrl = `https://news.google.com/rss/search?q=${query}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;

    const res = await fetch(rssUrl, {
      next: { revalidate: 1800 }, // cache por 30 minutos
    });

    if (!res.ok) {
      return NextResponse.json({ noticias: [] });
    }

    const xml = await res.text();
    const items = xml.match(/<item>([\s\S]*?)<\/item>/g) ?? [];

    const noticias: NoticiaItem[] = items.slice(0, 4).map((item) => {
      const titleMatch = item.match(/<title>([\s\S]*?)<\/title>/);
      const linkMatch = item.match(/<link>([\s\S]*?)<\/link>/);
      const pubDateMatch = item.match(/<pubDate>([\s\S]*?)<\/pubDate>/);

      const tituloBruto = titleMatch?.[1] ?? "";
      const titulo = tituloBruto
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();

      const link = (linkMatch?.[1] ?? "").trim();
      const dataBruta = pubDateMatch?.[1] ? new Date(pubDateMatch[1]) : null;
      const data =
        dataBruta && !isNaN(dataBruta.getTime())
          ? dataBruta.toLocaleDateString("pt-BR")
          : "";

      return { titulo, link, data };
    });

    return NextResponse.json({ ticker: symbol, noticias });
  } catch {
    return NextResponse.json({ ticker: symbol, noticias: [] });
  }
}
