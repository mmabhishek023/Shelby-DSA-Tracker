import { createFileRoute } from "@tanstack/react-router";
import { RevisionPage } from "@/components/dsa/RevisionPage";
export const Route = createFileRoute("/revisions")({
  head: () => ({
    meta: [
      { title: "Today’s Revisions · DSA Quest Tracker" },
      {
        name: "description",
        content:
          "Revisit due and overdue LeetCode questions, reschedule practice, and build lasting mastery.",
      },
      { property: "og:title", content: "Today’s Revisions · DSA Quest Tracker" },
      {
        property: "og:description",
        content: "The best way to remember is to come back. Your daily revision queue.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RevisionPage,
});
