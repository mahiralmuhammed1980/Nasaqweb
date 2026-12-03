import { describe, expect, it } from "vitest";
import {
  embedUrl,
  formatDuration,
  isoDuration,
  isValidVideoId,
  posterUrl,
  publicThumbnail,
} from "./video";

describe("video", () => {
  it("يقبل معرّف YouTube صحيحاً ويبني رابطاً بلا كوكيز", () => {
    expect(embedUrl("YOUTUBE", "M7lc1UVf-VE")).toBe(
      "https://www.youtube-nocookie.com/embed/M7lc1UVf-VE",
    );
    expect(posterUrl("YOUTUBE", "M7lc1UVf-VE")).toContain("i.ytimg.com");
  });
  it("يرفض المعرّفات الخبيثة", () => {
    expect(isValidVideoId("YOUTUBE", '"><script>')).toBe(false);
    expect(embedUrl("YOUTUBE", "../../evil")).toBeNull();
  });
  it("Bunny يتطلب libraryId/guid", () => {
    expect(
      isValidVideoId("BUNNY", "123/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"),
    ).toBe(true);
    expect(isValidVideoId("BUNNY", "abc")).toBe(false);
    expect(
      posterUrl("BUNNY", "123/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"),
    ).toBeNull();
  });
});

describe("duration helpers", () => {
  it("formats", () => {
    expect(formatDuration(125)).toBe("2:05");
    expect(formatDuration(3700)).toBe("1:01:40");
  });
  it("iso", () => {
    expect(isoDuration(125)).toBe("PT2M5S");
    expect(isoDuration(3600)).toBe("PT1H");
    expect(isoDuration(45)).toBe("PT45S");
  });
});

describe("publicThumbnail", () => {
  const base = {
    videoProvider: "YOUTUBE" as const,
    videoId: "M7lc1UVf-VE",
    product: { coverImage: "/cover.png" },
  };
  it("uses provider poster for public videos", () =>
    expect(publicThumbnail({ ...base, visibility: "PUBLIC" })).toContain(
      "i.ytimg.com",
    ));
  it("never leaks the video id for members-only videos", () => {
    expect(publicThumbnail({ ...base, visibility: "LOGGED_IN" })).toBe(
      "/cover.png",
    );
    expect(
      publicThumbnail({ ...base, visibility: "LOGGED_IN", product: null }),
    ).toBeNull();
  });
});
