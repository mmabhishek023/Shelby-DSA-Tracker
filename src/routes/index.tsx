import { createFileRoute } from "@tanstack/react-router";
import { Tracker } from "@/components/dsa/Tracker";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Tracker · DSA Quest Tracker" },
      {
        name: "description",
        content:
          "Organize LeetCode questions by topic and pattern, track mastery, and schedule your next revision.",
      },
      { property: "og:title", content: "Tracker · DSA Quest Tracker" },
      {
        property: "og:description",
        content: "Your quest, one pattern at a time. Organize practice and make it stick.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Tracker,
});
