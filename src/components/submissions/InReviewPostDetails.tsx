import type { Submission, SubmissionFile, SubmissionOptions } from "@/types/submission";
import { format } from "@/lib/userDates";
import { safeHref } from "@/lib/sanitizeHtml";
import FormattedCaptionPreview from "./FormattedCaptionPreview";
import { authedFileUrl, SubmissionFileRow } from "./submissionUi";

/** Saved details only: this view intentionally has no editing or upload controls. */
export default function InReviewPostDetails({ post, options }: { post: Submission; options?: SubmissionOptions }) {
  const brands = (post.brand_codes?.length ? post.brand_codes : [post.brand_code]).filter(Boolean);
  const audiences = (post.audiences?.length ? post.audiences : [post.audience]).filter(Boolean);
  const accounts = post.accounts?.length ? post.accounts : post.account ? [post.account] : [];
  const rows = [
    ["Title", post.title], ["Post type", post.content_type.replaceAll("_", " ")],
    ["Brands", brands.map(code => options?.brands.find(brand => brand.code === code)?.name ?? code).join(", ")],
    ["Publishing accounts", accounts.map(account => account.label || account.account_name).join(", ")],
    ["Platforms", post.platforms?.join(", ")],
    ["Target audience", audiences.map(code => options?.audiences[code!] ?? code).join(", ")],
    ["Region", post.region], ["Rule sets", post.rule_sets?.join(", ")],
    ["Feedback deadline", detailDate(post.approval_needed_by)], ["Publish date", detailDate(post.publish_at)],
  ];
  const fields = rows.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-sm">{value || "Not specified"}</dd></div>);
  const media = post.files.map(file => <ReadOnlyPostFile key={file.id} file={file} />);
  const captions = Object.entries(post.platform_captions ?? {}).map(([platform, text]) => <DetailCaption key={platform} title={`${platform} text`} text={text} />);
  const sources = (post.source_links ?? []).map(url => <li key={url}><a href={safeHref(url) ?? undefined} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-primary underline">{url}</a></li>);
  return <section aria-label="Post details (read only)" className="space-y-6 rounded-2xl border bg-card p-5">
    <header><h2 className="font-semibold">Post details <span className="ml-2 text-xs font-normal text-muted-foreground">Read only</span></h2><p className="mt-1 text-sm text-muted-foreground">Review your saved details here. Editing and media changes are unavailable while the review is in progress.</p></header>
    <dl className="grid gap-4 sm:grid-cols-2">{fields}</dl>
    <DetailCaption title={post.content_type === "TEXT_POST" ? "Post text" : "Caption"} text={post.caption_text ?? ""} html={post.caption_html ?? undefined} />
    {captions}
    {media.length > 0 && <section aria-label="Attached files" className="space-y-3"><h3 className="text-sm font-semibold">Attached files</h3>{media}</section>}
    {sources.length > 0 && <section><h3 className="mb-2 text-sm font-semibold">Supporting sources</h3><ul className="space-y-2">{sources}</ul></section>}
  </section>;
}

function detailDate(value?: string | null) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? format(date, "PPp") : "Not specified";
}

function DetailCaption({ title, text, html }: { title: string; text: string; html?: string }) {
  return <section><h3 className="mb-2 text-sm font-semibold">{title}</h3><FormattedCaptionPreview html={html} parts={[{ text, tone: "" }]} /></section>;
}

function ReadOnlyPostFile({ file }: { file: SubmissionFile }) {
  const src = authedFileUrl(file.url);
  if (file.mime_type.startsWith("image/")) return <figure><img src={src} alt={file.original_name} className="max-h-[600px] max-w-full rounded-lg object-contain" /><figcaption className="mt-1 text-xs text-muted-foreground">{file.original_name}</figcaption></figure>;
  if (file.mime_type.startsWith("video/")) return <figure><video src={src} controls preload="metadata" className="max-h-[600px] max-w-full rounded-lg" /><figcaption className="mt-1 text-xs text-muted-foreground">{file.original_name}</figcaption></figure>;
  return <SubmissionFileRow file={file} />;
}
