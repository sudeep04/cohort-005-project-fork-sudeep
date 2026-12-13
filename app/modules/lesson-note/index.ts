import { MAX_NOTE_LENGTH } from "~/lib/notes";

export type NoteDraft = {
  /** Characters typed so far, shown beside the limit. */
  length: number;
  maxLength: number;
  tooLong: boolean;
  empty: boolean;
  /** The draft matches what is already saved, so saving would do nothing. */
  unchanged: boolean;
  canSave: boolean;
};

/**
 * What the note editor should show for the text a Student has typed:
 * the character count against the limit, and whether Save does anything.
 *
 * The save action trims the body before checking and storing it, so the
 * limit and the comparison with the saved note use the trimmed draft too.
 */
export function describeNoteDraft(
  draft: string,
  savedBody: string | null
): NoteDraft {
  const trimmed = draft.trim();
  const tooLong = trimmed.length > MAX_NOTE_LENGTH;
  const empty = trimmed.length === 0;
  const unchanged = trimmed === (savedBody ?? "");
  return {
    length: trimmed.length,
    maxLength: MAX_NOTE_LENGTH,
    tooLong,
    empty,
    unchanged,
    canSave: !tooLong && !empty && !unchanged,
  };
}
