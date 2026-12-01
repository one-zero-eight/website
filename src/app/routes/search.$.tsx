import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/search/$")({
  // The assistant moved from /search to /catix
  beforeLoad: ({ location, params }) => {
    throw redirect({
      href: `/catix/${params._splat ?? ""}${location.searchStr}${location.hash ? `#${location.hash}` : ""}`,
      replace: true,
    });
  },
});
