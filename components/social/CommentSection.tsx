'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  getStoryCommentsAction, 
  addCommentAction, 
  deleteCommentAction 
} from '@/app/actions/social';
import { useAuth } from '@/hooks/useAuth';
import type { StoryComment } from '@/types';
import { Button } from '@/components/Button';

interface CommentSectionProps {
  storyId: string;
  initialCommentCount: number;
  onCommentCountChange?: (count: number) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const CommentSection: React.FC<CommentSectionProps> = ({
  storyId,
  initialCommentCount,
  onCommentCountChange,
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<StoryComment[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const drawerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadComments();
      // Focus input when drawer opens
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen, storyId]);

  // Close drawer when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (drawerRef.current && !drawerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  const loadComments = async () => {
    setIsLoading(true);
    try {
      const { comments: loadedComments, error } = await getStoryCommentsAction(storyId);
      if (error) {
        console.error('Failed to load comments:', error);
      } else {
        setComments(loadedComments || []);
      }
    } catch (error) {
      console.error('Failed to load comments:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user || !newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { comment, error } = await addCommentAction(storyId, newComment.trim());
      
      if (error) {
        console.error('Failed to add comment:', error);
      } else if (comment) {
        setComments([comment as StoryComment, ...comments]);
        setNewComment('');
        if (onCommentCountChange) {
          onCommentCountChange(initialCommentCount + 1);
        }
      }
    } catch (error) {
      console.error('Failed to add comment:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitReply = async (parentId: string) => {
    if (!user || !replyContent.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const { comment, error } = await addCommentAction(storyId, replyContent.trim(), parentId);
      
      if (error) {
        console.error('Failed to add reply:', error);
      } else if (comment) {
        // Add reply to the parent comment
        setComments(comments.map(c => {
          if (c.id === parentId) {
            return {
              ...c,
              replies: [...(c.replies || []), comment as StoryComment],
            };
          }
          return c;
        }));
        setReplyContent('');
        setReplyTo(null);
        if (onCommentCountChange) {
          onCommentCountChange(initialCommentCount + 1);
        }
      }
    } catch (error) {
      console.error('Failed to add reply:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm('Are you sure you want to delete this comment?')) return;

    try {
      const { error } = await deleteCommentAction(commentId);
      if (error) {
        console.error('Failed to delete comment:', error);
      } else {
        // Remove comment from list
        setComments(comments.filter(c => c.id !== commentId));
        if (onCommentCountChange) {
          onCommentCountChange(Math.max(0, initialCommentCount - 1));
        }
      }
    } catch (error) {
      console.error('Failed to delete comment:', error);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Drawer */}
      <div
        ref={drawerRef}
        className="relative w-full max-h-[80vh] bg-white rounded-t-2xl shadow-2xl flex flex-col animate-slide-up"
        style={{ animation: 'slideUp 0.3s ease-out' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-stone-200">
          <h3 className="text-lg font-semibold text-stone-800">
            Comments ({initialCommentCount})
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-stone-100 rounded-lg transition-colors"
            aria-label="Close comments"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isLoading ? (
            <div className="text-center text-stone-500 py-8">Loading comments...</div>
          ) : comments.length === 0 ? (
            <div className="text-center text-stone-500 py-8">No comments yet. Be the first to comment!</div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="space-y-3">
                {/* Main Comment */}
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                    {comment.user?.avatarUrl ? (
                      <img 
                        src={comment.user.avatarUrl} 
                        alt={comment.user.fullName || 'User'}
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-indigo-600 font-semibold">
                        {comment.user?.fullName?.charAt(0).toUpperCase() || '?'}
                      </span>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-stone-800 text-sm">
                        {comment.user?.fullName || comment.user?.username || 'Anonymous'}
                      </span>
                      <span className="text-xs text-stone-500">
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-stone-700 text-sm mb-2">{comment.content}</p>
                    <div className="flex items-center gap-4">
                      <button
                        onClick={() => setReplyTo(replyTo === comment.id ? null : comment.id)}
                        className="text-xs text-stone-500 hover:text-indigo-600 transition-colors"
                      >
                        Reply
                      </button>
                      {user?.id === comment.userId && (
                        <button
                          onClick={() => handleDeleteComment(comment.id)}
                          className="text-xs text-red-500 hover:text-red-700 transition-colors"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                    
                    {/* Reply Input */}
                    {replyTo === comment.id && (
                      <div className="mt-2 flex gap-2">
                        <textarea
                          value={replyContent}
                          onChange={(e) => setReplyContent(e.target.value)}
                          placeholder="Write a reply..."
                          className="flex-1 px-3 py-2 border border-stone-300 rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          rows={2}
                        />
                        <Button
                          onClick={() => handleSubmitReply(comment.id)}
                          isLoading={isSubmitting}
                          disabled={!replyContent.trim()}
                          variant="primary"
                          className="self-end"
                        >
                          Reply
                        </Button>
                      </div>
                    )}

                    {/* Replies */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className="mt-3 ml-4 space-y-3 border-l-2 border-stone-200 pl-4">
                        {comment.replies.map((reply) => (
                          <div key={reply.id} className="flex gap-3">
                            <div className="w-6 h-6 rounded-full bg-stone-100 flex items-center justify-center flex-shrink-0">
                              {reply.user?.avatarUrl ? (
                                <img 
                                  src={reply.user.avatarUrl} 
                                  alt={reply.user.fullName || 'User'}
                                  className="w-full h-full rounded-full object-cover"
                                />
                              ) : (
                                <span className="text-xs text-stone-600 font-semibold">
                                  {reply.user?.fullName?.charAt(0).toUpperCase() || '?'}
                                </span>
                              )}
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-semibold text-stone-800 text-xs">
                                  {reply.user?.fullName || reply.user?.username || 'Anonymous'}
                                </span>
                                <span className="text-xs text-stone-500">
                                  {new Date(reply.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-stone-700 text-xs">{reply.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Comment Input */}
        {user && (
          <div className="p-4 border-t border-stone-200">
            <form onSubmit={handleSubmitComment} className="flex gap-2">
              <textarea
                ref={inputRef}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a comment..."
                className="flex-1 px-4 py-2 border border-stone-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                rows={2}
              />
              <Button
                type="submit"
                isLoading={isSubmitting}
                disabled={!newComment.trim()}
                variant="primary"
                className="self-end"
              >
                Post
              </Button>
            </form>
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes slideUp {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0);
          }
        }
        .animate-slide-up {
          animation: slideUp 0.3s ease-out;
        }
      `}</style>
    </div>
  );
};
