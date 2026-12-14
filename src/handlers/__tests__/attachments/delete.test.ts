import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import type { Mock } from 'jest-mock';
import { RedmineClient } from "../../../lib/client/index.js";
import { mockErrorResponse } from "../../../lib/__tests__/helpers/mocks.js";
import config from "../../../lib/config.js";
import { createAttachmentsHandlers } from "../../attachments.js";

const logger = {
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

const noContent = () => Promise.resolve(new Response(null, { status: 204 }));

describe("Attachments Handler (delete_attachment) - MCP Response", () => {
  let mockFetch: Mock;
  let handlers: ReturnType<typeof createAttachmentsHandlers>;

  beforeEach(() => {
    mockFetch = jest.spyOn(global, "fetch") as Mock;
    mockFetch.mockReset();
    handlers = createAttachmentsHandlers({
      client: new RedmineClient(),
      config,
      logger,
    });
  });

  it("deletes the attachment", async () => {
    // Arrange
    mockFetch.mockImplementationOnce(noContent);

    // Act
    const response = await handlers.delete_attachment({ id: 5 });

    // Assert
    expect(response).toEqual({
      content: [{ type: "text", text: "Attachment #5 deleted successfully" }],
      isError: false,
    });
    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(new URL("/attachments/5.json", config.redmine.host).toString());
    expect(options.method).toBe("DELETE");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("accepts a numeric string id", async () => {
    mockFetch.mockImplementationOnce(noContent);
    const response = await handlers.delete_attachment({ id: "7" });
    expect(response.isError).toBe(false);
    const [url] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(new URL("/attachments/7.json", config.redmine.host).toString());
  });

  it("rejects a missing id without calling the API", async () => {
    const response = await handlers.delete_attachment({});
    expect(response.isError).toBe(true);
    expect(response.content[0]).toEqual({ type: "text", text: expect.stringContaining("id is required") });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("rejects non-object arguments without calling the API", async () => {
    const response = await handlers.delete_attachment(null);
    expect(response.isError).toBe(true);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("explains a missing attachment instead of the raw 404 response", async () => {
    mockFetch.mockImplementationOnce(async () => mockErrorResponse(404, ["Not found"]));
    const response = await handlers.delete_attachment({ id: 999 });
    expect(response.isError).toBe(true);
    const text = (response.content[0] as { text: string }).text;
    expect(text).toContain("Attachment #999 not found");
    expect(text).toContain("include=attachments");
    expect(text).not.toContain("Redmine API error");
  });

  it("explains a 404 with an empty body (as Redmine actually returns it)", async () => {
    mockFetch.mockImplementationOnce(async () =>
      new Response("", { status: 404, statusText: "Not Found", headers: { "Content-Type": "application/json" } })
    );
    const response = await handlers.delete_attachment({ id: 5941 });
    expect(response.isError).toBe(true);
    const text = (response.content[0] as { text: string }).text;
    expect(text).toContain("Attachment #5941 not found");
    expect(text).not.toContain("Failed to parse");
  });

  it("explains a forbidden deletion", async () => {
    mockFetch.mockImplementationOnce(async () => mockErrorResponse(403, ["Forbidden"]));
    const response = await handlers.delete_attachment({ id: 5 });
    expect(response.isError).toBe(true);
    const text = (response.content[0] as { text: string }).text;
    expect(text).toContain("Not allowed to delete attachment #5 (403)");
  });

  it("passes other API errors through", async () => {
    mockFetch.mockImplementationOnce(async () => mockErrorResponse(500, ["Internal error"]));
    const response = await handlers.delete_attachment({ id: 5 });
    expect(response.isError).toBe(true);
    expect(response.content[0]).toEqual({ type: "text", text: expect.stringContaining("500") });
  });
});
