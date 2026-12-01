/** Active and archived comments share the same attributed response shape. */
export type ReviewCommentCategory = "LEGAL" | "EDITORIAL" | "COMPLIANCE" | "BRAND" | "NOTE";

export interface ReviewComment {
  id: string;
  submission_id: string;
  version_number: number;
  category: ReviewCommentCategory;
  body: string;
  start_sec?: number | null;
  end_sec?: number | null;
  /** A comment on an area of an image: which image, and the box as fractions (0 to 1) of its width and height. */
  file_id?: string | null;
  region_x?: number | null;
  region_y?: number | null;
  region_w?: number | null;
  region_h?: number | null;
  author_id?: string | null;
  author_name?: string | null;
  /** Written by a reviewer rather than the creator. */
  from_reviewer: boolean;
  deleted_at?: string | null;
  resolved_at?: string | null;
  resolved_by_name?: string | null;
  created_at: string;
  can_delete: boolean;
  /** The comment this replies to, quoted above it (author and text; the text is null once that comment was deleted). */
  reply_to_id?: string | null;
  reply_to_author?: string | null;
  reply_to_body?: string | null;
}
export interface ReviewCommentCreate {
  body: string;
  category?: ReviewCommentCategory;
  start_sec?: number | null;
  end_sec?: number | null;
  /** An area of an image: which image, and the box as fractions (0 to 1) of its width and height. */
  file_id?: string | null;
  region_x?: number | null;
  region_y?: number | null;
  region_w?: number | null;
  region_h?: number | null;
  /** Replying to another comment on the same post. */
  reply_to_id?: string | null;
}
