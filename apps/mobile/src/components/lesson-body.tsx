import { useEffect, useState } from "react";
import { Image, Pressable, Text, View, type TextStyle } from "react-native";
import { SvgXml } from "react-native-svg";

import { LessonAudioPlayer } from "@/components/lesson-audio-player";
import { resolveAssetUrl } from "@/lib/api";
import type { LessonBlock, LessonInline } from "@/lib/types";
import { radius, space, useArabicFont, usePalette, type Palette } from "@/theme";

/**
 * Renders BlockNote lesson content natively.
 *
 * The default Ilmihal curriculum uses headings, paragraphs (Arabic ones
 * right-aligned), bullet/numbered/check lists, coloured quote boxes, toggles
 * (quiz answers), tables, SVG illustrations and audio (surah recitations).
 * Inline bold/italic/colour styles are kept.
 *
 * Unknown block types are skipped rather than thrown on: a lesson that won't
 * open is worse than one missing a block (AGENTS.md §6).
 */

const BODY: TextStyle = { fontSize: 15, lineHeight: 23 };
const ARABIC_RE = /[؀-ۿ]/;

/** BlockNote colour names -> palette tints for boxes. */
function tint(p: Palette, color: unknown): string | undefined {
  switch (color) {
    case "yellow":
    case "orange":
      return p.warningSubtle;
    case "blue":
      return p.infoSubtle;
    case "green":
      return p.accentSubtle;
    case "red":
    case "pink":
      return p.dangerSubtle;
    case "gray":
    case "brown":
    case "purple":
      return p.surface;
    default:
      return undefined;
  }
}

/** Border colour that goes with a tint. */
function edge(p: Palette, color: unknown): string {
  switch (color) {
    case "yellow":
    case "orange":
      return p.warning;
    case "blue":
      return p.info;
    case "red":
    case "pink":
      return p.danger;
    case "green":
      return p.accent;
    default:
      return p.cardBorder;
  }
}

const plain = (b: LessonBlock) =>
  (Array.isArray(b.content) ? (b.content as LessonInline[]) : [])
    .map((c) => c.text ?? "")
    .join("")
    .trim();

function Runs({ runs, style }: { runs: unknown; style?: TextStyle }) {
  const palette = usePalette();
  const list = Array.isArray(runs) ? (runs as LessonInline[]) : [];
  return (
    <Text style={[BODY, { color: palette.foreground }, style]}>
      {list.map((r, i) => (
        <Text
          key={i}
          style={{
            fontWeight: r.styles?.bold ? "700" : undefined,
            fontStyle: r.styles?.italic ? "italic" : undefined,
            color: r.styles?.textColor === "gray" ? palette.muted : undefined,
          }}
        >
          {r.text ?? ""}
        </Text>
      ))}
    </Text>
  );
}

function SvgFigure({ uri, maxWidth }: { uri: string; maxWidth: number }) {
  const palette = usePalette();
  const [xml, setXml] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(uri)
      .then((r) => (r.ok ? r.text() : null))
      .then((t) => alive && setXml(t ? t.replace(/^<\?xml[^>]*>\s*/, "") : null))
      .catch(() => {
        // A missing picture must not break the lesson.
      });
    return () => {
      alive = false;
    };
  }, [uri]);

  const vb = xml ? /viewBox="[\d.-]+ [\d.-]+ ([\d.]+) ([\d.]+)"/.exec(xml) : null;
  const ratio = vb ? Number(vb[1]) / Number(vb[2]) : 4 / 3;

  return (
    <View
      style={{
        width: "100%",
        maxWidth,
        aspectRatio: ratio,
        alignSelf: "center",
        borderRadius: radius.md,
        backgroundColor: xml ? undefined : palette.card,
      }}
    >
      {xml ? <SvgXml xml={xml} width="100%" height="100%" /> : null}
    </View>
  );
}

function Toggle({ block }: { block: LessonBlock }) {
  const palette = usePalette();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: space.sm }}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", gap: space.sm }}
      >
        <Text style={[BODY, { color: palette.accent, fontWeight: "700", width: 14 }]}>{open ? "▾" : "▸"}</Text>
        <View style={{ flex: 1 }}>
          <Runs runs={block.content} />
        </View>
      </Pressable>
      {open ? (
        <View style={{ paddingLeft: 22 }}>
          <LessonBody blocks={block.children ?? []} />
        </View>
      ) : null}
    </View>
  );
}

function Table({ block }: { block: LessonBlock }) {
  const palette = usePalette();
  const content = block.content as unknown as {
    headerRows?: number;
    rows?: { cells: ({ content?: LessonInline[] } | LessonInline[])[] }[];
  };
  const rows = content?.rows ?? [];
  const header = content?.headerRows ?? 0;
  return (
    <View style={{ borderWidth: 1, borderColor: palette.cardBorder, borderRadius: radius.md, overflow: "hidden" }}>
      {rows.map((row, ri) => (
        <View
          key={ri}
          style={{
            flexDirection: "row",
            backgroundColor: ri < header ? palette.surface : undefined,
            borderTopWidth: ri === 0 ? 0 : 1,
            borderColor: palette.cardBorder,
          }}
        >
          {row.cells.map((cell, ci) => (
            <View
              key={ci}
              style={{
                flex: 1,
                padding: space.sm,
                borderLeftWidth: ci === 0 ? 0 : 1,
                borderColor: palette.cardBorder,
              }}
            >
              <Runs
                runs={Array.isArray(cell) ? cell : cell.content}
                style={{ fontSize: 13, lineHeight: 19, fontWeight: ri < header ? "700" : undefined }}
              />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function LessonBody({ blocks }: { blocks: LessonBlock[] }) {
  const palette = usePalette();
  const arabicFont = useArabicFont();

  return (
    <View style={{ gap: space.md }}>
      {blocks.map((block, i) => {
        const props = block.props ?? {};
        const bg = tint(palette, props.backgroundColor);
        const boxed = bg ? { backgroundColor: bg, borderRadius: radius.md, padding: space.sm } : null;

        switch (block.type) {
          case "heading": {
            const level = Number(props.level ?? 2);
            return (
              <Runs
                key={i}
                runs={block.content}
                style={{
                  fontSize: level <= 2 ? 20 : 17,
                  lineHeight: level <= 2 ? 27 : 23,
                  fontWeight: "700",
                  marginTop: i === 0 ? 0 : space.sm,
                }}
              />
            );
          }

          case "paragraph": {
            const text = plain(block);
            // BlockNote emits empty paragraphs as spacing; the gap covers that.
            if (!text) return null;
            if (props.textAlignment === "right" && ARABIC_RE.test(text)) {
              return (
                <Text
                  key={i}
                  style={{
                    fontFamily: arabicFont,
                    fontSize: 24,
                    lineHeight: 46,
                    textAlign: "right",
                    writingDirection: "rtl",
                    color: palette.foreground,
                  }}
                >
                  {text}
                </Text>
              );
            }
            return (
              <View key={i} style={boxed}>
                <Runs
                  runs={block.content}
                  style={{
                    color: props.textColor === "gray" ? palette.muted : palette.foreground,
                    textAlign: props.textAlignment === "center" ? "center" : undefined,
                  }}
                />
              </View>
            );
          }

          case "quote":
            return (
              <View
                key={i}
                style={{
                  backgroundColor: bg ?? palette.surface,
                  borderLeftWidth: 4,
                  borderLeftColor: edge(palette, props.backgroundColor),
                  borderRadius: radius.md,
                  padding: space.md,
                }}
              >
                <Runs runs={block.content} />
              </View>
            );

          case "bulletListItem":
          case "checkListItem":
            return (
              <View key={i} style={[{ flexDirection: "row", gap: space.md, paddingLeft: space.xs }, boxed]}>
                <Text style={[BODY, { color: palette.accent }]}>
                  {block.type === "checkListItem" ? (props.checked ? "☑" : "☐") : "•"}
                </Text>
                <View style={{ flex: 1 }}>
                  <Runs runs={block.content} />
                </View>
              </View>
            );

          case "numberedListItem": {
            // Numbering restarts whenever a non-list block interrupts the run;
            // the first item of a run may carry its own start number.
            let first = i;
            while (first > 0 && blocks[first - 1].type === "numberedListItem") first--;
            const start = Number(blocks[first].props?.start ?? 1) || 1;
            return (
              <View key={i} style={[{ flexDirection: "row", gap: space.md, paddingLeft: space.xs }, boxed]}>
                <Text style={[BODY, { color: palette.accent, fontWeight: "700", minWidth: 22 }]}>
                  {start + (i - first)}.
                </Text>
                <View style={{ flex: 1 }}>
                  <Runs runs={block.content} />
                </View>
              </View>
            );
          }

          case "toggleListItem":
            return <Toggle key={i} block={block} />;

          case "table":
            return <Table key={i} block={block} />;

          case "image": {
            const url = String(props.url ?? "");
            const caption = String(props.caption ?? "");
            if (!url) return null;
            const resolvedUrl = resolveAssetUrl(url);
            const maxWidth = Number(props.previewWidth ?? 640) || 640;
            return (
              <View key={i} style={{ marginVertical: space.sm, alignItems: "center", width: "100%" }}>
                {/\.svg($|\?)/i.test(url) ? (
                  <SvgFigure uri={resolvedUrl} maxWidth={maxWidth} />
                ) : (
                  <Image
                    source={{ uri: resolvedUrl }}
                    style={{
                      width: "100%",
                      aspectRatio: 4 / 3,
                      borderRadius: 12,
                      backgroundColor: palette.card,
                    }}
                    resizeMode="contain"
                    accessibilityLabel={caption || "Lektionsbild"}
                  />
                )}
                {caption ? (
                  <Text
                    style={{
                      fontSize: 13,
                      lineHeight: 18,
                      color: palette.muted,
                      marginTop: space.xs,
                      textAlign: "center",
                      fontStyle: "italic",
                    }}
                  >
                    {caption}
                  </Text>
                ) : null}
              </View>
            );
          }

          case "audio": {
            const url = String(props.url ?? "");
            if (!url) return null;
            return (
              <LessonAudioPlayer
                key={i}
                tracks={[
                  {
                    id: block.id ?? `audio-${i}`,
                    locale: null,
                    title: String(props.caption || props.name || "Audio"),
                    mimeType: "audio/mpeg",
                    sizeBytes: null,
                    durationSeconds: null,
                    signedUrl: resolveAssetUrl(url),
                  },
                ]}
              />
            );
          }

          default:
            return null;
        }
      })}
    </View>
  );
}
