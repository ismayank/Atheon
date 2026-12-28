type Page = { page_num?: number; markdown?: string; content?: string; blocks?: { reading_order?: number; text?: string }[] };

export function planText(result?: { documents?: { pages?: Page[] }[] }) {
  return (result?.documents ?? []).flatMap(doc => [...(doc.pages ?? [])]
    .sort((a, b) => (a.page_num ?? 0) - (b.page_num ?? 0))
    .map(page => page.markdown?.trim() || page.content?.trim() || [...(page.blocks ?? [])]
      .sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0))
      .map(block => block.text?.trim()).filter(Boolean).join('\n')))
    .filter(Boolean).join('\n\n');
}
