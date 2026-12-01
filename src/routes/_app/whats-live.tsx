import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { WhatsLivePage } from "@/client/features/whats-live/WhatsLivePage";

export const Route = createFileRoute("/_app/whats-live")({
  validateSearch: z.object({
    view: z.enum(["day", "week", "month"]).optional().catch(undefined),
  }),
  component: WhatsLivePage,
});
