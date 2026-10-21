#!/usr/bin/env node
/**
 * Builds the default curriculum ("Mein Ilmihal / Moj ilmihal") from the
 * vendored content in content/ilmihal/.
 *
 * Outputs:
 *   apps/web/public/lessons/ilmihal/*.svg      illustrations (from graphics.js)
 *   supabase/migrations/<ts>_ilmihal_default_curriculum.sql
 *                                               curriculum data + install function
 *
 * Lessons become plain BlockNote blocks (headings, paragraphs, lists, quotes,
 * tables, toggles, images, audio) so teachers can edit them in the normal
 * lesson editor. German is the base lesson, Bosnian a translation.
 *
 * Run: node scripts/ilmihal/build.mjs [migration-path]
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const SRC = path.join(ROOT, "content/ilmihal");
const SVG_DIR = path.join(ROOT, "apps/web/public/lessons/ilmihal");
const SVG_URL = "/lessons/ilmihal";
// Pass a path to write a new migration for a later content update.
const MIGRATION = path.resolve(
  ROOT,
  process.argv[2] ?? "supabase/migrations/20261021210000_ilmihal_default_curriculum.sql",
);

const LOCALES = ["de", "bs"];
// Front matter that only makes sense in the printed book.
const SKIP_TOPICS = new Set(["o-knjizi", "napredak"]);

const readJson = (p) => JSON.parse(fs.readFileSync(path.join(SRC, p), "utf8"));
const book = readJson("book.json");
const SURAH_META = readJson("surahs.json");
const QURAN = readJson("quran.json");

/* ------------------------------------------------------------------ */
/* Illustrations                                                       */
/* ------------------------------------------------------------------ */

const gctx = { window: {} };
vm.createContext(gctx);
vm.runInContext(fs.readFileSync(path.join(SRC, "graphics.js"), "utf8"), gctx);
const SVG = gctx.window.SVG;

const figTx = (lang) => (v) => {
  if (v == null) return "";
  if (Array.isArray(v)) return lang === "de" ? v[0] : v[1];
  if (typeof v === "object") return v[lang] ?? v.bs ?? v.de ?? "";
  return v;
};
const renderFig = (name, lang) => SVG[name]({ lang, tx: figTx(lang) });

fs.rmSync(SVG_DIR, { recursive: true, force: true });
fs.mkdirSync(SVG_DIR, { recursive: true });
const written = new Map(); // file name -> svg

// The book's fonts are not available inside an <img>; use a common sans-serif
// stack so labels do not fall back to a serif face.
const SANS = "Nunito, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const fixFonts = (svg) =>
  svg.replace(/font-family="(?:'Baloo 2', )?Nunito, 'Ilmihal Symbols', Amiri, sans-serif"/g, `font-family="${SANS}"`);

function writeSvg(file, rawSvg) {
  const svg = fixFonts(rawSvg);
  const prev = written.get(file);
  if (prev !== undefined && prev !== svg) throw new Error(`svg name clash: ${file}`);
  if (prev === undefined) {
    fs.writeFileSync(path.join(SVG_DIR, file), `<?xml version="1.0" encoding="UTF-8"?>\n${svg}\n`);
    written.set(file, svg);
  }
  return `${SVG_URL}/${file}`;
}

const viewBoxWidth = (svg) => Number(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(svg)?.[1] ?? 100);

/** One figure as a file; language-specific only when its text differs. */
function figFile(name, lang) {
  if (!SVG[name]) throw new Error(`unknown figure ${name}`);
  const de = renderFig(name, "de");
  const bs = renderFig(name, "bs");
  const svg = lang === "de" ? de : bs;
  const file = de === bs ? `${name}.svg` : `${name}.${lang}.svg`;
  return { url: writeSvg(file, svg), width: viewBoxWidth(svg) };
}

/** Steps with pictures: one sheet with every picture and its number. */
function stepsSheet(key, steps, cols) {
  const n = steps.length;
  const c = Math.min(cols || 4, n);
  const rows = Math.ceil(n / c);
  const cell = 120;
  const cells = steps
    .map((s, i) => {
      const x = (i % c) * cell;
      const y = Math.floor(i / c) * cell;
      const inner = renderFig(s.fig, "de").replace("<svg ", `<svg x="${x + 12}" y="${y + 12}" width="100" height="100" `);
      return `<rect x="${x + 4}" y="${y + 4}" width="${cell - 8}" height="${cell - 8}" rx="16" fill="#f4f8fb"/>${inner}` +
        `<circle cx="${x + 22}" cy="${y + 22}" r="13" fill="#1ba39c"/>` +
        `<text x="${x + 22}" y="${y + 27.5}" text-anchor="middle" font-family="Nunito, Arial, sans-serif" font-weight="800" font-size="15" fill="#fff">${i + 1}</text>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c * cell} ${rows * cell}">${cells}</svg>`;
  return { url: writeSvg(`steps-${key}.svg`, svg), width: c * cell };
}

/* ------------------------------------------------------------------ */
/* BlockNote helpers                                                   */
/* ------------------------------------------------------------------ */

let idSeed = "";
let idCounter = 0;
const nextId = () => createHash("sha1").update(`${idSeed}:${idCounter++}`).digest("hex").slice(0, 20);

const BASE = { textColor: "default", backgroundColor: "default", textAlignment: "left" };

const sameStyles = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Merge neighbouring text runs that share the same styles. */
function mergeRuns(runs) {
  const out = [];
  for (const r of runs) {
    const prev = out[out.length - 1];
    if (prev && sameStyles(prev.styles, r.styles)) prev.text += r.text;
    else out.push({ ...r });
  }
  return out;
}

function blk(type, props, content, children = []) {
  const b = { id: nextId(), type, props, children };
  if (content !== undefined) b.content = Array.isArray(content) ? mergeRuns(content) : content;
  return b;
}

/** "**bold** and __italic__" -> BlockNote styled text. */
function inline(text, extra = {}) {
  const out = [];
  const re = /\*\*(.+?)\*\*|__(.+?)__/gs;
  let last = 0;
  let m;
  const push = (t, styles) => t && out.push({ type: "text", text: t, styles: { ...extra, ...styles } });
  while ((m = re.exec(text))) {
    push(text.slice(last, m.index), {});
    if (m[1] !== undefined) push(m[1], { bold: true });
    else push(m[2], { italic: true });
    last = m.index + m[0].length;
  }
  push(text.slice(last), {});
  return out;
}
const join = (...parts) => parts.flat().filter(Boolean);
const txt = (t, styles = {}) => (t ? [{ type: "text", text: t, styles }] : []);

const P = (content, props = {}) => blk("paragraph", { ...BASE, ...props }, content);
const H = (content, level = 2) => blk("heading", { ...BASE, level, isToggleable: false }, content);
const UL = (content, props = {}) => blk("bulletListItem", { ...BASE, ...props }, content);
const OL = (content, props = {}) => blk("numberedListItem", { ...BASE, ...props }, content);
// Info boxes are coloured paragraphs, not quotes: BlockNote draws quote text
// in a fixed grey that is unreadable on its dark-mode highlight colours.
const BOXP = (content, color) => P(content, { backgroundColor: color });
const TOGGLE = (content, children) => blk("toggleListItem", { ...BASE }, content, children);
const CHECK = (content) => blk("checkListItem", { ...BASE, checked: false }, content);
const AR = (text) => P(txt(text), { textAlignment: "right" });
const IMG = (url, caption, width) =>
  blk("image", {
    backgroundColor: "default",
    textAlignment: "center",
    name: url.split("/").pop(),
    url,
    caption: caption || "",
    showPreview: true,
    previewWidth: Math.round(Math.min(640, Math.max(220, width))),
  });
const AUDIO = (url, name, caption) =>
  blk("audio", { backgroundColor: "default", name, url, caption, showPreview: true });
const TABLE = (head, rows, lang) =>
  blk("table", { textColor: "default" }, {
    type: "tableContent",
    columnWidths: head.map(() => undefined),
    headerRows: 1,
    rows: [head, ...rows].map((r) => ({
      cells: r.map((c) => ({
        type: "tableCell",
        props: { ...BASE, colspan: 1, rowspan: 1 },
        content: inline(tx(c, lang)),
      })),
    })),
  });

/* ------------------------------------------------------------------ */
/* Ilmihal blocks -> BlockNote                                         */
/* ------------------------------------------------------------------ */

function tx(v, lang) {
  if (v == null) return "";
  if (Array.isArray(v)) return (lang === "de" ? v[0] : v[1]) ?? "";
  if (typeof v === "object") return v[lang] ?? v.bs ?? v.de ?? "";
  return String(v);
}

const L = (de, bs) => ({ de, bs });
const UI = {
  remember: L("Merke dir!", "Zapamti!"),
  know: L("Wusstest du?", "Da li si znao?"),
  tip: L("Tipp", "Savjet"),
  hadith: L("Der Prophet ﷺ sagte", "Poslanik ﷺ je rekao"),
  ayah: L("Allah sagt im Koran", "Allah u Kur’anu kaže"),
  warn: L("Achtung", "Pazi"),
  quiz: L("Teste dich!", "Provjeri svoje znanje!"),
  answer: L("Antwort", "Odgovor"),
  ayat: L("Verse", "ajeta"),
  surah: L("Sure", "Sura"),
  mekka: L("mekkanisch", "mekkanska"),
  medina: L("medinensisch", "medinska"),
  listen: L("Rezitation: Mishary Alafasy", "Učač: Mishary Alafasy"),
  transl: L("Übersetzung: Bubenheim & Elyas", "Prijevod: Besim Korkut"),
};

// Box kinds -> emoji + BlockNote background colour.
const BOX = {
  remember: ["⭐", "yellow"],
  know: ["💡", "blue"],
  tip: ["👍", "green"],
  hadith: ["💬", "orange"],
  ayah: ["📖", "green"],
  warn: ["⚠️", "red"],
};

const CONVERT = {
  p: (b, l) => [P(inline(tx(b.p, l)))],
  lead: (b, l) => [P(inline(tx(b.lead, l)))],
  h: (b, l) => [H(inline(tx(b.h, l)), 2)],

  list: (b, l) => b.list.map((i) => (b.style === "num" ? OL : UL)(inline(tx(i, l)))),

  cards: (b, l) =>
    b.cards.map((c) => {
      const title = inline(tx(c.title, l), { bold: true });
      const ar = c.ar ? txt(`  ${c.ar}`) : [];
      const text = tx(c.text, l) ? join(txt(" – "), inline(tx(c.text, l))) : [];
      return (b.numbered ? OL : UL)(join(title, ar, text));
    }),

  steps: (b, l, key) => {
    const out = [];
    if (b.steps.some((s) => s.fig)) {
      const withFig = b.steps.filter((s) => s.fig);
      if (withFig.length === b.steps.length) {
        const sheet = stepsSheet(`${key}-${b.id.replace(/^b_/, "")}`, b.steps, b.cols);
        out.push(IMG(sheet.url, "", sheet.width * 1.4));
      }
    }
    for (const s of b.steps) {
      const title = inline(tx(s.title, l), { bold: true });
      const text = tx(s.text, l) ? join(txt(" – "), inline(tx(s.text, l))) : [];
      out.push(OL(join(title, text)));
    }
    return out;
  },

  box: (b, l) => {
    const [emoji, color] = BOX[b.box] ?? ["💡", "gray"];
    const title = b.title ? tx(b.title, l) : tx(UI[b.box], l);
    const head = join(txt(`${emoji} `), inline(title, { bold: true }));
    const src = b.src ? join(txt("\n— "), inline(tx(b.src, l), { italic: true })) : [];
    const ar = b.ar ? txt(`\n${b.ar}`) : [];
    if (b.list) {
      return [
        BOXP(join(head, ar, src), color),
        ...b.list.map((i) => UL(inline(tx(i, l)), { backgroundColor: color })),
      ];
    }
    return [BOXP(join(head, ar, txt("\n"), inline(tx(b.text, l)), src), color)];
  },

  dua: (b, l) => {
    const d = b.dua;
    const out = [];
    const title = d.title ? tx(d.title, l) : "";
    if (title || d.count) out.push(H(join(txt("🤲 "), inline(title), d.count ? txt(` (${d.count})`) : []), 3));
    if (d.ar) out.push(AR(d.ar));
    out.push(P(inline(tx(d.tr, l), { bold: true })));
    if (d.mean) out.push(P(inline(tx(d.mean, l), { italic: true })));
    if (d.note) out.push(P(inline(tx(d.note, l)), { textColor: "gray" }));
    return out;
  },

  table: (b, l) => [TABLE(b.table.head, b.table.rows, l)],

  fig: (b, l) => {
    const f = figFile(b.fig, l);
    const scale = typeof b.w === "string" && b.w.endsWith("%") ? parseFloat(b.w) / 100 : 1;
    return [IMG(f.url, b.caption ? tx(b.caption, l) : "", f.width * 1.25 * scale)];
  },

  row: (b, l, key) => b.row.flatMap((col) => (Array.isArray(col) ? col : [col]).flatMap((x) => convert(x, l, key))),

  timeline: (b, l) => b.timeline.map((e) => UL(join(inline(tx(e.y, l), { bold: true }), txt(" – "), inline(tx(e.x, l))))),

  names: (b, l) =>
    b.names.map((n, i) => {
      const name = tx(n.tr || [n[0], n[1]], l);
      const meaning = tx(n.meaning || [n[2], n[3]], l);
      const props = i === 0 && (b.start || 1) !== 1 ? { start: b.start } : {};
      return OL(join(txt(name, { bold: true }), txt(" – "), inline(meaning)), props);
    }),

  glossary: (b, l) =>
    [...b.glossary]
      .sort((a, c) => tx(a[0], l).localeCompare(tx(c[0], l), l))
      .map((g) => UL(join(inline(tx(g[0], l), { bold: true }), txt(" – "), inline(tx(g[1], l))))),

  checklist: (b, l) => b.checklist.flatMap((g) => [H(inline(tx(g.title, l)), 3), ...g.items.map((i) => CHECK(inline(tx(i, l))))]),

  surah: (b, l) => {
    const key = b.surah;
    const q = QURAN[key];
    const meta = SURAH_META[key];
    if (!q || !meta) throw new Error(`missing surah ${key}`);
    const out = [];
    out.push(H(join(inline(tx(meta.name, l)), txt(`  ${meta.ar}`)), 2));
    const sub =
      key === "2:255"
        ? tx(meta.sub, l)
        : `${tx(UI.surah, l)} ${key} · ${q.ayahs.length} ${tx(UI.ayat, l)} · ${tx(meta.medina ? UI.medina : UI.mekka, l)}`;
    out.push(P(inline(sub), { textColor: "gray" }));

    const audioUrl =
      key === "2:255"
        ? `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${q.ayahs[0].g}.mp3`
        : `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${q.surah}.mp3`;
    out.push(AUDIO(audioUrl, `${tx(meta.name, l)}.mp3`, tx(UI.listen, l)));

    if (key !== "1" && key !== "2:255") {
      out.push(AR("بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ"));
      out.push(P(txt(tx(SURAH_META.basmala, l), { italic: true })));
    }
    const translit = tx(meta.translit, l) || meta.translit.bs;
    q.ayahs.forEach((a, i) => {
      out.push(AR(`${a.ar} ﴿${a.n}﴾`));
      out.push(P(join(txt(`${a.n}. `, { bold: true }), txt(translit[i] ?? "", { bold: true }))));
      out.push(P(txt(a[l] ?? a.bs, { italic: true })));
    });
    if (meta.about) out.push(BOXP(join(txt("💡 "), inline(tx(meta.about, l))), "blue"));
    out.push(P(txt(tx(UI.transl, l)), { textColor: "gray" }));
    return out;
  },

  quiz: (b, l) => [
    H(txt(`🧠 ${tx(UI.quiz, l)}`), 3),
    ...b.quiz.map((q, i) => {
      const options = q.a.map((a) => tx(a, l)).join("  ·  ");
      return TOGGLE(join(txt(`${i + 1}. `, { bold: true }), inline(tx(q.q, l), { bold: true }), txt(`\n${options}`)), [
        P(join(txt(`✅ ${tx(UI.answer, l)}: `), inline(tx(q.a[q.c], l), { bold: true })), { backgroundColor: "green" }),
      ]);
    }),
  ],
};

function convert(b, lang, key) {
  const type = b.type || Object.keys(b)[0];
  const fn = CONVERT[type];
  if (!fn) throw new Error(`unsupported block ${type} in ${key}`);
  return fn(b, lang, key);
}

/* ------------------------------------------------------------------ */
/* Curriculum                                                          */
/* ------------------------------------------------------------------ */

const curriculum = { key: "ilmihal", version: 1, topics: [] };

book.parts.forEach((part, pi) => {
  const topic = {
    key: `ilmihal:${part.id}`,
    sort_order: pi + 1,
    title: Object.fromEntries(LOCALES.map((l) => [l, tx(part.title, l)])),
    description: Object.fromEntries(LOCALES.map((l) => [l, tx(part.intro, l)])),
    lessons: [],
  };
  let order = 0;
  for (const tid of part.topics) {
    if (SKIP_TOPICS.has(tid)) continue;
    const t = readJson(`topics/${tid}.json`);
    const lesson = {
      key: `ilmihal:${tid}`,
      sort_order: ++order,
      level: t.level ?? 1,
      title: {},
      body: {},
    };
    for (const lang of LOCALES) {
      idSeed = `${tid}:${lang}`;
      idCounter = 0;
      lesson.title[lang] = tx(t.title, lang);
      lesson.body[lang] = t.pages.flat().flatMap((b) => convert(b, lang, tid));
    }
    topic.lessons.push(lesson);
  }
  curriculum.topics.push(topic);
});

/* ------------------------------------------------------------------ */
/* Migration                                                           */
/* ------------------------------------------------------------------ */

const json = JSON.stringify(curriculum);
if (json.includes("$ilmihal$")) throw new Error("dollar-quote clash");
const lessonCount = curriculum.topics.reduce((n, t) => n + t.lessons.length, 0);

// Titles of the previous default curriculum (migration 20260810120000), so the
// install can retire it in mosques that still have it.
const LEGACY_LESSONS = [
  "E'uzubila i Bismila",
  "Čovjek je najljepše Allahovo stvorenje",
  "Ja u mekteb idem i dove za početak",
  "Vjera islam i Kelime-i-šehadet",
  "Selam — Islamski pozdrav",
  "Čistoća u islamu",
  "Voda je Allahov dar",
  "Desna strana u islamu",
  "Hrana i piće — Halal i haram",
  "Subhaneke i zahvalnost Allahu",
  "Sura El-Fatiha",
  "Ponavljanje gradiva — Uvodni dio",
  "Pregled 33 šarta — Uvjeta u islamu",
  "Imanski šarti — Islamsko vjerovanje",
  "Prvi imanski šart: Āmentu billāhi i Sura Ihlas",
  "Drugi imanski šart: Ve melāiketihī (Meleki)",
  "Treći imanski šart: Ve kutubihī (Božije knjige)",
  "Četvrti imanski šart: Ve rusulihī (Božiji poslanici)",
  "Muhammed, a.s. — Posljednji Božiji poslanik",
  "Peti imanski šart: Vel-jevmil-āhiri i Sura Kevser",
  "Šesti imanski šart: Ve bil-kaderi (Kader) i pjesma",
  "Ponavljanje gradiva — Imanski šarti",
  "Islamski šarti i Sura Felek",
  "Prvi islamski šart: Kelime-i-šehadet i Sura Nas",
  "Drugi islamski šart: Propisane namaze klanjati",
  "Treći islamski šart: Postiti mjesec ramazan",
  "Četvrti islamski šart: Zekat davati i Sura Leheb",
  "Peti islamski šart: Hadž obaviti i Telbija",
  "Ponavljanje gradiva — Islamski šarti",
];
const LEGACY_TOPICS = [
  "Ilmihal 1: Uvod u mekteb i islamsko ponašanje",
  "Ilmihal 1: Imanski šarti (Islamsko vjerovanje)",
  "Ilmihal 1: Islamski šarti (Islamske dužnosti)",
];
const sqlList = (xs) => xs.map((x) => `'${x.replace(/'/g, "''")}'`).join(",\n    ");

const sql = `-- Default curriculum: "Mein Ilmihal / Moj ilmihal".
--
-- GENERATED by scripts/ilmihal/build.mjs from content/ilmihal/ – do not edit
-- by hand; change the content and re-run the script.
--
-- ${curriculum.topics.length} topics, ${lessonCount} lessons, German base text with a Bosnian
-- translation. Illustrations live in apps/web/public/lessons/ilmihal/.
--
-- * app.default_curriculum holds the content once (global, not per mosque).
-- * lessons/topics get a nullable source_key ("ilmihal:abdest") so the
--   install can find its own rows again without matching on titles.
-- * app.install_default_curriculum(mosque) upserts the curriculum into one
--   mosque and retires the previous default (the 29 "Ilmihal 1" lessons).
--   Lessons a mosque wrote itself are never touched.
-- * Every existing mosque gets it now; new mosques get it on creation; the
--   admin "reset curriculum" action calls it through the public wrapper.

-- ── Schema ──────────────────────────────────────────────────────────────

alter table public.topics add column if not exists source_key text;
alter table public.lessons add column if not exists source_key text;

create unique index if not exists topics_mosque_source_key_uidx
  on public.topics (mosque_id, source_key) where source_key is not null;
create unique index if not exists lessons_mosque_source_key_uidx
  on public.lessons (mosque_id, source_key) where source_key is not null;

comment on column public.topics.source_key is
  'Set on rows installed from app.default_curriculum (e.g. ilmihal:iman); null for a mosque''s own topics.';
comment on column public.lessons.source_key is
  'Set on rows installed from app.default_curriculum (e.g. ilmihal:abdest); null for a mosque''s own lessons.';

create table if not exists app.default_curriculum (
  key text primary key,
  version integer not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

revoke all on table app.default_curriculum from public;

-- ── Content ─────────────────────────────────────────────────────────────

insert into app.default_curriculum (key, version, data)
values ('ilmihal', ${curriculum.version}, $ilmihal$${json}$ilmihal$::jsonb)
on conflict (key) do update
  set version = excluded.version, data = excluded.data, updated_at = now();

-- ── Install function ────────────────────────────────────────────────────

create or replace function app.install_default_curriculum(
  p_mosque_id uuid,
  p_actor uuid default null
) returns void
language plpgsql
security definer
set search_path = public, app
as $$
declare
  v_data jsonb;
  v_actor uuid := p_actor;
  r_topic jsonb;
  r_lesson jsonb;
  v_topic_id uuid;
  v_lesson_id uuid;
  v_topic_keys text[] := '{}';
  v_lesson_keys text[] := '{}';
begin
  select data into v_data from app.default_curriculum where key = 'ilmihal';
  if v_data is null then
    return;
  end if;

  if v_actor is null then
    select user_id into v_actor
    from public.memberships
    where mosque_id = p_mosque_id and role = 'mosque_admin'
    order by created_at
    limit 1;
  end if;

  -- Retire the previous default curriculum.
  delete from public.lessons
  where mosque_id = p_mosque_id
    and source_key is null
    and title in (
    ${sqlList(LEGACY_LESSONS)}
  );
  delete from public.topics t
  where t.mosque_id = p_mosque_id
    and t.source_key is null
    and t.title in (
    ${sqlList(LEGACY_TOPICS)}
  )
    and not exists (select 1 from public.lessons l where l.topic_id = t.id);

  for r_topic in select * from jsonb_array_elements(v_data->'topics') loop
    v_topic_keys := v_topic_keys || (r_topic->>'key');

    insert into public.topics (mosque_id, title, description, sort_order, is_published, source_key, created_by, updated_by)
    values (
      p_mosque_id,
      r_topic->'title'->>'de',
      r_topic->'description'->>'de',
      (r_topic->>'sort_order')::int,
      true,
      r_topic->>'key',
      v_actor,
      v_actor
    )
    on conflict (mosque_id, source_key) where source_key is not null do update
      set title = excluded.title,
          description = excluded.description,
          sort_order = excluded.sort_order,
          updated_by = excluded.updated_by
    returning id into v_topic_id;

    insert into public.topic_translations (mosque_id, topic_id, locale, title, description, created_by, updated_by)
    values (p_mosque_id, v_topic_id, 'bs', r_topic->'title'->>'bs', r_topic->'description'->>'bs', v_actor, v_actor)
    on conflict (topic_id, locale) do update
      set title = excluded.title, description = excluded.description, updated_by = excluded.updated_by;

    for r_lesson in select * from jsonb_array_elements(r_topic->'lessons') loop
      v_lesson_keys := v_lesson_keys || (r_lesson->>'key');

      insert into public.lessons (mosque_id, topic_id, title, body, sort_order, is_published, source_key, created_by, updated_by)
      values (
        p_mosque_id,
        v_topic_id,
        r_lesson->'title'->>'de',
        r_lesson->'body'->'de',
        (r_lesson->>'sort_order')::int,
        true,
        r_lesson->>'key',
        v_actor,
        v_actor
      )
      on conflict (mosque_id, source_key) where source_key is not null do update
        set topic_id = excluded.topic_id,
            title = excluded.title,
            body = excluded.body,
            sort_order = excluded.sort_order,
            updated_by = excluded.updated_by
      returning id into v_lesson_id;

      insert into public.lesson_translations (mosque_id, lesson_id, locale, title, body, created_by, updated_by)
      values (p_mosque_id, v_lesson_id, 'bs', r_lesson->'title'->>'bs', r_lesson->'body'->'bs', v_actor, v_actor)
      on conflict (lesson_id, locale) do update
        set title = excluded.title, body = excluded.body, updated_by = excluded.updated_by;
    end loop;
  end loop;

  -- Drop default rows that are no longer part of the curriculum.
  delete from public.lessons
  where mosque_id = p_mosque_id
    and source_key like 'ilmihal:%'
    and not (source_key = any (v_lesson_keys));
  delete from public.topics
  where mosque_id = p_mosque_id
    and source_key like 'ilmihal:%'
    and not (source_key = any (v_topic_keys));
end;
$$;

revoke all on function app.install_default_curriculum(uuid, uuid) from public, anon, authenticated;

comment on function app.install_default_curriculum(uuid, uuid) is
  'Upserts the default Ilmihal curriculum into one mosque and removes the previous default lessons. Leaves a mosque''s own lessons alone.';

-- PostgREST-callable wrapper for the admin "reset curriculum" action, which
-- runs with the service role after checking the caller is a mosque admin.
create or replace function public.install_default_curriculum(
  p_mosque_id uuid,
  p_actor uuid default null
) returns void
language sql
security definer
set search_path = public, app
as $$
  select app.install_default_curriculum(p_mosque_id, p_actor);
$$;

revoke all on function public.install_default_curriculum(uuid, uuid) from public, anon, authenticated;
grant execute on function public.install_default_curriculum(uuid, uuid) to service_role;

-- ── New mosques start with the curriculum ───────────────────────────────

create or replace function app.install_default_curriculum_on_mosque()
returns trigger
language plpgsql
security definer
set search_path = public, app
as $$
begin
  perform app.install_default_curriculum(new.id, null);
  return new;
end;
$$;

drop trigger if exists mosque_install_default_curriculum on public.mosques;
create trigger mosque_install_default_curriculum
after insert on public.mosques
for each row execute function app.install_default_curriculum_on_mosque();

-- ── Existing mosques ────────────────────────────────────────────────────

do $$
declare
  r record;
begin
  for r in select id from public.mosques loop
    perform app.install_default_curriculum(r.id, null);
  end loop;
end;
$$;
`;

fs.writeFileSync(MIGRATION, sql);

console.log(
  `ilmihal: ${curriculum.topics.length} topics, ${lessonCount} lessons, ${written.size} svgs, ` +
    `migration ${(sql.length / 1024).toFixed(0)} KB -> ${path.relative(ROOT, MIGRATION)}`,
);
