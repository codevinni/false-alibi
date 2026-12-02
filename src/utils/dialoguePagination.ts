const DEFAULT_MAX_CHARS = 190;

function splitLongSegment(segment: string, maxChars: number): string[] {
  const words = segment.split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }

    if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      chunks.push(current);
      current = word;
    }
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

/**
 * Divide um texto de diálogo em blocos confortáveis para exibição e leitura via TTS,
 * respeitando limites de frase sempre que possível.
 */
export function paginateDialogue(
  rawText: string,
  maxChars: number = DEFAULT_MAX_CHARS,
): string[] {
  const normalized = rawText.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return [];
  }

  if (normalized.length <= maxChars) {
    return [normalized];
  }

  const sentences = normalized.match(/[^.!?…]+[.!?…]*/g) ?? [normalized];
  const pages: string[] = [];
  let current = '';

  for (const rawSentence of sentences) {
    const sentence = rawSentence.trim();
    if (!sentence) {
      continue;
    }

    if (sentence.length > maxChars) {
      if (current) {
        pages.push(current);
        current = '';
      }
      pages.push(...splitLongSegment(sentence, maxChars));
      continue;
    }

    if (!current) {
      current = sentence;
    } else if (current.length + 1 + sentence.length <= maxChars) {
      current = `${current} ${sentence}`;
    } else {
      pages.push(current);
      current = sentence;
    }
  }

  if (current) {
    pages.push(current);
  }

  return pages;
}
