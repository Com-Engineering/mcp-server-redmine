import {
  HandlerContext,
  ToolResponse,
  asNumber,
  ValidationError,
} from "./types.js";
import * as formatters from "../formatters/index.js";
import { RedmineApiError } from "../lib/client/base.js";
import type { RedmineWikiPageUpdate } from "../lib/types/index.js";

/**
 * Characters Redmine does not allow in wiki page titles
 * (WikiPage validates title against /\A[^,\.\/\?\;\|\:]*\z/)
 */
const INVALID_TITLE_CHARS = /[,./?;:|]/;

function errorResponse(message: string): ToolResponse {
  return {
    content: [{ type: "text", text: message }],
    isError: true,
  };
}

function successResponse(...texts: string[]): ToolResponse {
  return {
    content: texts.map(text => ({ type: "text", text })),
    isError: false,
  };
}

function requireArgs(args: unknown): Record<string, unknown> {
  if (typeof args !== 'object' || args === null) {
    throw new ValidationError("Arguments must be an object");
  }
  return args as Record<string, unknown>;
}

/**
 * Validate project_id (project ID or identifier)
 */
function requireProjectId(argsObj: Record<string, unknown>): string {
  const value = argsObj.project_id;
  if ((typeof value !== "string" && typeof value !== "number") || String(value).trim() === "") {
    throw new ValidationError("project_id is required (project ID or identifier)");
  }
  return String(value).trim();
}

/**
 * Validate a wiki page title
 */
function validateTitle(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`${name} is required and must be a non-empty string`);
  }
  const title = value.trim();
  if (INVALID_TITLE_CHARS.test(title)) {
    throw new ValidationError(`${name} must not contain any of , . / ? ; : | (got: ${title})`);
  }
  return title;
}

/**
 * Validate a page version number
 */
function validateVersion(value: unknown): number {
  const version = asNumber(value);
  if (!Number.isInteger(version) || version < 1) {
    throw new ValidationError(`version must be a positive integer (got: ${value})`);
  }
  return version;
}

/**
 * Message for a page/project that was not found
 */
function notFoundMessage(projectId: string, title?: string): string {
  return title !== undefined
    ? `Wiki page "${title}" not found in project ${projectId}. ` +
      "Check the title with list_wiki_pages; the project may also not exist or not have the Wiki module enabled."
    : `Wiki not found for project ${projectId}. ` +
      "The project may not exist, or its Wiki module is not enabled.";
}

/**
 * Convert an error into an error response.
 * Redmine answers 409 and some 422s with an empty body, so explain them here.
 */
function toErrorResponse(
  error: unknown,
  ctx: { projectId?: string; title?: string; version?: number; parentTitle?: string; pageExpected?: boolean }
): ToolResponse {
  if (error instanceof RedmineApiError && ctx.projectId !== undefined) {
    if (error.status === 404) {
      return errorResponse(notFoundMessage(ctx.projectId, ctx.pageExpected ? ctx.title : undefined));
    }
    if (error.status === 409) {
      return errorResponse(
        `Conflict: wiki page "${ctx.title}" has been updated since version ${ctx.version}. ` +
        "Nothing was saved. Get the latest text and version with get_wiki_page, " +
        "apply your changes to that text, and retry with the new version."
      );
    }
    const hasDetails = error.errors.some(e => e.trim() !== "");
    if (error.status === 422 && !hasDetails) {
      return errorResponse(
        `Redmine rejected wiki page "${ctx.title}" (422) without details.` +
        (ctx.parentTitle !== undefined
          ? ` Check that the parent page "${ctx.parentTitle}" exists with list_wiki_pages.`
          : "")
      );
    }
  }
  return errorResponse(error instanceof Error ? error.message : String(error));
}

/**
 * Creates handlers for wiki-related operations
 * @param context Handler context containing the Redmine client and config
 * @returns Object containing all wiki-related handlers
 */
export function createWikiHandlers(context: HandlerContext) {
  const { client } = context;

  return {
    /**
     * Lists all wiki pages of a project
     */
    list_wiki_pages: async (args: unknown): Promise<ToolResponse> => {
      let projectId: string | undefined;
      try {
        const argsObj = requireArgs(args);
        projectId = requireProjectId(argsObj);

        const { wiki_pages } = await client.wiki.listWikiPages(projectId);

        return successResponse(formatters.formatWikiPages(projectId, wiki_pages));
      } catch (error) {
        return toErrorResponse(error, { projectId });
      }
    },

    /**
     * Gets a wiki page; metadata and raw text are returned as separate blocks
     */
    get_wiki_page: async (args: unknown): Promise<ToolResponse> => {
      let projectId: string | undefined;
      let title: string | undefined;
      try {
        const argsObj = requireArgs(args);
        projectId = requireProjectId(argsObj);
        title = validateTitle(argsObj.title, "title");
        const version = 'version' in argsObj && argsObj.version !== undefined && argsObj.version !== null
          ? validateVersion(argsObj.version)
          : undefined;

        const { wiki_page } = await client.wiki.getWikiPage(projectId, title, {
          version,
          includeAttachments: true,
        });

        // The text is returned unescaped so it can be edited and sent back as-is
        return successResponse(formatters.formatWikiPageMeta(wiki_page), wiki_page.text);
      } catch (error) {
        return toErrorResponse(error, { projectId, title, pageExpected: true });
      }
    },

    /**
     * Creates a wiki page, or updates it if it already exists
     */
    create_or_update_wiki_page: async (args: unknown): Promise<ToolResponse> => {
      let projectId: string | undefined;
      let title: string | undefined;
      let version: number | undefined;
      let parentTitle: string | undefined;
      try {
        const argsObj = requireArgs(args);
        projectId = requireProjectId(argsObj);
        title = validateTitle(argsObj.title, "title");

        if (typeof argsObj.text !== "string") {
          throw new ValidationError("text is required and must be a string");
        }
        // Redmine rejects blank text (422); deleting a page is delete_wiki_page's job
        if (argsObj.text.trim() === "") {
          throw new ValidationError("text must not be empty");
        }

        const params: RedmineWikiPageUpdate = { text: argsObj.text };
        if (argsObj.comments !== undefined && argsObj.comments !== null) {
          params.comments = String(argsObj.comments);
        }
        if (argsObj.version !== undefined && argsObj.version !== null) {
          version = validateVersion(argsObj.version);
          params.version = version;
        }
        if (argsObj.parent_title !== undefined && argsObj.parent_title !== null) {
          parentTitle = validateTitle(argsObj.parent_title, "parent_title");
          params.parent_title = parentTitle;
        }

        const result = await client.wiki.updateWikiPage(projectId, title, params);

        if (result.created) {
          const page = result.wiki_page;
          return successResponse(
            `Wiki page "${page?.title ?? title}" created in project ${projectId}` +
            (page ? ` (version ${page.version})` : "")
          );
        }

        // Redmine returns no body on update, so read back the new version.
        // The update itself has succeeded, so a failure here is not an error.
        let newVersion = "";
        try {
          const { wiki_page } = await client.wiki.getWikiPage(projectId, title);
          newVersion = ` (now version ${wiki_page.version})`;
        } catch {
          // ignore
        }
        return successResponse(`Wiki page "${title}" updated in project ${projectId}${newVersion}`);
      } catch (error) {
        return toErrorResponse(error, { projectId, title, version, parentTitle });
      }
    },

    /**
     * Deletes a wiki page
     */
    delete_wiki_page: async (args: unknown): Promise<ToolResponse> => {
      let projectId: string | undefined;
      let title: string | undefined;
      try {
        const argsObj = requireArgs(args);
        projectId = requireProjectId(argsObj);
        title = validateTitle(argsObj.title, "title");

        await client.wiki.deleteWikiPage(projectId, title);

        return successResponse(`Wiki page "${title}" deleted from project ${projectId}`);
      } catch (error) {
        return toErrorResponse(error, { projectId, title, pageExpected: true });
      }
    },
  };
}
