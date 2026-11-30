import pieces from "./pieces.json";

type Credit = { file: string; author: string; license: string; page: string };
type Piece = { slug: string; item: { name: string }; photo?: Credit & { extra?: Credit[] } };

/** Every demo photo with who took it, for the credits page (CC licences ask for it). */
export const PHOTO_CREDITS = (pieces as unknown as Piece[]).flatMap((p) =>
  p.photo
    ? [p.photo, ...(p.photo.extra ?? [])].map((c, n) => ({
        src: `/demo/${n === 0 ? p.slug : `${p.slug}-${n + 1}`}_t.webp`,
        piece: p.item.name,
        author: c.author,
        license: c.license,
        page: c.page,
      }))
    : [],
);
