import { jest, expect, describe, it, beforeEach } from '@jest/globals';
import type { Mock } from 'jest-mock';
import { AttachmentsClient } from '../../../client/attachments.js';
import { mockErrorResponse } from '../../helpers/mocks.js';
import config from '../../../config.js';
import { RedmineApiError } from '../../../client/base.js';

describe("Attachments API (DELETE)", () => {
  let client: AttachmentsClient;
  let mockFetch: Mock;

  beforeEach(() => {
    client = new AttachmentsClient();
    mockFetch = jest.spyOn(global, "fetch") as Mock;
    mockFetch.mockReset();
  });

  describe("DELETE /attachments/:id.json (deleteAttachment)", () => {
    it("sends a DELETE request with the API key", async () => {
      // Arrange
      mockFetch.mockImplementationOnce(async () => new Response(null, { status: 204 }));

      // Act
      await client.deleteAttachment(5);

      // Assert
      const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(new URL("/attachments/5.json", config.redmine.host).toString());
      expect(options).toMatchObject({
        method: "DELETE",
        headers: expect.objectContaining({
          "X-Redmine-API-Key": config.redmine.apiKey,
        }),
      });
    });

    it("throws RedmineApiError when the attachment is not found", async () => {
      mockFetch.mockImplementationOnce(async () => mockErrorResponse(404, ["Not found"]));
      await expect(client.deleteAttachment(999)).rejects.toThrow(RedmineApiError);
    });
  });
});
