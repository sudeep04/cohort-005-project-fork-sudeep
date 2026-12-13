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

export function describeDraft(
  draft: string,
  savedBody: string | null,
  maxLength: number
): NoteDraft {
  const tooLong = draft.length > maxLength;
  const empty = draft.trim().length === 0;
  const unchanged = draft === (savedBody ?? "");
  return {
    length: draft.length,
    maxLength,
    tooLong,
    empty,
    unchanged,
    canSave: !tooLong && !empty && !unchanged,
  };
}
