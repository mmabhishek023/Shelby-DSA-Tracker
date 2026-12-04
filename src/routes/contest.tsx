import { createFileRoute } from "@tanstack/react-router";
import { ContestPage } from "@/components/dsa/ContestPage";
export const Route = createFileRoute("/contest")({
  head: () => ({
    meta: [
      { title: "Sunday Contest · DSA Quest Tracker" },
      {
        name: "description",
        content:
          "Challenge yourself with a timed 60-minute contest of 3 to 5 questions from your practice collection.",
      },
      { property: "og:title", content: "Sunday Contest · DSA Quest Tracker" },
      {
        property: "og:description",
        content: "A quiet hour. A few problems. Just you and the challenge.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContestPage,
});
