import React from "react";

// --- Types ---
type InlineSegment = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  link?: {
    href: string;
    external?: boolean;
  };
};

type InlineContent = (string | InlineSegment)[];

export type ContentBlock =
  | { type: "paragraph"; content: InlineContent }
  | { type: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; content: InlineContent }
  | { type: "list"; ordered: boolean; items: InlineContent[] }
  | { type: "blockquote"; content: InlineContent }
  | { type: "code"; language?: string; content: string }
  | { type: "separator" };

type RichTextDisplayProps = {
  content: ContentBlock[] | null | undefined;
  /** Additional CSS classes */
  className?: string;
};

// --- Inline renderer ---
function renderInline(content: InlineContent): React.ReactNode {
  return content.map((segment, index) => {
    // Plain string
    if (typeof segment === "string") {
      return <React.Fragment key={index}>{segment}</React.Fragment>;
    }

    // Inline segment with formatting
    let element: React.ReactNode = segment.text;

    if (segment.code) {
      element = (
        <code className="px-1.5 py-0.5 mx-0.5 text-[0.875em] font-mono text-[#171717] bg-[#F2F4F7] border border-[#E4E6EB] rounded">
          {element}
        </code>
      );
    }

    if (segment.italic) {
      element = <em className="italic">{element}</em>;
    }

    if (segment.bold) {
      element = <strong className="font-semibold text-[#171717]">{element}</strong>;
    }

    if (segment.link) {
      const { href, external } = segment.link;
      // Basic safety: reject javascript:, data:, vbscript: URLs
      const isSafe = (() => {
        try {
          const parsed = new URL(href, "https://placeholder.buildcore.app");
          return ["http:", "https:", "mailto:", "tel:"].includes(parsed.protocol);
        } catch {
          return href.startsWith("/");
        }
      })();

      if (!isSafe) {
        return (
          <span key={index} className="text-[#D92D20]" title="Unsafe link blocked">
            {element}
          </span>
        );
      }

      element = (
        <a
          href={href}
          target={external ? "_blank" : undefined}
          rel={external ? "noopener noreferrer" : undefined}
          className="text-[#0866FF] font-medium underline underline-offset-2 decoration-[#0866FF]/30 hover:decoration-[#0866FF] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0866FF] focus-visible:ring-offset-1 rounded"
        >
          {element}
        </a>
      );
    }

    return <React.Fragment key={index}>{element}</React.Fragment>;
  });
}

// --- Block renderer ---
function renderBlock(block: ContentBlock, index: number): React.ReactNode {
  switch (block.type) {
    case "paragraph":
      return (
        <p key={index} className="text-base text-[#171717] leading-relaxed mb-4 last:mb-0">
          {renderInline(block.content)}
        </p>
      );

    case "heading": {
      const HeadingTag = `h${block.level}` as "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
      const sizeClass = {
        1: "text-2xl md:text-3xl font-bold",
        2: "text-xl md:text-2xl font-bold",
        3: "text-lg md:text-xl font-semibold",
        4: "text-base md:text-lg font-semibold",
        5: "text-base font-semibold",
        6: "text-sm md:text-base font-semibold uppercase tracking-wide text-[#65676B]",
      }[block.level];

      return (
        <HeadingTag
          key={index}
          className={`${sizeClass} text-[#171717] mt-6 mb-3 first:mt-0`}
        >
          {renderInline(block.content)}
        </HeadingTag>
      );
    }

    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      const listClass = block.ordered
        ? "list-decimal pl-6 mb-4 space-y-1.5 text-[#171717]"
        : "list-disc pl-6 mb-4 space-y-1.5 text-[#171717]";

      return (
        <ListTag key={index} className={listClass}>
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex} className="text-base leading-relaxed pl-1">
              {renderInline(item)}
            </li>
          ))}
        </ListTag>
      );
    }

    case "blockquote":
      return (
        <blockquote
          key={index}
          className="border-l-4 border-[#0866FF]/30 pl-4 md:pl-6 my-4 py-1 italic text-[#65676B] text-base leading-relaxed"
        >
          {renderInline(block.content)}
        </blockquote>
      );

    case "code":
      return (
        <div key={index} className="my-4">
          {block.language && (
            <div className="px-3 py-1 text-[10px] font-mono font-semibold uppercase tracking-wider text-[#65676B] bg-[#F2F4F7] border border-[#E4E6EB] border-b-0 rounded-t-md">
              {block.language}
            </div>
          )}
          <pre
            className={`p-4 bg-[#F2F4F7] border border-[#E4E6EB] overflow-x-auto text-[13px] leading-relaxed text-[#171717]
              ${block.language ? "rounded-b-md" : "rounded-md"}
            `}
          >
            <code className="font-mono">{block.content}</code>
          </pre>
        </div>
      );

    case "separator":
      return (
        <hr
          key={index}
          className="my-6 border-0 border-t border-[#E4E6EB]"
        />
      );

    default:
      return null;
  }
}

// --- Main Component ---
export function RichTextDisplay({ content, className = "" }: RichTextDisplayProps) {
  // Graceful handling of missing content
  if (!content || content.length === 0) {
    return null;
  }

  return (
    <article className={`w-full max-w-2xl text-[#171717] ${className}`}>
      {content.map((block, index) => renderBlock(block, index))}
    </article>
  );
}