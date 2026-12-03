import type { ReactNode } from "react";

function renderInline(value: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenPattern = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*)/g;
  let cursor = 0;
  let index = 0;

  for (const match of value.matchAll(tokenPattern)) {
    const token = match[0];
    const position = match.index ?? 0;
    if (position > cursor) nodes.push(value.slice(cursor, position));

    const content = token.startsWith("**") || token.startsWith("__")
      ? token.slice(2, -2)
      : token.slice(1, -1);
    if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(<strong key={`inline-${index++}`}>{content}</strong>);
    } else if (token.startsWith("`")) {
      nodes.push(
        <code key={`inline-${index++}`} className="rounded bg-grey-light px-1 py-0.5 font-mono text-[0.9em]">
          {content}
        </code>
      );
    } else {
      nodes.push(<em key={`inline-${index++}`}>{content}</em>);
    }
    cursor = position + token.length;
  }

  if (cursor < value.length) nodes.push(value.slice(cursor));
  return nodes;
}

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "quote"; text: string }
  | { type: "code"; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.split(/\r?\n/);
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: string[] | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: "paragraph", text: paragraph.join(" ") });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) blocks.push({ type: "list", ...list });
    list = null;
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      flushParagraph();
      flushList();
      if (code) {
        blocks.push({ type: "code", text: code.join("\n") });
        code = null;
      } else {
        code = [];
      }
      continue;
    }
    if (code) {
      code.push(line);
      continue;
    }
    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: "heading", level: heading[1]?.length ?? 2, text: heading[2] ?? "" });
      continue;
    }

    const listItem = /^\s*(?:[-*+]|\d+[.)])\s+(.+)$/.exec(line);
    if (listItem) {
      flushParagraph();
      const ordered = /^\s*\d/.test(line);
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push(listItem[1] ?? "");
      continue;
    }

    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (quote) {
      flushParagraph();
      flushList();
      blocks.push({ type: "quote", text: quote[1] ?? "" });
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  if (code) blocks.push({ type: "code", text: code.join("\n") });
  return blocks;
}

export function SafeMarkdown({ content }: { content: string }) {
  const blocks = parseBlocks(content);
  return (
    <div className="space-y-3 break-words text-[14px] leading-6 text-black sm:text-[15px]">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          const Heading = block.level <= 2 ? "h3" : "h4";
          return (
            <Heading key={index} className="pt-1 text-[16px] font-semibold">
              {renderInline(block.text)}
            </Heading>
          );
        }
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={index} className={`space-y-1 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{renderInline(item)}</li>
              ))}
            </List>
          );
        }
        if (block.type === "quote") {
          return (
            <blockquote key={index} className="border-l-2 border-blue pl-3 text-grey-medium">
              {renderInline(block.text)}
            </blockquote>
          );
        }
        if (block.type === "code") {
          return (
            <pre key={index} className="overflow-x-auto rounded-[4px] bg-grey-light p-3 text-[13px]">
              <code>{block.text}</code>
            </pre>
          );
        }
        return <p key={index}>{renderInline(block.text)}</p>;
      })}
    </div>
  );
}
