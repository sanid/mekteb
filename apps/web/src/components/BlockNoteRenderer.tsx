"use client";

import { useEffect } from "react";
import type { Block } from "@blocknote/core";
import { useCreateBlockNote } from "@blocknote/react";
import { BlockNoteView } from "@blocknote/shadcn";
import "@blocknote/shadcn/style.css";

import { useTheme } from "@/components/ThemeProvider";

interface BlockNoteRendererProps {
  blocks: Block[];
  /** Force a colour scheme; defaults to the app's light/dark theme. */
  theme?: "light" | "dark";
  className?: string;
}

export default function BlockNoteRenderer({ blocks, theme, className }: BlockNoteRendererProps) {
  // Follow the app's own toggle, not only the OS setting: otherwise box
  // colours are drawn for light mode inside a dark page (and vice versa).
  const { theme: appTheme } = useTheme();
  const editor = useCreateBlockNote({
    initialContent: blocks.length > 0 ? blocks : undefined,
  });

  // BlockNote 0.49 numbers list items only when the document changes, so
  // content that is only displayed shows "." instead of "1.". Re-apply the
  // same content once to give the numbering plugin a change to work from.
  useEffect(() => {
    editor.transact((tr) => {
      tr.replaceWith(0, tr.doc.content.size, tr.doc.content);
    });
  }, [editor]);

  return (
    <div className={`bn-shadcn [&_.bn-editor]:p-0 [&_.bn-editor]:outline-none ${className ?? ""}`}>
      <BlockNoteView editor={editor} editable={false} theme={theme ?? appTheme} />
    </div>
  );
}
