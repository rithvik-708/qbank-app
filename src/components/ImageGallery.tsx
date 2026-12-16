"use client";

import { useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Captions from "yet-another-react-lightbox/plugins/captions";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/captions.css";
import type { Media } from "@/lib/types";

export default function ImageGallery({ media }: { media: Media[] }) {
  const [index, setIndex] = useState(-1);
  if (!media.length) return null;

  return (
    <>
      <div className="my-4 flex flex-wrap gap-3">
        {media.map((m, i) => (
          <figure key={m.url + i} className="max-w-full">
            <button type="button" onClick={() => setIndex(i)} className="block overflow-hidden rounded-lg border border-zinc-300 dark:border-zinc-700 hover:ring-2 hover:ring-sky-500" title="Click to zoom">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.caption || "Exhibit"} loading="lazy" className="max-h-72 w-auto max-w-full object-contain bg-black/5" />
            </button>
            {m.caption && <figcaption className="mt-1 max-w-sm text-xs text-zinc-500">{m.caption}</figcaption>}
          </figure>
        ))}
      </div>
      <Lightbox
        open={index >= 0}
        index={Math.max(index, 0)}
        close={() => setIndex(-1)}
        slides={media.map((m) => ({ src: m.url, description: m.caption, width: m.width, height: m.height }))}
        plugins={[Zoom, Captions]}
        zoom={{ maxZoomPixelRatio: 6, scrollToZoom: true }}
        carousel={{ finite: true }}
        controller={{ closeOnBackdropClick: true }}
      />
    </>
  );
}
