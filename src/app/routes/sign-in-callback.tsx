import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/sign-in-callback")({
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div>
      Return to{" "}
      <Link to="/" className="text-primary underline">
        main page
      </Link>
    </div>
  );
}
