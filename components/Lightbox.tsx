"use client";

import { useEffect, useRef } from "react";
import PhotoSwipeLightbox from "photoswipe/lightbox";
import "photoswipe/style.css";

interface LightboxProps {
  gallerySelector: string; // CSS selector for the gallery container
  children: React.ReactNode; // Should render anchors with data-pswp-width/height
}

export default function Lightbox({ gallerySelector, children }: LightboxProps) {
  const lightboxRef = useRef<PhotoSwipeLightbox | null>(null);

  useEffect(() => {
    if (lightboxRef.current) return;
    const lightbox = new PhotoSwipeLightbox({
      gallery: gallerySelector,
      children: "a",
      pswpModule: () => import("photoswipe"),
      wheelToZoom: true,
      clickToCloseNonZoomable: true,
      arrowPrevSVG: undefined,
      arrowNextSVG: undefined
    });
    lightbox.init();
    lightboxRef.current = lightbox;
    return () => {
      lightbox.destroy();
      lightboxRef.current = null;
    };
  }, [gallerySelector]);

  return <div className="pswp-gallery" id={gallerySelector.replace('#','')}>{children}</div>;
}
