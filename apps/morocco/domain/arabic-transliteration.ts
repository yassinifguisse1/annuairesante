/**
 * Lossy Arabic → Latin transliteration used only to suggest a Public Slug for a
 * name typed in Arabic script. It follows the French-style spelling common in
 * Morocco (ش → ch, و → ou, ال → el-) and drops what cannot be inferred from
 * unvocalized text, so the result is a starting point the user can edit.
 *
 * Dependency-free so the node test runner and Convex can both load it.
 */

const LETTERS: Readonly<Record<string, string>> = {
  "ء": "", // ء
  "آ": "a", // آ
  "أ": "a", // أ
  "ؤ": "ou", // ؤ
  "إ": "i", // إ
  "ئ": "i", // ئ
  "ا": "a", // ا
  "ب": "b", // ب
  "ة": "a", // ة
  "ت": "t", // ت
  "ث": "th", // ث
  "ج": "j", // ج
  "ح": "h", // ح
  "خ": "kh", // خ
  "د": "d", // د
  "ذ": "dh", // ذ
  "ر": "r", // ر
  "ز": "z", // ز
  "س": "s", // س
  "ش": "ch", // ش
  "ص": "s", // ص
  "ض": "d", // ض
  "ط": "t", // ط
  "ظ": "z", // ظ
  "ع": "a", // ع
  "غ": "gh", // غ
  "ف": "f", // ف
  "ق": "k", // ق
  "ك": "k", // ك
  "ل": "l", // ل
  "م": "m", // م
  "ن": "n", // ن
  "ه": "h", // ه
  "و": "ou", // و
  "ى": "a", // ى
  "ي": "i", // ي
  "ٱ": "a", // ٱ
  "پ": "p", // پ
  "ڤ": "v", // ڤ
  "ڨ": "g", // ڨ
  "ڭ": "g", // ڭ (Moroccan gaf)
  "گ": "g", // گ
  "ی": "i", // ی
  "َ": "a", // fatha
  "ِ": "i", // kasra
  "ُ": "ou", // damma
};

/** Tatweel, sukun, shadda, tanween and other marks carry no Latin letter. */
const SILENT_MARKS = /[ـً-ٍّ-ٰٟ]/g;
const ARABIC_SCRIPT = /[؀-ۿݐ-ݿ]/;
/** Courtesy titles written in Arabic: الدكتور(ة), دكتور(ة), د. */
const ARABIC_HONORIFIC = /^(?:ال)?دكتور(?:ة)?\s+|^د\.?\s+/u;
/** Word-initial definite article. */
const DEFINITE_ARTICLE = /(^|[\s،,.\-])ال(?=[ء-ي])/gu;

export function containsArabicScript(value: string): boolean {
  return ARABIC_SCRIPT.test(value);
}

export function stripArabicHonorific(value: string): string {
  return value.replace(ARABIC_HONORIFIC, "");
}

export function transliterateArabic(value: string): string {
  if (!containsArabicScript(value)) return value;
  let result = "";
  for (const character of value
    .replace(SILENT_MARKS, "")
    .replace(DEFINITE_ARTICLE, "$1el-")) {
    const code = character.codePointAt(0) ?? 0;
    if (code >= 0x0660 && code <= 0x0669) {
      result += String(code - 0x0660);
    } else if (code >= 0x06f0 && code <= 0x06f9) {
      result += String(code - 0x06f0);
    } else if (character === "،" || character === "؛" || character === "؟") {
      result += " ";
    } else {
      result += LETTERS[character] ?? character;
    }
  }
  return result;
}
