import { expect, describe, it } from '@jest/globals';
import {
  ATTACHMENT_ADD_TOOL,
  ATTACHMENT_DELETE_TOOL,
  ISSUE_CREATE_TOOL,
  ISSUE_DELETE_TOOL,
  ISSUE_UPDATE_TOOL,
  JOURNAL_UPDATE_TOOL,
  WIKI_PAGE_CREATE_OR_UPDATE_TOOL,
  WIKI_PAGE_DELETE_TOOL,
} from "../index.js";

/**
 * Tool descriptions are the only guidance an LLM client gets about how to
 * use a tool safely. Keep the key cautions from being dropped by accident.
 */
describe("Tool description guidance", () => {
  it("delete_issue requires an explicit user request", () => {
    expect(ISSUE_DELETE_TOOL.description).toContain("cannot be undone");
    expect(ISSUE_DELETE_TOOL.description).toContain("explicitly asked");
  });

  it("update_journal explains how to edit only part of a comment", () => {
    expect(JOURNAL_UPDATE_TOOL.description).toContain("Replaces the whole note text");
    expect(JOURNAL_UPDATE_TOOL.description).toContain("include=journals");
  });

  it("update_issue explains that description is replaced as a whole", () => {
    const description = (ISSUE_UPDATE_TOOL.inputSchema.properties as Record<string, { description: string }>)
      .description.description;
    expect(description).toContain("Replaces the whole description");
    expect(description).toContain("get_issue");
  });

  it("add_attachment asks for absolute paths of saved files", () => {
    expect(ATTACHMENT_ADD_TOOL.description).toContain("absolute paths");
    expect(ATTACHMENT_ADD_TOOL.description).toContain("full path of the saved file");
  });

  it("delete_attachment requires an explicit user request", () => {
    expect(ATTACHMENT_DELETE_TOOL.description).toContain("cannot be undone");
    expect(ATTACHMENT_DELETE_TOOL.description).toContain("explicitly asked");
  });

  it("delete_wiki_page requires an explicit user request", () => {
    expect(WIKI_PAGE_DELETE_TOOL.description).toContain("cannot be undone");
    expect(WIKI_PAGE_DELETE_TOOL.description).toContain("explicitly asked");
  });

  it("create_or_update_wiki_page explains full replacement, version and misspelled titles", () => {
    const description = WIKI_PAGE_CREATE_OR_UPDATE_TOOL.description;
    expect(description).toContain("Replaces the whole page text");
    expect(description).toContain("pass the version from get_wiki_page");
    expect(description).toContain("misspelled title silently creates a new page");
  });

  it("every formatted-text parameter asks for Textile, not Markdown", () => {
    const param = (tool: { inputSchema: { properties?: unknown } }, name: string) =>
      (tool.inputSchema.properties as Record<string, { description: string }>)[name].description;
    const targets = [
      param(ISSUE_CREATE_TOOL, "description"),
      param(ISSUE_UPDATE_TOOL, "description"),
      param(ISSUE_UPDATE_TOOL, "notes"),
      param(JOURNAL_UPDATE_TOOL, "notes"),
      param(ATTACHMENT_ADD_TOOL, "notes"),
      param(WIKI_PAGE_CREATE_OR_UPDATE_TOOL, "text"),
    ];
    for (const description of targets) {
      expect(description).toContain("Textile markup, NOT Markdown");
    }
  });
});
