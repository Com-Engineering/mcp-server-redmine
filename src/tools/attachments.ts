import { Tool } from "@modelcontextprotocol/sdk/types.js";
import { TEXTILE_FORMAT_GUIDE } from "./text_formatting.js";

// Get attachment tool
export const ATTACHMENT_GET_TOOL: Tool = {
  name: "get_attachment",
  description:
    "Get an image attachment by its ID and return the image so it can be viewed. " +
    "Attachment IDs can be found with get_issue using include=attachments. " +
    "Only PNG, JPEG, GIF and WebP images up to 3.5MB are supported; other files are rejected. " +
    "Available since Redmine 1.3",
  inputSchema: {
    type: "object",
    properties: {
      id: {
        type: "number",
        description: "ID of the attachment to retrieve",
      },
    },
    required: ["id"],
  },
};

// Add attachment tool
export const ATTACHMENT_ADD_TOOL: Tool = {
  name: "add_attachment",
  description:
    "Upload local files and attach them to an existing issue, e.g. screenshots as test evidence. " +
    "Files are read from the machine running this MCP server, so pass absolute paths; relative paths are rejected. " +
    "For files saved by other tools (e.g. a Playwright screenshot), pass the full path of the saved file, " +
    "including the tool's output directory. " +
    "All files are attached in one issue update, optionally with a comment (notes). " +
    "Every file is checked before uploading; if a file is missing or an upload fails, nothing is attached. " +
    "Redmine rejects files larger than its configured maximum attachment size. " +
    "Available since Redmine 1.4",
  inputSchema: {
    type: "object",
    properties: {
      issue_id: {
        type: "number",
        description: "ID of the issue to attach files to",
      },
      file_paths: {
        type: "array",
        description: "Absolute paths of the local files to attach. The file name is used as the attachment name",
        items: {
          type: "string",
        },
        minItems: 1,
      },
      description: {
        type: "string",
        description: "Description set on every attached file",
      },
      notes: {
        type: "string",
        description: "Comment added to the issue together with the attachments. " + TEXTILE_FORMAT_GUIDE,
      },
      private_notes: {
        type: "boolean",
        description: "Set true to make the comment private",
      },
    },
    required: ["issue_id", "file_paths"],
  },
};

// Delete attachment tool
export const ATTACHMENT_DELETE_TOOL: Tool = {
  name: "delete_attachment",
  description:
    "Delete an attachment permanently by its ID. " +
    "Works for attachments of issues and wiki pages alike. " +
    "Attachment IDs can be found with get_issue using include=attachments, or with get_wiki_page. " +
    "This action cannot be undone. " +
    "Use only when the user has explicitly asked to delete this specific attachment; " +
    "never call it on your own initiative, e.g. to clean up after a test. " +
    "If unsure, ask the user first.",
  inputSchema: {
    type: "object",
    properties: {
      id: {
        type: "number",
        description: "ID of the attachment to delete",
      },
    },
    required: ["id"],
  },
};
