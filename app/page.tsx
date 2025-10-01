import { readManifest } from "@/lib/store";
import GalleryPage from "./gallery-page";

export default async function Home() {
  const manifest = await readManifest();
  return <GalleryPage images={manifest.images} />;
}