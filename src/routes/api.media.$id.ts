import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/media/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { deliverMedia } = await import("@/lib/media/public.server");
        return deliverMedia(params.id);
      },
    },
  },
});
