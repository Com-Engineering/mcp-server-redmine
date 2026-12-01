import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import type { Mock } from 'jest-mock';
import { RedmineClient } from "../../../lib/client/index.js";
import { mockResponse, mockErrorResponse } from "../../../lib/__tests__/helpers/mocks.js";
import config from "../../../lib/config.js";
import { createWikiHandlers } from "../../wiki.js";

const logger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const page = {
  title: "Wiki",
  text: "h1. Title\n\n<pre>a & b \"q\"</pre>",
  version: 3,
  author: { id: 1, name: "Admin" },
  comments: "edit <comment>",
  created_on: "2026-12-01T00:00:00Z",
  updated_on: "2026-12-01T01:00:00Z",
  attachments: [{ id: 9, filename: "a.png", filesize: 10 }],
};

const url = (path: string) => new URL(path, config.redmine.host).toString();
const noContent = async () => new Response(null, { status: 204 });
const emptyError = (status: number) => async () =>
  new Response("", { status, headers: { "Content-Type": "application/json" } });

describe("Wiki Handlers - MCP Response", () => {
  let mockFetch: Mock;
  let handlers: ReturnType<typeof createWikiHandlers>;

  beforeEach(() => {
    mockFetch = jest.spyOn(global, "fetch") as Mock;
    mockFetch.mockReset();
    handlers = createWikiHandlers({ client: new RedmineClient(), config, logger });
  });

  describe("list_wiki_pages", () => {
    it("lists pages with parent and version", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockResponse({
        wiki_pages: [
          { title: "Wiki", version: 2, created_on: "c", updated_on: "u" },
          { title: "Child", parent: { title: "Wiki" }, version: 1, created_on: "c", updated_on: "u" },
        ],
      }));

      // Act
      const response = await handlers.list_wiki_pages({ project_id: "mat-test" });

      // Assert
      expect(response.isError).toBe(false);
      const text = response.content[0].text;
      expect(text).toContain('<wiki_pages project="mat-test" count="2">');
      expect(text).toContain("<title>Child</title>");
      expect(text).toContain("<parent>Wiki</parent>");
    });

    it("explains a 404 as a missing project or disabled wiki", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(emptyError(404));

      // Act
      const response = await handlers.list_wiki_pages({ project_id: "nope" });

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain("Wiki module is not enabled");
    });

    it("rejects a missing project_id without calling the API", async () => {
      // Act
      const response = await handlers.list_wiki_pages({});

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain("project_id is required");
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe("get_wiki_page", () => {
    it("returns escaped metadata and the raw text as separate blocks", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockResponse({ wiki_page: page }));

      // Act
      const response = await handlers.get_wiki_page({ project_id: "mat-test", title: "Wiki" });

      // Assert
      expect(mockFetch.mock.calls[0][0]).toBe(url("/projects/mat-test/wiki/Wiki.json?include=attachments"));
      expect(response.isError).toBe(false);
      expect(response.content).toHaveLength(2);
      expect(response.content[0].text).toContain("<version>3</version>");
      expect(response.content[0].text).toContain("<comments>edit &lt;comment&gt;</comments>");
      expect(response.content[0].text).toContain('<attachment id="9">a.png (10 bytes)</attachment>');
      // The text must come back exactly as stored, so it can be edited and resubmitted
      expect(response.content[1]).toEqual({ type: "text", text: page.text });
    });

    it("gets an older version", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockResponse({ wiki_page: { ...page, version: 1 } }));

      // Act
      await handlers.get_wiki_page({ project_id: "mat-test", title: "Wiki", version: 1 });

      // Assert
      expect(mockFetch.mock.calls[0][0]).toBe(url("/projects/mat-test/wiki/Wiki/1.json?include=attachments"));
    });

    it("explains a 404 as a missing page", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(emptyError(404));

      // Act
      const response = await handlers.get_wiki_page({ project_id: "mat-test", title: "Missing" });

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain('Wiki page "Missing" not found');
      expect(response.content[0].text).toContain("list_wiki_pages");
    });
  });

  describe("create_or_update_wiki_page", () => {
    it("reports a created page with its version", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () =>
        mockResponse({ wiki_page: { ...page, title: "New_Page", version: 1 } }, { status: 201 })
      );

      // Act
      const response = await handlers.create_or_update_wiki_page({
        project_id: "mat-test",
        title: "New Page",
        text: "hello",
        comments: "first",
        parent_title: "Wiki",
      });

      // Assert
      expect(response).toEqual({
        content: [{ type: "text", text: 'Wiki page "New_Page" created in project mat-test (version 1)' }],
        isError: false,
      });
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(JSON.parse(options.body as string)).toEqual({
        wiki_page: { text: "hello", comments: "first", parent_title: "Wiki" },
      });
    });

    it("reports an updated page with the new version read back", async () => {
      // Arrange
      mockFetch
        .mockImplementationOnce(noContent)
        .mockImplementationOnce(async () => mockResponse({ wiki_page: { ...page, version: 4 } }));

      // Act
      const response = await handlers.create_or_update_wiki_page({
        project_id: "mat-test",
        title: "Wiki",
        text: "updated",
        version: 3,
      });

      // Assert
      expect(response).toEqual({
        content: [{ type: "text", text: 'Wiki page "Wiki" updated in project mat-test (now version 4)' }],
        isError: false,
      });
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(JSON.parse(options.body as string)).toEqual({ wiki_page: { text: "updated", version: 3 } });
    });

    it("still reports success when reading back the version fails", async () => {
      // Arrange
      mockFetch
        .mockImplementationOnce(noContent)
        .mockImplementationOnce(async () => mockErrorResponse(500, ["boom"]));

      // Act
      const response = await handlers.create_or_update_wiki_page({ project_id: "mat-test", title: "Wiki", text: "x" });

      // Assert
      expect(response).toEqual({
        content: [{ type: "text", text: 'Wiki page "Wiki" updated in project mat-test' }],
        isError: false,
      });
    });

    it("explains a version conflict", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(emptyError(409));

      // Act
      const response = await handlers.create_or_update_wiki_page({
        project_id: "mat-test",
        title: "Wiki",
        text: "stale",
        version: 1,
      });

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain("has been updated since version 1");
      expect(response.content[0].text).toContain("Nothing was saved");
    });

    it("points at the parent page on a 422 without details", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockErrorResponse(422, []));

      // Act
      const response = await handlers.create_or_update_wiki_page({
        project_id: "mat-test",
        title: "Child",
        text: "x",
        parent_title: "NoSuchParent",
      });

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain('parent page "NoSuchParent" exists');
    });

    it("keeps Redmine's messages on a 422 with details", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockErrorResponse(422, ["Text is too long"]));

      // Act
      const response = await handlers.create_or_update_wiki_page({ project_id: "mat-test", title: "Wiki", text: "x" });

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain("Text is too long");
    });

    it.each([
      ["missing title", { project_id: "p", text: "x" }, "title is required"],
      ["title with a dot", { project_id: "p", title: "a.b", text: "x" }, "must not contain"],
      ["title with a slash", { project_id: "p", title: "a/b", text: "x" }, "must not contain"],
      ["missing text", { project_id: "p", title: "Wiki" }, "text is required"],
      ["blank text", { project_id: "p", title: "Wiki", text: " \n " }, "text must not be empty"],
      ["version zero", { project_id: "p", title: "Wiki", text: "x", version: 0 }, "positive integer"],
      ["fractional version", { project_id: "p", title: "Wiki", text: "x", version: 1.5 }, "positive integer"],
      ["bad parent_title", { project_id: "p", title: "Wiki", text: "x", parent_title: "a?b" }, "parent_title must not contain"],
    ])("rejects %s without calling the API", async (_label, args, message) => {
      // Act
      const response = await handlers.create_or_update_wiki_page(args);

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain(message);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe("delete_wiki_page", () => {
    it("deletes the page and reports success", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(noContent);

      // Act
      const response = await handlers.delete_wiki_page({ project_id: 846, title: "Wiki" });

      // Assert
      expect(response).toEqual({
        content: [{ type: "text", text: 'Wiki page "Wiki" deleted from project 846' }],
        isError: false,
      });
      const [calledUrl, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).toBe(url("/projects/846/wiki/Wiki.json"));
      expect(options.method).toBe("DELETE");
    });

    it("explains a 404 as a missing page", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(emptyError(404));

      // Act
      const response = await handlers.delete_wiki_page({ project_id: "mat-test", title: "Gone" });

      // Assert
      expect(response.isError).toBe(true);
      expect(response.content[0].text).toContain('Wiki page "Gone" not found');
    });

    it("rejects a missing title without calling the API", async () => {
      // Act
      const response = await handlers.delete_wiki_page({ project_id: "mat-test" });

      // Assert
      expect(response.isError).toBe(true);
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});
