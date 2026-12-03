"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { track } from "@/lib/analytics/track";
import { embedUrl, posterUrl, type VideoProviderId } from "@/lib/video";

type Props = {
  provider: VideoProviderId;
  videoId: string;
  title: string;
  fallbackPoster?: string;
  /** حدث التحليلات عند التشغيل (يُرسل بعد الموافقة فقط) */
  playEvent?:
    | { event: "product_video_played"; productId: string }
    | { event: "tutorial_played"; tutorialId: string; productId?: string };
};

/** واجهة خفيفة: صورة + زر تشغيل. المشغّل (iframe) لا يُحمَّل إلا عند النقر. */
export function VideoFacade({
  provider,
  videoId,
  title,
  fallbackPoster,
  playEvent,
}: Props) {
  const t = useTranslations("Products.video");
  const [playing, setPlaying] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const embed = embedUrl(provider, videoId);
  if (!embed) return null;

  return (
    <div className="bg-muted relative aspect-video overflow-hidden rounded-xl">
      {playing ? (
        <iframe
          src={`${embed}${embed.includes("?") ? "&" : "?"}autoplay=1`}
          title={title}
          className="absolute inset-0 size-full"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            if (playEvent?.event === "product_video_played")
              track("product_video_played", {
                product_id: playEvent.productId,
              });
            if (playEvent?.event === "tutorial_played")
              track("tutorial_played", {
                tutorial_id: playEvent.tutorialId,
                product_id: playEvent.productId,
              });
            setPlaying(true);
          }}
          aria-label={t("play", { title })}
          className="group absolute inset-0 size-full"
        >
          {(() => {
            const src =
              (!posterFailed && posterUrl(provider, videoId)) || fallbackPoster;
            return src ? (
              <AppImage
                src={src}
                alt=""
                fill
                sizes="(min-width: 1024px) 66vw, 100vw"
                className="object-cover"
                onError={() => setPosterFailed(true)}
              />
            ) : null;
          })()}
          <span className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors group-hover:bg-black/40">
            <span className="bg-background text-foreground flex size-16 items-center justify-center rounded-full">
              <Play className="size-7 rtl:-scale-x-100" aria-hidden />
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
