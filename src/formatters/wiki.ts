import type {
  RedmineWikiPage,
  RedmineWikiPageIndexEntry,
} from "../lib/types/index.js";

/**
 * Escape XML special characters
 */
function escapeXml(unsafe: string | null | undefined): string {
  if (unsafe === null || unsafe === undefined) {
    return '';
  }
  return unsafe
    .replace(/[&]/g, '&amp;')
    .replace(/[<]/g, '&lt;')
    .replace(/[>]/g, '&gt;')
    .replace(/["]/g, '&quot;')
    .replace(/[']/g, '&apos;');
}

/**
 * Format the wiki page index
 */
export function formatWikiPages(projectId: string, pages: RedmineWikiPageIndexEntry[]): string {
  const items = pages.map(page => `  <wiki_page>
    <title>${escapeXml(page.title)}</title>
    ${page.parent ? `<parent>${escapeXml(page.parent.title)}</parent>` : ''}
    <version>${page.version}</version>
    <updated_on>${page.updated_on}</updated_on>
  </wiki_page>`);

  return `<wiki_pages project="${escapeXml(projectId)}" count="${pages.length}">
${items.join('\n')}
</wiki_pages>`;
}

/**
 * Format wiki page metadata (the page text is returned separately, unescaped)
 */
export function formatWikiPageMeta(page: RedmineWikiPage): string {
  const attachments = page.attachments?.length
    ? `
  <attachments>
    ${page.attachments.map(a => `<attachment id="${a.id}">${escapeXml(a.filename)} (${a.filesize} bytes)</attachment>`).join('\n    ')}
  </attachments>`
    : '';

  return `<wiki_page>
  <title>${escapeXml(page.title)}</title>
  ${page.parent ? `<parent>${escapeXml(page.parent.title)}</parent>` : ''}
  <version>${page.version}</version>
  ${page.author ? `<author>${escapeXml(page.author.name)}</author>` : ''}
  ${page.comments ? `<comments>${escapeXml(page.comments)}</comments>` : ''}
  <created_on>${page.created_on}</created_on>
  <updated_on>${page.updated_on}</updated_on>${attachments}
</wiki_page>`;
}
