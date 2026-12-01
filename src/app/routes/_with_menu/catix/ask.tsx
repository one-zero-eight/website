import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_with_menu/catix/ask")({
  // The assistant lives at /catix now
  beforeLoad: ({ location }) => {
    throw redirect({
      href: `/catix${location.searchStr}${location.hash ? `#${location.hash}` : ""}`,
      replace: true,
    });
  },
});
