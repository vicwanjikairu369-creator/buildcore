"use client";

import { useEffect, useState } from "react";

export function CloudinaryHeroMedia() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoUrl = process.env.NEXT_PUBLIC_CLOUDINARY_HERO_VIDEO_URL;
  const posterUrl = process.env.NEXT_PUBLIC_CLOUDINARY_HERO_POSTER_URL;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  if (!videoUrl || reduceMotion || videoFailed) {
    return posterUrl ? (
      // The poster is a static, env-provided fallback; no placeholder asset is invented.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={posterUrl}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full object-cover"
      />
    ) : null;
  }

  return (
    <video
      key={videoUrl}
      autoPlay
      muted
      loop
      playsInline
      poster={posterUrl}
      preload="metadata"
      aria-hidden="true"
      className="absolute inset-0 h-full w-full object-cover"
      onError={() => setVideoFailed(true)}
    >
      <source src={videoUrl} type="video/mp4" />
      {posterUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={posterUrl} alt="" />
      ) : null}
    </video>
  );
}
