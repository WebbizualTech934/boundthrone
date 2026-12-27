"use client";

import React from "react";

interface RoleplayTextProps {
  content: string;
  streaming?: boolean;
}

/**
 * Renders dark-fantasy roleplay prose with Character.ai-style formatting:
 * - *italics* for narration/actions (muted silver-ash italic)
 * - **bold** for emphasis
 * - "dialogue" highlighted in bright bone
 * - > blockquotes for oaths, inscriptions, or whispers
 */
function renderInline(text: string): React.ReactNode[] {
  // Tokenize **bold**, *italic*, and "quoted dialogue"
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|"[^"]+")/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={key++} className="text-[#ded7ce]">
          {text.slice(lastIndex, match.index)}
        </span>
      );
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#f7f2eb]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      parts.push(
        <em key={key++} className="italic text-[#b3a8c4]/90">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('"') && token.endsWith('"')) {
      parts.push(
        <span key={key++} className="font-medium text-[#fffaf2]">
          {token}
        </span>
      );
    } else {
      parts.push(<span key={key++}>{token}</span>);
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(
      <span key={key++} className="text-[#ded7ce]">
        {text.slice(lastIndex)}
      </span>
    );
  }

  return parts;
}

export function RoleplayText({ content, streaming }: RoleplayTextProps) {
  const paragraphs = content.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  if (paragraphs.length === 0) {
    return (
      <p className="text-[#ded7ce]">
        {streaming ? <span className="bt-stream-cursor" /> : "..."}
      </p>
    );
  }

  return (
    <div className="space-y-2.5 leading-relaxed">
      {paragraphs.map((para, idx) => {
        const trimmed = para.trim();
        const isLast = idx === paragraphs.length - 1;

        if (trimmed.startsWith(">")) {
          const quoteText = trimmed.replace(/^>\s?/gm, "");
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-[#c5a059]/60 bg-[#0d0a11]/60 py-1.5 pl-3 pr-2 text-xs italic text-[#d8c7a3]"
            >
              {renderInline(quoteText)}
              {isLast && streaming && <span className="bt-stream-cursor" />}
            </blockquote>
          );
        }

        const lines = trimmed.split("\n");
        return (
          <p key={idx} className="whitespace-pre-wrap">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {renderInline(line)}
              </React.Fragment>
            ))}
            {isLast && streaming && <span className="bt-stream-cursor" />}
          </p>
        );
      })}
    </div>
  );
}
