import { BaseClient } from "./base.js";
import {
  RedmineWikiPage,
  RedmineWikiPageIndexEntry,
  RedmineWikiPageUpdate,
  RedmineWikiPageSaveResult,
} from "../types/index.js";
import {
  RedmineWikiPageIndexEntrySchema,
  RedmineWikiPageSchema,
} from "../types/wiki/schema.js";

export class WikiClient extends BaseClient {
  /**
   * Base path of a project's wiki (project ID or identifier, URL-encoded)
   */
  private wikiPath(projectId: string | number): string {
    return `projects/${encodeURIComponent(String(projectId))}/wiki`;
  }

  /**
   * Path of a wiki page (title is URL-encoded, so non-ASCII titles work)
   */
  private pagePath(projectId: string | number, title: string, version?: number): string {
    const base = `${this.wikiPath(projectId)}/${encodeURIComponent(title)}`;
    return version !== undefined ? `${base}/${version}.json` : `${base}.json`;
  }

  /**
   * List all wiki pages of a project
   * Available since Redmine 2.2
   *
   * @param projectId Project ID or identifier
   * @returns Promise with the page index (title, parent, version, timestamps)
   */
  async listWikiPages(
    projectId: string | number
  ): Promise<{ wiki_pages: RedmineWikiPageIndexEntry[] }> {
    const response = await this.performRequest<{ wiki_pages: RedmineWikiPageIndexEntry[] }>(
      `${this.wikiPath(projectId)}/index.json`
    );
    return {
      wiki_pages: (response.wiki_pages ?? []).map(p => RedmineWikiPageIndexEntrySchema.parse(p)),
    };
  }

  /**
   * Get a wiki page (latest or a specific version)
   * Available since Redmine 2.2
   *
   * @param projectId Project ID or identifier
   * @param title Page title
   * @param options version: old version to get; includeAttachments: include attachment list
   * @returns Promise with the wiki page
   */
  async getWikiPage(
    projectId: string | number,
    title: string,
    options: { version?: number; includeAttachments?: boolean } = {}
  ): Promise<{ wiki_page: RedmineWikiPage }> {
    const query = options.includeAttachments ? "?include=attachments" : "";
    const response = await this.performRequest<{ wiki_page: RedmineWikiPage }>(
      this.pagePath(projectId, title, options.version) + query
    );
    return {
      wiki_page: RedmineWikiPageSchema.parse(response.wiki_page),
    };
  }

  /**
   * Create a wiki page, or update it if it already exists
   * Available since Redmine 2.2
   *
   * Redmine answers 201 with the page when it was created,
   * and 204 without a body when an existing page was updated.
   *
   * @param projectId Project ID or identifier
   * @param title Page title
   * @param page New text and optional comments, version, parent_title
   */
  async updateWikiPage(
    projectId: string | number,
    title: string,
    page: RedmineWikiPageUpdate
  ): Promise<RedmineWikiPageSaveResult> {
    const response = await this.performRequest<{ wiki_page?: RedmineWikiPage }>(
      this.pagePath(projectId, title),
      {
        method: "PUT",
        body: JSON.stringify({ wiki_page: page }),
      }
    );
    if (response.wiki_page) {
      return { created: true, wiki_page: RedmineWikiPageSchema.parse(response.wiki_page) };
    }
    return { created: false };
  }

  /**
   * Delete a wiki page with all its versions and attachments
   * Available since Redmine 2.2
   *
   * Child pages are not deleted; they become top-level pages.
   *
   * @param projectId Project ID or identifier
   * @param title Page title
   */
  async deleteWikiPage(projectId: string | number, title: string): Promise<void> {
    await this.performRequest(this.pagePath(projectId, title), {
      method: "DELETE",
    });
  }
}
