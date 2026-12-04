import { createFileRoute } from "@tanstack/react-router";
import { ImportPage } from "@/components/dsa/ImportPage";
export const Route = createFileRoute("/ai-import")({
  head: () => ({
    meta: [
      { title: "AI Sheet Import · DSA Quest Tracker" },
      {
        name: "description",
        content:
          "Upload a question sheet or paste LeetCode links and preview a locally simulated pattern-based import.",
      },
      { property: "og:title", content: "AI Sheet Import · DSA Quest Tracker" },
      {
        property: "og:description",
        content: "Turn your question list into an organized practice collection.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ImportPage,
});
