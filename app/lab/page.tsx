import { readManifest } from "@/lib/store";
import LabClient from "./lab-client";

type ImageRec = {
  id: string;
  type: "hero" | "variant";
  parentId?: string;
  path: string;
  params?: Record<string, unknown>;
  createdAt: number;
  tags?: string[];
};

export default async function LabPage() {
  const manifest = await readManifest();
  const images = manifest.images;

  return <LabClient images={images} />;
}