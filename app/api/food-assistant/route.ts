import { NextResponse } from "next/server";

export const runtime = "nodejs";

type Citation = { title: string; url: string };
const requestBuckets = new Map<string, { start: number; count: number }>();

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "AI-помічник ще не налаштований. Додай OPENAI_API_KEY у змінні середовища хостингу." }, { status: 503 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const bucket = requestBuckets.get(ip);
  if (bucket && now - bucket.start < 60 * 60 * 1000 && bucket.count >= 12) return NextResponse.json({ error: "Забагато AI-запитів за короткий час. Спробуй пізніше." }, { status: 429 });
  requestBuckets.set(ip, bucket && now - bucket.start < 60 * 60 * 1000 ? { ...bucket, count: bucket.count + 1 } : { start: now, count: 1 });

  let payload: { question?: string; profile?: Record<string, unknown> };
  try { payload = await request.json(); }
  catch { return NextResponse.json({ error: "Некоректний запит." }, { status: 400 }); }
  const question = typeof payload.question === "string" ? payload.question.trim().slice(0, 1200) : "";
  if (question.length < 4) return NextResponse.json({ error: "Напиши конкретне запитання про харчування або рецепти." }, { status: 400 });

  const profile = payload.profile && typeof payload.profile === "object" ? payload.profile : {};
  const safeProfile = Object.fromEntries(Object.entries(profile).filter(([key, value]) => ["age", "diet", "allergies", "dislikes", "goal", "favoriteFoods", "dailyBudget"].includes(key) && typeof value === "string").map(([key, value]) => [key, String(value).slice(0, 250)]));
  const age = Number(safeProfile.age);
  const weightLossRequest = /схуд|похуд|втрат\w* ваг|дефіцит калор|калор\w*\s+менш/iu.test(question);
  if ((!Number.isFinite(age) || age < 18) && weightLossRequest) {
    return NextResponse.json({ answer: "Я не надаю підліткам порад або рецептів для схуднення. Можу допомогти знайти звичайну збалансовану страву за продуктами, смаком і часом. Якщо тебе турбує харчування чи здоров’я, поговори з дорослим, якому довіряєш, або медичним фахівцем.", citations: [], verifiedAcrossSources: false, sourceCount: 0 });
  }
  const prompt = `Ти — AI-помічник FoodBook із доступом до інтернет-пошуку. Відповідай українською. Запит користувача: ${question}\n\nДобровільні налаштування профілю: ${JSON.stringify(safeProfile)}\n\nЗавжди виконай вебпошук. Для фактів про поживність, харчову безпеку або здоров’я зістав щонайменше три незалежні надійні джерела, якщо вони доступні. Віддавай перевагу офіційним державним і університетським ресурсам та рецензованим публікаціям. Пояснюй розбіжності та обмеження джерел. Якщо просять рецепт, подай доступні інгредієнти й прості покрокові інструкції для початківця із часом, температурою/рівнем нагріву та ознаками готовності. Не вигадуй джерела, точні ціни, медичні рекомендації чи цифри БЖВ; нутрієнти й ціни позначай як приблизні. Не діагностуй і не призначай дієт. Для профілю молодше 18 років або без вказаного віку не давай порад щодо схуднення, обмеження калорій чи зміни ваги; натомість запропонуй звичайну збалансовану страву без цілей щодо ваги. Якщо трьох незалежних джерел не знайдено, скажи про це прямо. Відповідай практично, стисло, з посиланнями на використані джерела.`;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-6.2-astra", tools: [{ type: "web_search", search_context_size: "high", user_location: { type: "approximate", country: "UA" } }], tool_choice: "required", input: prompt, max_output_tokens: 1400 }),
      signal: AbortSignal.timeout(90000),
    });
    const result = await response.json();
    if (!response.ok) return NextResponse.json({ error: result.error?.message || "AI-сервіс тимчасово недоступний." }, { status: 502 });
    const answer = String(result.output_text || (result.output ?? []).filter((item: { type?: string }) => item.type === "message").flatMap((item: { content?: { type?: string; text?: string }[] }) => (item.content ?? []).filter((content) => content.type === "output_text").map((content) => content.text ?? "")).join("\n")).trim();
    const citations: Citation[] = [];
    for (const item of result.output ?? []) for (const content of item.content ?? []) for (const annotation of content.annotations ?? []) {
      const citation = annotation.url_citation;
      if (citation?.url && !citations.some((entry) => entry.url === citation.url)) citations.push({ title: citation.title || new URL(citation.url).hostname, url: citation.url });
    }
    const domains = new Set(citations.map((citation) => { try { return new URL(citation.url).hostname.replace(/^www\./, ""); } catch { return ""; } }).filter(Boolean));
    return NextResponse.json({ answer, citations, verifiedAcrossSources: domains.size >= 3, sourceCount: domains.size });
  } catch {
    return NextResponse.json({ error: "Не вдалося з’єднатися з AI-сервісом. Спробуй ще раз трохи пізніше." }, { status: 502 });
  }
}
