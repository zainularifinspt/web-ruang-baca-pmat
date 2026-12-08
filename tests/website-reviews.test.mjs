import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPublicReviewSummary,
  validateReviewSubmission,
} from "../lib/website-reviews.ts";

test("validateReviewSubmission supports flexible anonymous identity and keeps suggestions private by default", () => {
  const pub = validateReviewSubmission({
    rating: 5,
    feedbackType: "ulasan",
    category: "chatbot",
    visitorRole: "Mahasiswa",
    reviewerName: "",
    comment: "Chatbot Tama sangat membantu mencari referensi skripsi geometri.",
    privateOnly: false,
  });
  assert.equal(pub.ok, true);
  if (pub.ok) {
    assert.equal(pub.value.isAnonymous, true);
    assert.equal(pub.value.reviewerName, "Pengunjung Anonim");
    assert.equal(pub.value.isPublic, true);
    assert.equal(pub.value.honeypotTripped, false);
  }

  const suggestion = validateReviewSubmission({
    rating: 4,
    feedbackType: "saran",
    category: "katalog",
    visitorRole: "Dosen",
    reviewerName: "Dr. Budi",
    comment: "Tambahkan filter tahun terbit yang lebih ringkas pada daftar skripsi.",
  });
  assert.equal(suggestion.ok, true);
  if (suggestion.ok) {
    assert.equal(suggestion.value.isAnonymous, false);
    assert.equal(suggestion.value.reviewerName, "Dr. Budi");
    assert.equal(suggestion.value.isPublic, false);
  }

  const spamLink = validateReviewSubmission({
    rating: 5,
    feedbackType: "ulasan",
    category: "tampilan",
    visitorRole: "Umum",
    reviewerName: "Guest",
    comment: "Kunjungi situs promo https://spam.example.org sekarang juga!",
  });
  assert.equal(spamLink.ok, true);
  if (spamLink.ok) {
    assert.equal(spamLink.value.isPublic, false);
  }

  const honeypot = validateReviewSubmission({
    rating: 5,
    comment: "Bot payload dengan panjang cukup.",
    website: "https://bot.invalid",
  });
  assert.equal(honeypot.ok, true);
  if (honeypot.ok) {
    assert.equal(honeypot.value.honeypotTripped, true);
    assert.equal(honeypot.value.isPublic, false);
  }

  assert.equal(
    validateReviewSubmission({ rating: 0, comment: "Komentar valid panjang." }).ok,
    false,
  );
  assert.equal(
    validateReviewSubmission({ rating: 5, comment: "Pendek" }).ok,
    false,
  );
});

test("buildPublicReviewSummary aggregates all ratings while exposing only public featured reviews", () => {
  const summary = buildPublicReviewSummary([
    {
      id: "r1",
      reviewerName: "Siti Rahma",
      isAnonymous: false,
      visitorRole: "Mahasiswa",
      rating: 5,
      feedbackType: "ulasan",
      category: "flipbook",
      comment: "Flipbook sangat nyaman dibaca di tablet.",
      isPublic: true,
      status: "baru",
      createdAt: "2026-12-08T01:00:00.000Z",
      updatedAt: "2026-12-08T01:00:00.000Z",
    },
    {
      id: "r2",
      reviewerName: "Pengunjung Anonim",
      isAnonymous: true,
      visitorRole: "Mahasiswa",
      rating: 3,
      feedbackType: "saran",
      category: "katalog",
      comment: "Saran perbaikan privat untuk tim pengelola ruang baca.",
      isPublic: false,
      status: "ditinjau",
      createdAt: "2026-12-08T02:00:00.000Z",
      updatedAt: "2026-12-08T02:00:00.000Z",
    },
  ]);

  assert.equal(summary.totalCount, 2);
  assert.equal(summary.averageRating, 4);
  assert.equal(summary.distribution[5], 1);
  assert.equal(summary.distribution[3], 1);
  assert.equal(summary.categoryCounts.flipbook, 1);
  assert.equal(summary.categoryCounts.katalog, 1);
  assert.equal(summary.featuredReviews.length, 1);
  assert.equal(summary.featuredReviews[0].id, "r1");
});
