import type { RedmineAttachment } from "../attachments/types.js";

/**
 * Entry of GET /projects/:project_id/wiki/index.json
 */
export interface RedmineWikiPageIndexEntry {
  title: string;
  parent?: {
    title: string;
  };
  version: number;
  created_on: string; // datetime
  updated_on: string; // datetime
}

/**
 * Wiki page (GET /projects/:project_id/wiki/:title.json)
 */
export interface RedmineWikiPage {
  title: string;
  parent?: {
    title: string;
  };
  text: string;
  version: number;
  author?: {
    id: number;
    name: string;
  };
  comments?: string | null; // edit comment of this version
  created_on: string; // datetime
  updated_on: string; // datetime
  attachments?: RedmineAttachment[];
}

/**
 * Body of PUT /projects/:project_id/wiki/:title.json
 */
export interface RedmineWikiPageUpdate {
  text: string;
  comments?: string;
  /**
   * Version the edit is based on. Redmine returns 409 Conflict
   * if the page has been updated since this version.
   */
  version?: number;
  parent_title?: string;
}

/**
 * Result of creating or updating a wiki page
 */
export interface RedmineWikiPageSaveResult {
  /** true when the page did not exist and was created (201) */
  created: boolean;
  /** Returned by Redmine only when the page was created */
  wiki_page?: RedmineWikiPage;
}
