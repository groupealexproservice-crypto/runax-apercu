import { rendreMarkdown } from '@/lib/domain/markdown';

/** Texte de programme : Markdown rendu, HTML étranger retiré. */
export function TexteMarkdown({ source }: { source: string }) {
  return <div className="texte-libre" dangerouslySetInnerHTML={{ __html: rendreMarkdown(source) }} />;
}
