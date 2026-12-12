import type { Metadata } from "next";
import { tStory } from "@/lib/strings.bg";
import { Story } from "./Story";

export const metadata: Metadata = { title: tStory.metaTitle };

export default function StoryPage() {
  return <Story />;
}
