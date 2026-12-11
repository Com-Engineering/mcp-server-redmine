/**
 * Guidance appended to every parameter whose text Redmine renders as formatted text
 * (issue description, notes, wiki text).
 *
 * The Redmine server this fork targets uses Textile. LLM clients tend to write Markdown
 * by default, which shows up as raw ** and ``` in Redmine, so spell out the Textile syntax
 * right where the value is written.
 */
export const TEXTILE_FORMAT_GUIDE =
  "Write in Textile markup, NOT Markdown (Markdown is shown as raw symbols). " +
  "Textile: bold *text* (not **text**), italic _text_, inline code @code@ (not `code`), " +
  "code block <pre>...</pre> (not ```), heading \"h2. Title\" at line start (not ## Title), " +
  "bullet list \"* item\" / nested \"** item\", numbered list \"# item\", " +
  "link \"label\":https://example.com (not [label](url)), issue link #123, " +
  "table |_. head |_. head |  then | cell | cell |. Separate paragraphs and blocks with a blank line";
