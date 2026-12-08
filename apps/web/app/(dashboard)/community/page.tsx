"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, MessageSquare, Plus, Search, Trash2 } from "lucide-react";
import { CommunityPost, PostComment, PostType } from "@/types";
import {
  createComment,
  createPost,
  deletePost,
  getComments,
  getCurrentUser,
  getPosts,
  likePost,
} from "@/lib/data";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ImageUpload } from "@/components/shared/ImageUpload";
import { EmptyState } from "@/components/shared/EmptyState";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { cn } from "@/lib/utils";

const POST_FILTERS: { value: PostType | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "discussion", label: "Discussions" },
  { value: "question", label: "Questions" },
  { value: "help", label: "Help" },
];

export default function CommunityPage() {
  const [posts, setPosts] = useState<CommunityPost[] | null>(null);
  const [postType, setPostType] = useState<PostType | "all">("all");
  const [search, setSearch] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [newType, setNewType] = useState<PostType>("discussion");
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [isPosting, setIsPosting] = useState(false);

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentText, setCommentText] = useState("");

  async function loadFeed(filterType = postType, q = search) {
    try {
      setErrorMessage(null);
      const list = await getPosts({ postType: filterType, q });
      setPosts(list);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to load community feed."
      );
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      getPosts({ postType, q: search }),
      getCurrentUser().catch(() => null),
    ])
      .then(([list, me]) => {
        if (active) {
          setErrorMessage(null);
          setPosts(list);
          if (me) setCurrentUserId(me.id);
        }
      })
      .catch((err) => {
        if (active) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Unable to load community feed."
          );
        }
      });
    return () => {
      active = false;
    };
  }, [postType, search]);

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    setIsPosting(true);
    try {
      await createPost({ title, content, postType: newType, imageUrl });
      setTitle("");
      setContent("");
      setImageUrl(undefined);
      setShowComposer(false);
      await loadFeed();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to publish post."
      );
    } finally {
      setIsPosting(false);
    }
  }

  async function handleLike(postId: string) {
    try {
      await likePost(postId);
      await loadFeed();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to like post."
      );
    }
  }

  async function handleDeletePost(postId: string) {
    if (!window.confirm("Delete this post?")) return;
    try {
      await deletePost(postId);
      await loadFeed();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to delete post."
      );
    }
  }

  async function toggleComments(postId: string) {
    if (openCommentsId === postId) {
      setOpenCommentsId(null);
      setComments([]);
      return;
    }
    setOpenCommentsId(postId);
    const list = await getComments(postId);
    setComments(list);
  }

  async function handleAddComment(e: React.FormEvent, postId: string) {
    e.preventDefault();
    if (!commentText.trim()) return;
    const created = await createComment(postId, commentText);
    setComments((prev) => [...prev, created]);
    setCommentText("");
    await loadFeed();
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Community"
        subtitle="Ask plant-care questions, share progress, and help fellow stewards."
        action={
          <Button size="sm" onClick={() => setShowComposer((prev) => !prev)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showComposer ? "Cancel" : "New post"}
          </Button>
        }
      />

      {showComposer && (
        <Card elevation="resting" className="p-6">
          <form onSubmit={handleCreatePost} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input
                placeholder="Post title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="sm:col-span-2"
                required
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as PostType)}
                aria-label="Post type"
                className="h-11 rounded-[12px] border border-[#D2D8C8] bg-white px-3 text-sm text-[#26352B]"
              >
                <option value="discussion">Discussion</option>
                <option value="question">Question</option>
                <option value="help">Help</option>
              </select>
            </div>

            <textarea
              rows={3}
              placeholder="Share care tips or describe what your plant needs..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-[12px] border border-[#D2D8C8] bg-white p-3.5 text-sm text-[#26352B] placeholder:text-[#7C8B80] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#245C43]/30"
              required
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <ImageUpload
                bucket="community-posts"
                label="Attach plant photo"
                onUploaded={(url) => setImageUrl(url)}
              />
              <Button type="submit" disabled={isPosting}>
                {isPosting ? "Publishing..." : "Publish post"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter posts">
          {POST_FILTERS.map((f) => {
            const active = postType === f.value;
            return (
              <button
                key={f.value}
                role="tab"
                aria-selected={active}
                onClick={() => setPostType(f.value)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                  active
                    ? "bg-[#245C43] text-white"
                    : "bg-white text-[#5A6B5F] border border-[#E4E7DC] hover:border-[#A8BFA3]"
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8B80]"
            aria-hidden="true"
          />
          <Input
            placeholder="Search posts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {errorMessage ? (
        <EmptyState
          title="Sign in to view community posts"
          description={errorMessage}
          action={
            <Link href="/login?next=/community">
              <Button size="sm">Sign in</Button>
            </Link>
          }
        />
      ) : !posts ? (
        <LoadingSkeleton variant="dashboard" />
      ) : posts.length > 0 ? (
        <div className="space-y-4">
          {posts.map((post) => (
            <Card key={post.id} elevation="resting" className="p-6 space-y-4">
              <div className="space-y-1.5">
                <span className="inline-flex rounded-full bg-[#A8BFA3]/25 px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#245C43]">
                  {post.postType}
                </span>
                <h2 className="text-lg font-medium text-[#26352B]">
                  {post.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#5A6B5F]">
                  {post.content}
                </p>
              </div>

              {post.imageUrl && (
                <div className="overflow-hidden rounded-[12px] border border-[#E4E7DC] max-h-72">
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="flex items-center gap-4 border-t border-[#E4E7DC] pt-3 text-xs text-[#5A6B5F]">
                <button
                  type="button"
                  onClick={() => handleLike(post.id)}
                  className="inline-flex items-center gap-1.5 hover:text-[#245C43] cursor-pointer"
                >
                  <Heart className="h-4 w-4" aria-hidden="true" />
                  <span>{post.likeCount} likes</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleComments(post.id)}
                  className="inline-flex items-center gap-1.5 hover:text-[#245C43] cursor-pointer"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>{post.commentCount} comments</span>
                </button>
                {currentUserId === post.userId && (
                  <button
                    type="button"
                    onClick={() => handleDeletePost(post.id)}
                    className="ml-auto inline-flex items-center gap-1 text-[#5A6B5F] hover:text-[#9A4026] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )}
              </div>

              {openCommentsId === post.id && (
                <div className="space-y-3 border-t border-[#E4E7DC] pt-4">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-[12px] bg-[#F7F8F2] p-3 text-xs text-[#26352B]"
                    >
                      {c.content}
                    </div>
                  ))}
                  <form
                    onSubmit={(e) => handleAddComment(e, post.id)}
                    className="flex gap-2"
                  >
                    <Input
                      placeholder="Write a helpful reply..."
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                    />
                    <Button type="submit" size="sm">
                      Reply
                    </Button>
                  </form>
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No posts yet"
          description="Start a discussion or ask your community for plant-care advice."
        />
      )}
    </div>
  );
}

