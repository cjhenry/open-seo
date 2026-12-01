import { Badge } from "@/client/components/ui/badge";
import { EmptyState } from "@/client/components/EmptyState";
import {
  formatCaymanDateTime,
  type UpcomingPost,
} from "@/shared/postizUpcoming";

export function UpcomingPosts({
  posts,
  pending,
}: {
  posts: UpcomingPost[];
  pending: boolean;
}) {
  if (posts.length === 0 && !pending) {
    return (
      <EmptyState
        variant="plain"
        title="Nothing coming up"
        description="No drafts or scheduled posts in the next 30 days."
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Read-only. Nothing here can schedule, publish, edit, or delete a post.
      </p>
      {pending && posts.length === 0 ? (
        <p className="text-sm text-muted-foreground">Loading upcoming posts…</p>
      ) : null}
      {posts.map((post) => (
        <UpcomingCard key={post.id} post={post} />
      ))}
    </div>
  );
}

export function UpcomingCard({
  post,
  dashed = false,
}: {
  post: UpcomingPost;
  dashed?: boolean;
}) {
  const when = formatCaymanDateTime(post.publishDate) ?? post.publishDate;
  const channel =
    post.channel.name && post.channel.name !== post.channel.label
      ? `${post.channel.label} · ${post.channel.name}`
      : post.channel.label;

  return (
    <article
      className={`space-y-3 rounded-xl border bg-card p-4 ${
        dashed ? "border-dashed border-foreground/30" : "border-border"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{channel}</Badge>
        <Badge variant={statusVariant(post.state)}>{post.statusLabel}</Badge>
        <time
          dateTime={post.publishDate}
          className="text-xs text-muted-foreground"
        >
          {when}
        </time>
      </div>
      <p className="text-sm leading-relaxed">
        {post.captionPreview || "No post text"}
      </p>
      <p className="text-sm">
        {post.linkUrl ? (
          <a
            href={post.linkUrl}
            target="_blank"
            rel="noreferrer"
            className="break-all text-foreground underline decoration-foreground/25 underline-offset-4"
          >
            {post.linkKind === "release" ? "Release URL" : "Open in Postiz"}
          </a>
        ) : (
          <span className="text-muted-foreground">No link</span>
        )}
      </p>
    </article>
  );
}

function statusVariant(
  state: UpcomingPost["state"],
): "outline" | "info" | "destructive" {
  if (state === "ERROR") return "destructive";
  if (state === "QUEUE") return "info";
  return "outline";
}
