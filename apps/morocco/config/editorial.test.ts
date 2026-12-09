import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getAuthorBySlug,
  getPublishedArticleBySlug,
  listIndexableAuthors,
  listPublishedArticlesByAuthor,
  queryPublishedGuides,
} from "./editorial.ts";

describe("Morocco editorial fixtures", () => {
  it("only resolves published articles publicly", () => {
    assert.ok(
      getPublishedArticleBySlug("comment-choisir-lit-medicalise", "fr"),
    );
    assert.equal(
      getPublishedArticleBySlug("preparer-seance-reeducation-domicile", "fr"),
      undefined,
    );
    assert.equal(getPublishedArticleBySlug("article-inconnu", "fr"), undefined);
  });

  it("keeps French and Arabic as separate editorial content", () => {
    const french = getPublishedArticleBySlug(
      "comment-choisir-lit-medicalise",
      "fr",
    );
    const arabic = getPublishedArticleBySlug(
      "comment-choisir-lit-medicalise",
      "ar",
    );

    assert.equal(french?.title, "Comment choisir un lit médicalisé ?");
    assert.equal(arabic?.title, "كيف تختار سريرًا طبيًا؟");
    assert.notEqual(french?.body[0], arabic?.body[0]);
  });

  it("returns an opaque cursor contract without loading every guide", () => {
    const first = queryPublishedGuides({ locale: "fr", limit: 2 });
    assert.equal(first.items.length, 2);
    assert.match(first.pageInfo.nextCursor ?? "", /^guides_/);

    const second = queryPublishedGuides({
      locale: "fr",
      limit: 2,
      cursor: first.pageInfo.nextCursor ?? undefined,
    });
    assert.equal(second.pageInfo.hasPreviousPage, true);
    assert.notEqual(first.items[0]?.id, second.items[0]?.id);
  });

  it("filters by category and normalized search text", () => {
    const byCategory = queryPublishedGuides({
      locale: "fr",
      category: "materiel-medical",
      limit: 3,
    });
    assert.equal(byCategory.total, 1);

    const bySearch = queryPublishedGuides({
      locale: "fr",
      query: "medicalise",
      limit: 3,
    });
    assert.equal(bySearch.items[0]?.slug, "comment-choisir-lit-medicalise");
  });

  it("does not invent English editorial articles", () => {
    assert.equal(
      getPublishedArticleBySlug("comment-choisir-lit-medicalise", "en"),
      undefined,
    );
    assert.equal(queryPublishedGuides({ locale: "en", limit: 6 }).total, 0);
    assert.equal(listIndexableAuthors("en").length, 0);
  });

  it("only exposes authors with published articles", () => {
    const author = getAuthorBySlug("dr-salma-bennani", "fr");
    assert.ok(author);
    assert.ok(listPublishedArticlesByAuthor(author.id, "fr").length > 0);
    assert.ok(
      listIndexableAuthors("fr").some(
        (item) => item.slug === "dr-salma-bennani",
      ),
    );
  });
});
