import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Terminal } from 'lucide-react';

interface GoldnifiMarkdownRendererProps {
  content: string;
  fontSize?: 'compact' | 'comfortable' | 'large';
}

function formatMathExpression(expr: string): string {
  return expr
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1) / ($2)')
    .replace(/\\left\(/g, '(')
    .replace(/\\right\)/g, ')')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\le/g, '≤')
    .replace(/\\ge/g, '≥')
    .replace(/\\%/g, '%')
    .trim();
}

function renderInlineNodes(text: string): React.ReactNode[] {
  if (!text) return [];

  // Process inline math $...$, inline code `...`, links [label](url), bold **...**, italic *...*
  const tokenRegex =
    /(\$\$[^$]+\$\$|\$[^$\n]+\$|`[^`\n]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
      const mathBody = formatMathExpression(part.slice(2, -2));
      return (
        <span
          key={idx}
          className="inline-block my-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 font-mono text-[12.5px] text-[#0984E3] dark:text-[#00CEC9]"
        >
          {mathBody}
        </span>
      );
    }

    if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
      const mathBody = formatMathExpression(part.slice(1, -1));
      return (
        <span
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[12.5px] text-[#0984E3] dark:text-[#00CEC9]"
        >
          {mathBody}
        </span>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 font-mono text-[12.5px] text-slate-900 dark:text-slate-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
      const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (match) {
        const [, label, href] = match;
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        return (
          <a
            key={idx}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="inline-flex items-center gap-1 font-semibold text-[#0984E3] dark:text-[#00CEC9] underline underline-offset-2 hover:opacity-85"
          >
            <span>{label}</span>
            {isExternal && <ExternalLink className="w-3 h-3 shrink-0" />}
          </a>
        );
      }
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const CodeBlockWithCopy: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 bg-[#1E272E] text-slate-100">
      <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/80 border-b border-slate-700/70 text-xs">
        <div className="flex items-center gap-1.5 text-slate-300 font-mono text-[11px]">
          <Terminal className="w-3.5 h-3.5 text-[#00CEC9]" />
          <span>{language || 'code'}</span>
        </div>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium transition cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto font-mono text-[12.5px] leading-relaxed text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const GoldnifiMarkdownRenderer: React.FC<GoldnifiMarkdownRendererProps> = ({
  content,
  fontSize = 'comfortable',
}) => {
  const textScaleClass =
    fontSize === 'compact'
      ? 'text-[13px] leading-relaxed'
      : fontSize === 'large'
      ? 'text-[16px] leading-relaxed'
      : 'text-[14.5px] leading-relaxed';

  // Split by fenced code blocks ```lang ... ```
  const segments = (content || '').split(/(```[\s\S]*?```)/g);

  const renderMarkdownBlock = (blockText: string, segIdx: number) => {
    const lines = blockText.split(/\r?\n/);
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // 1. Markdown Table detection
      if (
        trimmed.startsWith('|') &&
        trimmed.endsWith('|') &&
        i + 1 < lines.length &&
        /^\s*\|[\s:-]+\|\s*$/.test(lines[i + 1].replace(/[^|\s:-]/g, ''))
      ) {
        const headerCells = trimmed
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
        i += 2; // skip header & separator row
        const bodyRows: string[][] = [];
        while (
          i < lines.length &&
          lines[i].trim().startsWith('|') &&
          lines[i].trim().endsWith('|')
        ) {
          bodyRows.push(
            lines[i]
              .trim()
              .slice(1, -1)
              .split('|')
              .map((c) => c.trim())
          );
          i++;
        }

        elements.push(
          <div
            key={`tbl_${segIdx}_${i}`}
            className="my-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700/80"
          >
            <table className="w-full text-left border-collapse text-[13px] tabular-nums">
              <thead>
                <tr className="bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700">
                  {headerCells.map((h, hIdx) => (
                    <th
                      key={hIdx}
                      className="py-2.5 px-3.5 font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {renderInlineNodes(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {bodyRows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="bg-white dark:bg-slate-900/50 hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2 px-3.5 text-slate-700 dark:text-slate-200 align-top"
                      >
                        {renderInlineNodes(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }

      // 2. Headings (#, ##, ###, ####)
      if (trimmed.startsWith('#### ')) {
        elements.push(
          <h4
            key={`h4_${segIdx}_${i}`}
            className="text-sm font-bold text-slate-900 dark:text-white mt-3.5 mb-1.5"
          >
            {renderInlineNodes(trimmed.slice(5))}
          </h4>
        );
        i++;
        continue;
      }
      if (trimmed.startsWith('### ')) {
        elements.push(
          <h3
            key={`h3_${segIdx}_${i}`}
            className="text-[15.5px] font-bold text-slate-900 dark:text-white mt-4 mb-1.5"
          >
            {renderInlineNodes(trimmed.slice(4))}
          </h3>
        );
        i++;
        continue;
      }
      if (trimmed.startsWith('## ')) {
        elements.push(
          <h2
            key={`h2_${segIdx}_${i}`}
            className="text-[17px] font-bold text-slate-900 dark:text-white mt-4 mb-2 pb-1 border-b border-slate-200/70 dark:border-slate-800"
          >
            {renderInlineNodes(trimmed.slice(3))}
          </h2>
        );
        i++;
        continue;
      }
      if (trimmed.startsWith('# ')) {
        elements.push(
          <h1
            key={`h1_${segIdx}_${i}`}
            className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-4 mb-2"
          >
            {renderInlineNodes(trimmed.slice(2))}
          </h1>
        );
        i++;
        continue;
      }

      // 3. Blockquotes (> ...)
      if (trimmed.startsWith('>')) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        elements.push(
          <blockquote
            key={`bq_${segIdx}_${i}`}
            className="my-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-700/80 text-slate-700 dark:text-slate-300 text-[13.5px]"
          >
            {quoteLines.map((ql, qIdx) => (
              <p key={qIdx} className={qIdx > 0 ? 'mt-1' : ''}>
                {renderInlineNodes(ql)}
              </p>
            ))}
          </blockquote>
        );
        continue;
      }

      // 4. Unordered Bullet Lists (- ..., * ..., • ...)
      if (/^([-*•])\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^([-*•])\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^([-*•])\s+/, ''));
          i++;
        }
        elements.push(
          <ul
            key={`ul_${segIdx}_${i}`}
            className="my-2 pl-5 list-disc space-y-1.5 text-slate-800 dark:text-slate-200"
          >
            {items.map((it, idx) => (
              <li key={idx}>{renderInlineNodes(it)}</li>
            ))}
          </ul>
        );
        continue;
      }

      // 5. Ordered Numbered Lists (1. ..., 2. ...)
      if (/^\d+\.\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
          i++;
        }
        elements.push(
          <ol
            key={`ol_${segIdx}_${i}`}
            className="my-2 pl-5 list-decimal space-y-1.5 text-slate-800 dark:text-slate-200"
          >
            {items.map((it, idx) => (
              <li key={idx}>{renderInlineNodes(it)}</li>
            ))}
          </ol>
        );
        continue;
      }

      // 6. Standard Paragraph
      elements.push(
        <p key={`p_${segIdx}_${i}`} className="my-2 text-slate-800 dark:text-slate-200">
          {renderInlineNodes(trimmed)}
        </p>
      );
      i++;
    }

    return elements;
  };

  return (
    <div className={`${textScaleClass} space-y-1.5 break-words`}>
      {segments.map((seg, segIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const firstNewline = seg.indexOf('\n');
          const lang =
            firstNewline > 3 ? seg.slice(3, firstNewline).trim() : '';
          const codeBody =
            firstNewline > -1
              ? seg.slice(firstNewline + 1, -3).replace(/\n$/, '')
              : seg.slice(3, -3);
          return <CodeBlockWithCopy key={segIdx} language={lang} code={codeBody} />;
        }
        return <React.Fragment key={segIdx}>{renderMarkdownBlock(seg, segIdx)}</React.Fragment>;
      })}
    </div>
  );
};
