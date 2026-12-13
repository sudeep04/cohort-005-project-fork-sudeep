import { describe, it, expect } from "vitest";
import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { describeNoteDraft } from "../index";

describe("describeNoteDraft", () => {
  it("lets a Student save a new note", () => {
    const draft = describeNoteDraft("Remember 204 has no body", null);
    expect(draft).toEqual({
      length: 24,
      maxLength: MAX_NOTE_LENGTH,
      tooLong: false,
      empty: false,
      unchanged: false,
      canSave: true,
    });
  });

  it("does not offer Save for an empty first note", () => {
    const draft = describeNoteDraft("", null);
    expect(draft.empty).toBe(true);
    expect(draft.unchanged).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("treats whitespace alone as empty", () => {
    const draft = describeNoteDraft("   \n  ", null);
    expect(draft.empty).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("does not offer Save when only surrounding whitespace differs from the saved note", () => {
    const draft = describeNoteDraft("Saved text\n", "Saved text");
    expect(draft.unchanged).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("counts a note the way the server will store it, without surrounding whitespace", () => {
    const draft = describeNoteDraft(` ${"a".repeat(MAX_NOTE_LENGTH)}\n`, null);
    expect(draft.length).toBe(MAX_NOTE_LENGTH);
    expect(draft.tooLong).toBe(false);
    expect(draft.canSave).toBe(true);
  });

  it("does not offer Save when the draft matches the saved note", () => {
    const draft = describeNoteDraft("Saved text", "Saved text");
    expect(draft.unchanged).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("offers Save once the saved note is edited", () => {
    expect(describeNoteDraft("Saved text!", "Saved text").canSave).toBe(true);
  });

  it("allows a note exactly at the limit", () => {
    const draft = describeNoteDraft("a".repeat(MAX_NOTE_LENGTH), null);
    expect(draft.tooLong).toBe(false);
    expect(draft.canSave).toBe(true);
  });

  it("blocks a note one character over the limit", () => {
    const draft = describeNoteDraft("a".repeat(MAX_NOTE_LENGTH + 1), null);
    expect(draft.length).toBe(MAX_NOTE_LENGTH + 1);
    expect(draft.tooLong).toBe(true);
    expect(draft.canSave).toBe(false);
  });
});
