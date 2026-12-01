import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import type { Mock } from 'jest-mock';
import { WikiClient } from '../../../client/wiki.js';
import { mockResponse, mockErrorResponse } from '../../helpers/mocks.js';
import config from '../../../config.js';
import { RedmineApiError } from '../../../client/base.js';

const page = {
  title: "テスト_ページ",
  parent: { title: "Wiki" },
  text: "h1. Title\n\n<pre>a & b</pre>",
  version: 3,
  author: { id: 1, name: "Admin" },
  comments: "fix",
  created_on: "2026-12-01T00:00:00Z",
  updated_on: "2026-12-01T01:00:00Z",
};

const url = (path: string) => new URL(path, config.redmine.host).toString();

describe("Wiki API", () => {
  let client: WikiClient;
  let mockFetch: Mock;

  beforeEach(() => {
    client = new WikiClient();
    mockFetch = jest.spyOn(global, "fetch") as Mock;
    mockFetch.mockReset();
  });

  describe("GET /projects/:id/wiki/index.json (listWikiPages)", () => {
    it("returns the page index", async () => {
      // Arrange
      const entries = [
        { title: "Wiki", version: 2, created_on: "c", updated_on: "u" },
        { title: "Child", parent: { title: "Wiki" }, version: 1, created_on: "c", updated_on: "u" },
      ];
      mockFetch.mockImplementationOnce(async () => mockResponse({ wiki_pages: entries }));

      // Act
      const result = await client.listWikiPages("mat-test");

      // Assert
      expect(mockFetch.mock.calls[0][0]).toBe(url("/projects/mat-test/wiki/index.json"));
      expect(result.wiki_pages).toEqual(entries);
    });

    it("throws RedmineApiError when the wiki is not found", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => new Response(null, { status: 404 }));

      // Act & Assert
      await expect(client.listWikiPages("nope")).rejects.toThrow(RedmineApiError);
    });
  });

  describe("GET /projects/:id/wiki/:title.json (getWikiPage)", () => {
    it("URL-encodes non-ASCII titles and includes attachments when asked", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockResponse({ wiki_page: { ...page, attachments: [] } }));

      // Act
      const result = await client.getWikiPage("mat-test", "テスト ページ", { includeAttachments: true });

      // Assert
      expect(mockFetch.mock.calls[0][0]).toBe(
        url(`/projects/mat-test/wiki/${encodeURIComponent("テスト ページ")}.json?include=attachments`)
      );
      expect(result.wiki_page).toEqual({ ...page, attachments: [] });
    });

    it("gets an older version", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockResponse({ wiki_page: { ...page, version: 1 } }));

      // Act
      await client.getWikiPage(846, "Wiki", { version: 1 });

      // Assert
      expect(mockFetch.mock.calls[0][0]).toBe(url("/projects/846/wiki/Wiki/1.json"));
    });
  });

  describe("PUT /projects/:id/wiki/:title.json (updateWikiPage)", () => {
    it("reports created with the page when Redmine answers 201", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockResponse({ wiki_page: page }, { status: 201 }));

      // Act
      const result = await client.updateWikiPage("mat-test", "New", { text: "x", comments: "c", parent_title: "Wiki" });

      // Assert
      const [calledUrl, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).toBe(url("/projects/mat-test/wiki/New.json"));
      expect(options.method).toBe("PUT");
      expect(JSON.parse(options.body as string)).toEqual({
        wiki_page: { text: "x", comments: "c", parent_title: "Wiki" },
      });
      expect(result).toEqual({ created: true, wiki_page: page });
    });

    it("reports updated when Redmine answers 204", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => new Response(null, { status: 204 }));

      // Act
      const result = await client.updateWikiPage("mat-test", "Wiki", { text: "x", version: 3 });

      // Assert
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(JSON.parse(options.body as string)).toEqual({ wiki_page: { text: "x", version: 3 } });
      expect(result).toEqual({ created: false });
    });

    it("throws RedmineApiError with status 409 on a version conflict", async () => {
      // Arrange: Redmine sends 409 with an empty body
      mockFetch.mockImplementationOnce(async () =>
        new Response("", { status: 409, headers: { "Content-Type": "application/json" } })
      );

      // Act & Assert
      await expect(client.updateWikiPage("mat-test", "Wiki", { text: "x", version: 1 }))
        .rejects.toMatchObject({ status: 409 });
    });
  });

  describe("DELETE /projects/:id/wiki/:title.json (deleteWikiPage)", () => {
    it("sends DELETE to the page URL", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => new Response(null, { status: 204 }));

      // Act
      await client.deleteWikiPage("mat-test", "Wiki");

      // Assert
      const [calledUrl, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(calledUrl).toBe(url("/projects/mat-test/wiki/Wiki.json"));
      expect(options.method).toBe("DELETE");
    });

    it("throws RedmineApiError when the user cannot delete", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => mockErrorResponse(403, ["Forbidden"]));

      // Act & Assert
      await expect(client.deleteWikiPage("mat-test", "Wiki")).rejects.toThrow(RedmineApiError);
    });
  });
});
