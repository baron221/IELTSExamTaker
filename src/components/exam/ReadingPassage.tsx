"use client";

import { memo, useRef, useState } from "react";
import type { ReadingData } from "./types";

type Passage = ReadingData["passages"][number];

/**
 * The passage text. Memoised with stable props so React never re-renders it:
 * highlights are added straight to the DOM and must survive parent updates.
 */
const PassageText = memo(function PassageText({ passage }: { passage: Passage }) {
  return (
    <article className="mx-auto max-w-3xl">
      <h2 className="text-xl font-bold">{passage.title}</h2>
      {passage.subtitle && <p className="mt-1 text-sm italic text-exam-subtle">{passage.subtitle}</p>}
      <div className="mt-5 space-y-4 text-[16px] leading-[1.75]">
        {passage.paragraphs.map((para, i) => (
          <p key={i} className={passage.labelled ? "grid grid-cols-[1.75rem_1fr]" : ""}>
            {passage.labelled && <span className="font-bold">{String.fromCharCode(65 + i)}</span>}
            <span>{para}</span>
          </p>
        ))}
      </div>
    </article>
  );
}, (a, b) => a.passage.title === b.passage.title && a.passage.paragraphs.join("\n") === b.passage.paragraphs.join("\n"));

type Toolbar = { x: number; y: number } & ({ kind: "add" } | { kind: "remove"; mark: HTMLElement });

export function ReadingPassage({ passage }: { passage: Passage }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [toolbar, setToolbar] = useState<Toolbar | null>(null);

  function positionFor(rect: DOMRect) {
    const root = rootRef.current!.getBoundingClientRect();
    return {
      x: rect.left - root.left + rect.width / 2,
      y: rect.top - root.top + rootRef.current!.scrollTop - 8,
    };
  }

  function handleMouseUp(e: React.MouseEvent) {
    const root = rootRef.current;
    if (!root) return;
    const target = e.target as HTMLElement;
    const sel = window.getSelection();

    if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (root.contains(range.commonAncestorContainer)) {
        setToolbar({ kind: "add", ...positionFor(range.getBoundingClientRect()) });
        return;
      }
    }
    const mark = target.closest("mark.exam-hl") as HTMLElement | null;
    if (mark && root.contains(mark)) {
      setToolbar({ kind: "remove", mark, ...positionFor(mark.getBoundingClientRect()) });
      return;
    }
    setToolbar(null);
  }

  function addHighlight() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && rootRef.current) highlightRange(sel.getRangeAt(0), rootRef.current);
    sel?.removeAllRanges();
    setToolbar(null);
  }

  function removeHighlight(mark: HTMLElement) {
    const parent = mark.parentNode;
    if (!parent) return;
    while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
    parent.removeChild(mark);
    parent.normalize();
    setToolbar(null);
  }

  function clearAll() {
    rootRef.current?.querySelectorAll("mark.exam-hl").forEach((m) => removeHighlight(m as HTMLElement));
  }

  return (
    <div
      ref={rootRef}
      onMouseUp={handleMouseUp}
      onScroll={() => setToolbar(null)}
      className="exam-scroll relative h-full overflow-y-auto px-8 py-6"
    >
      <PassageText passage={passage} />

      {toolbar && (
        <div
          role="toolbar"
          aria-label="Highlight tools"
          style={{ left: toolbar.x, top: toolbar.y }}
          className="absolute z-20 flex -translate-x-1/2 -translate-y-full gap-1 rounded-lg border border-exam-border bg-exam-panel p-1 text-sm shadow-lg"
          onMouseUp={(e) => e.stopPropagation()}
        >
          {toolbar.kind === "add" ? (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={addHighlight}
              className="rounded-md px-3 py-1.5 font-medium hover:bg-exam-muted"
            >
              <span className="mr-1.5 inline-block size-3 rounded-sm bg-[var(--exam-highlight)] align-middle ring-1 ring-exam-border" />
              Highlight
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => removeHighlight(toolbar.mark)}
                className="rounded-md px-3 py-1.5 font-medium hover:bg-exam-muted"
              >
                Remove highlight
              </button>
              <button type="button" onClick={clearAll} className="rounded-md px-3 py-1.5 hover:bg-exam-muted">
                Clear all
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Wrap every text node touched by the range in <mark class="exam-hl">. */
function highlightRange(range: Range, root: HTMLElement) {
  if (!root.contains(range.commonAncestorContainer)) return;
  const container =
    range.commonAncestorContainer.nodeType === Node.TEXT_NODE
      ? range.commonAncestorContainer.parentNode!
      : range.commonAncestorContainer;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      range.intersectsNode(node) && node.textContent?.trim()
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT,
  });

  // Collect first: we mutate the DOM below.
  const targets: { node: Text; start: number; end: number }[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement?.closest("mark.exam-hl, h2, [role=toolbar]")) continue;
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.length;
    if (start < end) targets.push({ node, start, end });
  }

  for (const { node, start, end } of targets) {
    let piece = node;
    if (start > 0) piece = piece.splitText(start);
    if (end - start < piece.length) piece.splitText(end - start);
    const mark = document.createElement("mark");
    mark.className = "exam-hl";
    piece.parentNode!.insertBefore(mark, piece);
    mark.appendChild(piece);
  }
}
