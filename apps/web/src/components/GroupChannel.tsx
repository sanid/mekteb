import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink, Megaphone } from "lucide-react";

import { ActionForm } from "@/components/ActionForm";
import { buttonVariants } from "@/components/ui/button";
import { listCard } from "@/components/ui/surfaces";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { deleteChannelPost, editChannelPost, postToChannel } from "@/lib/group-channel-actions";

const field = "w-full rounded-lg border border-card-border bg-background px-3 py-2 text-sm";

/**
 * One group's read-only channel. With `canPost` (the group's teachers,
 * admins) it adds the post form and edit/delete on the viewer's own posts;
 * everyone else only reads. `since` highlights posts newer than the reader's
 * last visit.
 */
export async function GroupChannel({
  groupId,
  viewerId,
  canPost,
  title,
  limit = 30,
  since,
}: {
  groupId: string;
  viewerId: string;
  canPost: boolean;
  title?: string;
  limit?: number;
  since?: string | null;
}) {
  const t = await getTranslations("Messaging");
  const locale = await getLocale();
  const supabase = await createClient();

  const { data: posts } = await supabase
    .from("group_channel_posts")
    .select("id, author_id, author_name, body, link_url, created_at, edited_at")
    .eq("group_id", groupId)
    .order("created_at", { ascending: false })
    .limit(limit);

  return (
    <section className="space-y-3">
      {title ? (
        <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
          <Megaphone className="h-4 w-4 text-muted" />
          {title}
        </h2>
      ) : null}
      {!canPost ? <p className="text-xs text-muted">{t("channelReadOnly")}</p> : null}

      {canPost ? (
        <ActionForm action={postToChannel.bind(null, groupId)} successMessage={t("channelPosted")} className="space-y-2 rounded-xl border border-card-border bg-card p-4">
          <textarea name="body" required rows={3} maxLength={4000} placeholder={t("channelPlaceholder")} className={field} />
          <input name="link_url" type="url" placeholder={t("channelLinkPlaceholder")} className={field} />
          <button type="submit" className={buttonVariants({ size: "sm" })}>{t("channelPost")}</button>
        </ActionForm>
      ) : null}

      {(posts ?? []).length === 0 ? (
        <p className="text-sm text-muted">{t("channelEmpty")}</p>
      ) : (
        <ul className={listCard}>
          {(posts ?? []).map((p) => {
            const isNew = since ? p.created_at > since : false;
            const own = canPost && p.author_id === viewerId;
            return (
              <li key={p.id} className={`space-y-1.5 px-4 py-3 ${isNew ? "bg-accent-subtle/40" : ""}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="font-semibold text-foreground">{p.author_name ?? "—"}</span>
                  <span>{formatDate(p.created_at, locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                  {p.edited_at ? <span>· {t("channelEdited")}</span> : null}
                  {isNew ? <span className="rounded-full bg-accent px-1.5 py-px text-[10px] font-semibold text-primary-foreground">{t("channelNew")}</span> : null}
                </div>
                <p className="whitespace-pre-wrap text-sm">{p.body}</p>
                {p.link_url ? (
                  <a href={p.link_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
                    <ExternalLink className="h-3.5 w-3.5" />
                    {p.link_url.replace(/^https?:\/\//, "").slice(0, 60)}
                  </a>
                ) : null}
                {own ? (
                  <details className="text-xs">
                    <summary className="w-fit cursor-pointer text-muted">{t("channelEdit")}</summary>
                    <div className="mt-2 space-y-2">
                      <ActionForm action={editChannelPost.bind(null, p.id)} successMessage={t("channelSaved")} resetOnSuccess={false} className="space-y-2">
                        <textarea name="body" required rows={3} maxLength={4000} defaultValue={p.body} className={field} />
                        <input name="link_url" type="url" defaultValue={p.link_url ?? ""} className={field} />
                        <button type="submit" className={buttonVariants({ size: "sm", variant: "outline" })}>{t("channelSave")}</button>
                      </ActionForm>
                      <ActionForm action={deleteChannelPost.bind(null, p.id)} successMessage={t("channelDeleted")}>
                        <button type="submit" className={buttonVariants({ size: "sm", variant: "destructive" })}>{t("channelDelete")}</button>
                      </ActionForm>
                    </div>
                  </details>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
