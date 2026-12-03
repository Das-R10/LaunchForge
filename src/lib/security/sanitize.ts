const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi,
  /disregard\s+(all\s+)?(previous|prior|system)\s+instructions?/gi,
  /you\s+are\s+now\s+(a|an)\s+/gi,
  /system\s*:\s*/gi,
  /assistant\s*:\s*/gi,
  /<\s*\/?\s*(system|prompt|instruction|tool_call)\s*>/gi,
  /```\s*(system|instruction)/gi,
];

/**
 * Sanitizes untrusted text retrieved from external GitHub repositories or websites
 * before passing it to an LLM, preventing prompt-injection hijacking while preserving
 * factual product information.
 */
export function sanitizeUntrustedText(input: string, maxLength = 12000): string {
  if (!input) return "";
  let cleaned = input
    .replace(/\u0000/g, "")
    .replace(/[\r\t]+/g, " ")
    .slice(0, maxLength);

  for (const pattern of INJECTION_PATTERNS) {
    cleaned = cleaned.replace(pattern, "[sanitized-text]");
  }

  return cleaned.trim();
}

export function wrapUntrustedEvidence(label: string, content: string): string {
  const safeContent = sanitizeUntrustedText(content);
  return `<untrusted_product_evidence source="${label.replace(/"/g, "")}">\n${safeContent}\n</untrusted_product_evidence>`;
}
