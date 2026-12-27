"use client";
/**
 * Every picture is stored as AVIF in four widths, made by website-tools/pictures.mjs.
 * In the code a picture has a name without ending: "/img/rooms/sky/library". next/image asks here for the file of one width.
 */
export default function pictureFile({ src, width }: { src: string; width: number }) {
  return `${src}-${width}.avif`;
}
