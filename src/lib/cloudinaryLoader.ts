// next/image loaders that deliver Cloudinary images straight from Cloudinary's
// CDN instead of routing them through Next's own optimizer (/_next/image).
//
// Why: Cloudinary already renders optimised, format-negotiated (f_auto → webp/
// avif) images at any width. Passing a Cloudinary URL to the default Next
// optimizer made every image go through TWO optimisation passes plus an extra
// server round-trip (Next fetches the full Cloudinary render, then re-encodes a
// smaller copy). With a custom loader, next/image emits a responsive srcset of
// Cloudinary URLs directly — one pass, served by the CDN, correctly sized.

export function isCloudinary(src?: string | null): boolean {
  return !!src && src.includes("res.cloudinary.com") && src.includes("/upload/");
}

type LoaderArgs = { src: string; width: number; quality?: number };

/**
 * Build a next/image loader for Cloudinary sources. `aspect` (e.g. "4:5")
 * crops to that ratio with smart gravity — used by the fixed-ratio shop card;
 * omit it to keep the original framing (product gallery).
 *
 * The loader only transforms untouched Cloudinary upload URLs. If a URL already
 * carries transformations (f_auto/q_auto), it is returned unchanged so we never
 * stack conflicting transforms.
 */
export function cloudinaryLoaderFor({ aspect }: { aspect?: string } = {}) {
  return ({ src, width, quality }: LoaderArgs): string => {
    if (!isCloudinary(src)) return src;
    if (src.includes("f_auto") || src.includes("q_auto")) return src;

    const q = typeof quality === "number" && quality > 0 ? `q_${quality}` : "q_auto";
    const crop = aspect ? `,c_fill,g_auto,ar_${aspect}` : "";
    const transforms = `f_auto,${q}${crop},w_${width}`;
    return src.replace("/upload/", `/upload/${transforms}/`);
  };
}

// Shared singletons so React sees a stable loader reference across renders.
export const cloudinaryCardLoader = cloudinaryLoaderFor({ aspect: "4:5" });
export const cloudinaryPlainLoader = cloudinaryLoaderFor();
