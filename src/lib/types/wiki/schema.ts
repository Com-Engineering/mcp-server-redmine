import { z } from "zod";
import { RedmineAttachmentSchema } from "../attachments/schema.js";

const ParentSchema = z.object({
  title: z.string(),
});

export const RedmineWikiPageIndexEntrySchema = z.object({
  title: z.string(),
  parent: ParentSchema.optional(),
  version: z.number(),
  created_on: z.string(),
  updated_on: z.string(),
});

export const RedmineWikiPageSchema = z.object({
  title: z.string(),
  parent: ParentSchema.optional(),
  text: z.string(),
  version: z.number(),
  author: z.object({
    id: z.number(),
    name: z.string(),
  }).optional(),
  comments: z.string().nullable().optional(),
  created_on: z.string(),
  updated_on: z.string(),
  attachments: z.array(RedmineAttachmentSchema).optional(),
});
