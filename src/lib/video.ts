export type VideoProviderId = "YOUTUBE" | "BUNNY";

const YOUTUBE_ID = /^[\w-]{11}$/;
// Bunny: "libraryId/videoGuid"
const BUNNY_ID = /^\d+\/[0-9a-f-]{36}$/i;

export function isValidVideoId(
  provider: VideoProviderId,
  videoId: string,
): boolean {
  return provider === "YOUTUBE"
    ? YOUTUBE_ID.test(videoId)
    : BUNNY_ID.test(videoId);
}

/** رابط التضمين. يعيد null لمعرّف غير صالح (لا نبني روابط من مدخلات غير مفحوصة). */
export function embedUrl(
  provider: VideoProviderId,
  videoId: string,
): string | null {
  if (!isValidVideoId(provider, videoId)) return null;
  return provider === "YOUTUBE"
    ? `https://www.youtube-nocookie.com/embed/${videoId}`
    : `https://iframe.mediadelivery.net/embed/${videoId}`;
}

export function posterUrl(
  provider: VideoProviderId,
  videoId: string,
): string | null {
  if (provider === "YOUTUBE" && YOUTUBE_ID.test(videoId))
    return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  return null;
}

/** 125 → "2:05"، 3700 → "1:01:40" */
export function formatDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** مدة ISO 8601 لـ VideoObject: 125 → "PT2M5S" */
export function isoDuration(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}${s || (!h && !m) ? `${s}S` : ""}`;
}

/**
 * صورة مصغّرة تُعرض للجميع (قوائم، حاجب الدخول، JSON-LD).
 * فيديو المسجّلين لا نستعمل له صورة المزوّد لأن رابطها يكشف معرّف الفيديو؛
 * نستعمل غلاف التطبيق المرتبط إن وُجد.
 */
export function publicThumbnail(tutorial: {
  visibility: "PUBLIC" | "LOGGED_IN";
  videoProvider: VideoProviderId;
  videoId: string;
  product?: { coverImage: string } | null;
}): string | null {
  if (tutorial.visibility === "PUBLIC")
    return (
      posterUrl(tutorial.videoProvider, tutorial.videoId) ??
      tutorial.product?.coverImage ??
      null
    );
  return tutorial.product?.coverImage ?? null;
}
