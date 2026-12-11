import { Tool } from "@modelcontextprotocol/sdk/types.js";
import { TEXTILE_FORMAT_GUIDE } from "./text_formatting.js";

const PROJECT_ID_PROPERTY = {
  type: "string",
  description: "Project ID as number or project identifier as text (e.g. my-project)",
};

const TITLE_PROPERTY = {
  type: "string",
  description:
    "Page title as shown in list_wiki_pages (e.g. Wiki, Setup_Guide). " +
    "Spaces are treated as underscores. Must not contain , . / ? ; : |",
};

// List wiki pages tool
export const WIKI_PAGE_LIST_TOOL: Tool = {
  name: "list_wiki_pages",
  description:
    "List all wiki pages of a project with their parent page, current version and last update time. " +
    "Use it to find the exact title before calling get_wiki_page, create_or_update_wiki_page or delete_wiki_page. " +
    "Requires the Wiki module to be enabled on the project. " +
    "Available since Redmine 2.2",
  inputSchema: {
    type: "object",
    properties: {
      project_id: PROJECT_ID_PROPERTY,
    },
    required: ["project_id"],
  },
};

// Get wiki page tool
export const WIKI_PAGE_GET_TOOL: Tool = {
  name: "get_wiki_page",
  description:
    "Get a wiki page: its metadata (title, parent, version, author, edit comment, attachments) " +
    "and, as a separate content block, the page text exactly as stored (Textile or Markdown, not escaped). " +
    "Pass the returned version to create_or_update_wiki_page so that edits made by others in the meantime are not overwritten. " +
    "Specify version to get an older version of the page. " +
    "Available since Redmine 2.2",
  inputSchema: {
    type: "object",
    properties: {
      project_id: PROJECT_ID_PROPERTY,
      title: TITLE_PROPERTY,
      version: {
        type: "number",
        description: "Version number to get. Omit to get the latest version",
      },
    },
    required: ["project_id", "title"],
  },
};

// Create or update wiki page tool
export const WIKI_PAGE_CREATE_OR_UPDATE_TOOL: Tool = {
  name: "create_or_update_wiki_page",
  description:
    "Create a wiki page, or update it if a page with this title already exists. " +
    "Replaces the whole page text, so to change only part of it, first get the current text " +
    "with get_wiki_page, edit it, and pass the full revised text. " +
    "When updating, pass the version from get_wiki_page; if someone else has edited the page since, " +
    "the update is rejected instead of overwriting their changes. " +
    "A misspelled title silently creates a new page, so check existing titles with list_wiki_pages first. " +
    "The result says whether the page was created or updated. " +
    "Available since Redmine 2.2",
  inputSchema: {
    type: "object",
    properties: {
      project_id: PROJECT_ID_PROPERTY,
      title: TITLE_PROPERTY,
      text: {
        type: "string",
        description: "Full page text that replaces the existing one. " + TEXTILE_FORMAT_GUIDE,
      },
      comments: {
        type: "string",
        description: "Edit comment shown in the page history",
      },
      version: {
        type: "number",
        description:
          "Version the edit is based on (from get_wiki_page). " +
          "If the page has been updated since, the update is rejected with a conflict error",
      },
      parent_title: {
        type: "string",
        description: "Title of an existing page to set as the parent page",
      },
    },
    required: ["project_id", "title", "text"],
  },
};

// Delete wiki page tool
export const WIKI_PAGE_DELETE_TOOL: Tool = {
  name: "delete_wiki_page",
  description:
    "Delete a wiki page permanently, including all its versions (history) and attachments. " +
    "This action cannot be undone. " +
    "Child pages are not deleted; they become top-level pages. " +
    "Use only when the user has explicitly asked to delete this specific page; " +
    "never call it on your own initiative, e.g. to clean up after a test. " +
    "If unsure, ask the user first. " +
    "Available since Redmine 2.2",
  inputSchema: {
    type: "object",
    properties: {
      project_id: PROJECT_ID_PROPERTY,
      title: TITLE_PROPERTY,
    },
    required: ["project_id", "title"],
  },
};
