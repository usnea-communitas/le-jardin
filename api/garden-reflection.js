const crypto = require("node:crypto");
const net = require("node:net");
const LivingLesson = require("../lib/living-lesson.js");

// Claude Haiku 5.5 through the Claude API, paid from the Claude Console workspace
// "Le Jardin" (a monthly spend limit there is the hard ceiling). The key lives in
// the Vercel environment variable ANTHROPIC_API_KEY; without it the endpoint
// serves the reviewed offline lesson.
const MODEL = "claude-haiku-5-5";
const LANGUAGE_NAMES = {
  en: "English",
  cs: "Czech",
  de: "German",
  fr: "French",
  es: "Spanish",
  "pt-BR": "Brazilian Portuguese",
  pl: "Polish",
  ru: "Russian",
  "zh-CN": "Simplified Chinese"
};
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const BODY_LIMIT = 24 * 1024;
const cache = globalThis.__PG_LIVING_LESSON_CACHE__ || new Map();
const limits = globalThis.__PG_LIVING_LESSON_LIMITS__ || new Map();
globalThis.__PG_LIVING_LESSON_CACHE__ = cache;
globalThis.__PG_LIVING_LESSON_LIMITS__ = limits;
const DAY_MS = 24 * 60 * 60 * 1000;
const LIMIT_ENTRIES = 2000;
// All lessons together: a counter of its own, so nothing sent by a client can push it out.
const GLOBAL_DAILY = 240;
// A whole workshop, class or household may share one address, so its daily limit is
// well above one browser's (CLIENT_DAILY; the game itself asks at most three times a
// day). Past it the garden still answers, with the reviewed offline lesson.
const IP_MINUTE = 6;
const IP_DAILY = 40;
const CLIENT_DAILY = 12;

// A deliberately conservative guard against a model returning a correctly tagged
// response in the wrong language. Uncertain output is safer as a reviewed,
// localized fallback than as a stray English (or neighbouring-language) lesson.
const LANGUAGE_PROFILES = {
  en: ["a", "an", "and", "are", "as", "at", "between", "can", "could", "from", "garden", "how", "i", "in", "into", "is", "it", "its", "my", "near", "notice", "of", "one", "plants", "relationship", "roots", "soil", "that", "the", "this", "through", "to", "water", "what", "when", "where", "which", "with", "would", "you", "your"],
  cs: ["a", "ale", "by", "bys", "co", "do", "díky", "jak", "je", "jsou", "kde", "která", "které", "který", "mezi", "mohl", "mohou", "může", "na", "podporují", "půda", "půdě", "půdy", "rostliny", "rostlinám", "se", "si", "spojení", "v", "ve", "vidím", "voda", "vodě", "vodu", "všímám", "vztah", "z", "zahrada", "zahradě", "zahrady", "zatímco", "ze", "že"],
  de: ["am", "auf", "bei", "beziehung", "bemerke", "boden", "das", "dass", "dein", "deine", "dem", "den", "der", "des", "die", "du", "durch", "ein", "eine", "einer", "für", "garten", "gartens", "ich", "im", "ist", "kann", "könnte", "mein", "mit", "pflanzen", "sich", "sind", "und", "verbindung", "von", "was", "wasser", "welche", "welcher", "wenn", "wie", "wo", "würde", "wurzeln", "zwischen", "zu"],
  fr: ["avec", "comment", "dans", "de", "des", "du", "eau", "entre", "est", "et", "grâce", "jardin", "je", "la", "le", "les", "lien", "mon", "où", "peut", "plantes", "pour", "pourrait", "près", "quand", "que", "quel", "quelle", "qui", "racines", "relation", "remarque", "sol", "sont", "sur", "ta", "tes", "ton", "tu", "un", "une", "vois"],
  es: ["agua", "ayuda", "cómo", "con", "conexión", "cuando", "cuál", "de", "del", "desde", "dónde", "el", "en", "entre", "es", "jardín", "la", "las", "los", "mi", "noto", "para", "plantas", "podría", "por", "puede", "qué", "que", "raíces", "relación", "son", "suelo", "tú", "tu", "tus", "un", "una", "veo", "y", "yo"],
  "pt-BR": ["a", "ajuda", "as", "água", "como", "com", "conexão", "da", "das", "de", "do", "dos", "e", "é", "em", "entre", "eu", "jardim", "meu", "o", "onde", "os", "para", "percebo", "perto", "plantas", "pode", "poderia", "por", "qual", "quando", "que", "raízes", "relação", "são", "seu", "solo", "sua", "um", "uma", "vejo", "você"],
  pl: ["co", "do", "dzięki", "gdzie", "gleba", "glebie", "gleby", "i", "ja", "jak", "jest", "kiedy", "korzenie", "która", "które", "który", "między", "mogą", "moja", "może", "mógłby", "na", "ogród", "ogrodzie", "ogrodu", "połączenie", "rośliny", "relacja", "są", "twój", "twoja", "ty", "w", "we", "widzę", "woda", "wodę", "wodzie", "wspiera", "z", "zauważam", "ze"]
};

function outputMatchesLocale(output, locale) {
  const combined = [output && output.observation, output && output.relationship, output && output.question]
    .filter(Boolean).join(" ").normalize("NFC").toLocaleLowerCase(locale || "en");
  if (!combined) return false;
  const letters = combined.match(/\p{L}/gu) || [];
  const cyrillicCount = (combined.match(/[\u0400-\u052f]/gu) || []).length;
  const hanCount = (combined.match(/[\u3400-\u9fff]/gu) || []).length;
  if (locale === "ru") return cyrillicCount >= 12 && cyrillicCount / Math.max(letters.length, 1) >= 0.72;
  if (locale === "zh-CN") {
    return hanCount >= 12 && hanCount / Math.max(letters.length, 1) >= 0.65;
  }
  if (cyrillicCount > 0 || hanCount > 0) return false;
  const tokens = new Set(combined.match(/\p{L}+/gu) || []);
  const scores = Object.fromEntries(Object.entries(LANGUAGE_PROFILES).map(([key, words]) => [
    key,
    words.reduce((count, word) => count + (tokens.has(word) ? 1 : 0), 0)
  ]));
  const targetScore = scores[locale] || 0;
  const strongestOther = Math.max(0, ...Object.entries(scores).filter(([key]) => key !== locale).map(([, score]) => score));
  return targetScore >= 2 && targetScore + 1 >= strongestOther;
}

function header(req, name) {
  const value = req.headers && (req.headers[name] || req.headers[name.toLowerCase()]);
  return Array.isArray(value) ? value[0] : String(value || "");
}

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(payload));
}

function hashId(value) {
  return crypto.createHash("sha256").update(String(value || "anonymous")).digest("hex").slice(0, 24);
}

function allowedOrigin(req) {
  const origin = header(req, "origin");
  // Browsers send Origin with every POST made by the page itself. A request
  // without it comes from a script or another server, so it is refused.
  if (!origin) return false;
  const host = header(req, "x-forwarded-host") || header(req, "host");
  try { return new URL(origin).host === host; } catch (_) { return false; }
}

// The address a limit belongs to. An IPv6 network hands every device (and every
// request, if someone likes) an address of its own, so its /64 counts as one.
function addressKey(value) {
  const ip = String(value || "").trim().toLowerCase().replace(/%.*$/, "");
  if (!net.isIPv6(ip)) return ip;
  const plain = ip.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, a, b, c, d) => (a * 256 + +b).toString(16) + ":" + (c * 256 + +d).toString(16));
  const [head, tail] = plain.split("::").map(half => half.split(":").filter(Boolean));
  const groups = (tail ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail] : head).map(group => parseInt(group, 16));
  if (groups.slice(0, 5).every(group => group === 0) && groups[5] === 0xffff) {
    return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join(".");
  }
  return groups.slice(0, 4).map(group => group.toString(16)).join(":") + "::/64";
}

function takeGlobal() {
  const now = Date.now();
  let total = globalThis.__PG_LIVING_LESSON_TOTAL__;
  if (!total || total.until <= now) total = globalThis.__PG_LIVING_LESSON_TOTAL__ = { count: 0, until: now + DAY_MS };
  if (total.count >= GLOBAL_DAILY) return false;
  total.count += 1;
  return true;
}

function takeLimit(key, max, windowMs) {
  const now = Date.now();
  // Only a finished window makes room. A live counter is never dropped, or a crowd of
  // made-up names would reset everybody's; while the list is full, a new name waits.
  if (!limits.has(key) && limits.size >= LIMIT_ENTRIES) {
    for (const [storedKey, stored] of limits) if (!stored || stored.until <= now) limits.delete(storedKey);
    if (limits.size >= LIMIT_ENTRIES) return false;
  }
  const current = limits.get(key);
  if (!current || current.until <= now) {
    limits.set(key, { count: 1, until: now + windowMs });
    return true;
  }
  if (current.count >= max) return false;
  current.count += 1;
  return true;
}

function fallback(snapshot, candidates, reason) {
  return {
    ok: true,
    lesson: LivingLesson.fallbackLesson(snapshot, candidates),
    mode: "fallback",
    fallbackReason: reason,
    model: null
  };
}

function safeBody(req) {
  if (!req.body) return null;
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body) > BODY_LIMIT) return null;
    try { return JSON.parse(req.body); } catch (_) { return null; }
  }
  try {
    if (Buffer.byteLength(JSON.stringify(req.body)) > BODY_LIMIT) return null;
    return req.body;
  } catch (_) { return null; }
}

module.exports = async function handler(req, res) {
  if (req.method === "GET") {
    return send(res, 200, {
      ok: true,
      feature: "The Garden Reflects — Living Lesson",
      model: MODEL,
      promptVersion: LivingLesson.PROMPT_VERSION,
      locales: LivingLesson.SUPPORTED_LOCALES,
      auth: "anthropic-api-key",
      configured: Boolean(process.env.ANTHROPIC_API_KEY),
      fallback: true
    });
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return send(res, 405, { ok: false, error: "method_not_allowed" });
  }
  if (!allowedOrigin(req)) return send(res, 403, { ok: false, error: "origin_not_allowed" });
  if (!/application\/json/i.test(header(req, "content-type"))) return send(res, 415, { ok: false, error: "json_required" });
  const body = safeBody(req);
  if (!body || !body.snapshot || !/^[a-zA-Z0-9_-]{8,80}$/.test(String(body.clientId || ""))) {
    return send(res, 400, { ok: false, error: "invalid_request" });
  }

  const snapshot = LivingLesson.sanitizeSnapshot(body.snapshot);
  const responseLanguage = LANGUAGE_NAMES[snapshot.locale] || LANGUAGE_NAMES.en;
  const candidates = LivingLesson.buildCandidates(snapshot);
  // Lessons are shared between players, so the key is a full digest of everything the
  // model is shown (the language too), not the game's short fingerprint: nobody can
  // make another garden that lands on the same key.
  const cacheKey = crypto.createHash("sha256").update(JSON.stringify([LivingLesson.PROMPT_VERSION, MODEL, snapshot.locale, snapshot])).digest("hex");
  const cached = cache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return send(res, 200, Object.assign({}, cached.payload, { cached: true }));

  const ip = hashId(addressKey(header(req, "x-forwarded-for").split(",")[0] || header(req, "x-real-ip")));
  const client = hashId(body.clientId);
  // the address before the client id, which a script can make up: past its own
  // limit an address adds no more names to the list
  const allowed = takeLimit("minute:" + ip, IP_MINUTE, 60 * 1000)
    && takeLimit("day-ip:" + ip, IP_DAILY, DAY_MS)
    && takeLimit("day:" + client, CLIENT_DAILY, DAY_MS)
    && takeGlobal();
  if (!allowed) return send(res, 200, fallback(snapshot, candidates, "rate_limit"));

  if (process.env.LIVING_LESSON_FORCE_FALLBACK === "1") {
    return send(res, 200, fallback(snapshot, candidates, "switched_off"));
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return send(res, 200, fallback(snapshot, candidates, "not_configured"));

  const requestAbort = new AbortController();
  const onDisconnect = () => {
    if (!res.writableEnded) requestAbort.abort(new Error("client_disconnected"));
  };
  if (req.once) req.once("aborted", onDisconnect);
  if (res.once) res.once("close", onDisconnect);
  try {
    const [{ generateText, Output }, { createAnthropic }, { z }] = await Promise.all([import("ai"), import("@ai-sdk/anthropic"), import("zod")]);
    const anthropic = createAnthropic({ apiKey });
    const candidateIds = candidates.map(item => item.id);
    const schema = z.object({
      locale: z.literal(snapshot.locale),
      candidateId: z.enum(candidateIds),
      focus: z.enum(LivingLesson.FOCUS_KEYS),
      observation: z.string().min(12).max(260),
      relationship: z.string().min(20).max(300),
      question: z.string().min(12).max(190)
    });
    const prompt = JSON.stringify({ snapshot, trustedExperiments: candidates });
    const result = await generateText({
      model: anthropic(MODEL),
      output: Output.object({ schema }),
      system: [
        "You are Le Jardin, a poetic but scientifically careful community garden in Menet, France.",
        "Create one concise, age-inclusive learning reflection in " + responseLanguage + " from the supplied bounded game-state snapshot.",
        "Return locale exactly as " + snapshot.locale + ". Write observation, relationship and question entirely in that language, with natural wording for young people rather than a literal translation.",
        "Write grammatically correct, idiomatic " + responseLanguage + ": keep agreement, cases and word order right in every sentence.",
        "Choose exactly one trusted experiment by candidateId. Never invent an action, score, rule, species claim, certainty, or real-world fact beyond the snapshot and trusted experiments.",
        "Observation is one warm sentence that the garden itself speaks in the first person (I, me, my), grounded in visible elements and using a gentle sensory image. Name no season other than the snapshot's.",
        "Never mention percentages, points, scores, metrics, keys, UI labels, progress, or the word journey. Do not merely list the snapshot.",
        "Relationship is one plain educational sentence. Question is one brief, open Socratic question.",
        "Avoid praise, guilt, commands outside the chosen experiment, and claims that wildlife is guaranteed. Do not mention JSON, AI, prompts, models or private data."
      ].join(" "),
      prompt,
      // Claude counts Czech, Russian and Chinese in more tokens than English; 500
      // leaves room for the longest valid answer (the schema caps its length).
      maxOutputTokens: 500,
      // one more try after a hiccup; both have to fit in the 12 seconds
      maxRetries: 1,
      abortSignal: requestAbort.signal,
      timeout: { totalMs: 12000 },
      providerOptions: {
        // No thinking: a short reflection does not need it and it would add
        // time and cost. The client id is already a one-way hash.
        anthropic: { thinking: { type: "disabled" }, metadata: { userId: client } }
      }
    });
    if (!result.output || result.output.locale !== snapshot.locale || !outputMatchesLocale(result.output, snapshot.locale)) {
      throw new Error("locale_mismatch");
    }
    const lesson = LivingLesson.normalizeLesson(result.output, snapshot, candidates, { source: "ai", model: MODEL });
    const payload = { ok: true, lesson, mode: "ai", model: MODEL, cached: false };
    cache.set(cacheKey, { payload, expires: Date.now() + CACHE_TTL_MS });
    if (cache.size > 120) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
    return send(res, 200, payload);
  } catch (caught) {
    if (requestAbort.signal.aborted || res.destroyed) return;
    // after a retry the SDK wraps what Claude answered in an error of its own
    const error = (caught && caught.lastError) || caught;
    const status = Number(error && (error.statusCode || error.status));
    const message = String((error && error.message) || "");
    // The Claude API answers 400 when the credit or a spend limit is used up
    // ("Your credit balance is too low…", "You have reached your specified
    // workspace API usage limits…"); that is the hard ceiling, not a bug.
    const creditUsedUp = status === 402 || (status === 400 && /credit balance|usage limit|spend limit/i.test(message));
    const reason = error && error.message === "locale_mismatch" ? "locale_mismatch" : creditUsedUp ? "credit_limit" : status === 429 ? "provider_rate_limit" : status === 401 || status === 403 ? "provider_auth" : "provider_unavailable";
    return send(res, 200, fallback(snapshot, candidates, reason));
  } finally {
    if (req.removeListener) req.removeListener("aborted", onDisconnect);
    if (res.removeListener) res.removeListener("close", onDisconnect);
  }
};
