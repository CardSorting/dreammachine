
export interface WordTiming {
  word: string;
  startTime: number; // relative to page startTime
  endTime: number;
  confidence?: number;
}

export interface StoryPage {
  pageNumber: number;
  slideTitle?: string;
  narration: string;
  imagePrompt: string;
  imageData?: string; // URL (from storage) or base64 (1:1 square for UI display)
  imageDataPortrait?: string; // URL (from storage) or base64 (9:16 portrait for video export)
  isLoadingImage?: boolean;
  startTime?: number; // timestamp in seconds for audio sync
  wordTimings?: WordTiming[]; // word-level timing data for karaoke-style rendering
  transcript?: string; // actual audio transcript for this page (for karaoke-style rendering)
  videoUrl?: string; // URL to video for this page
}

export interface Story {
  id?: string;
  title: string;
  pages: StoryPage[];
  audioId?: string; // Reference to IndexedDB key
  styleId?: string; // Track which style was used
  isPublic?: boolean; // Whether the story is publicly shareable
  viewCount?: number; // Number of views (for public stories)
  creatorName?: string; // Creator's name (for public story display)
  creatorAvatar?: string; // Creator's avatar URL (for public story display)
  userId?: string; // Story owner's user ID (for ownership checks)
  // Social engagement fields
  likeCount?: number; // Number of likes
  commentCount?: number; // Number of comments
  bookmarkCount?: number; // Number of bookmarks
  isLiked?: boolean; // Whether current user has liked this story
  isBookmarked?: boolean; // Whether current user has bookmarked this story
  creator?: {
    id: string;
    username?: string;
    fullName?: string;
    avatarUrl?: string;
    followerCount?: number;
    isFollowing?: boolean;
  };
  trendingScore?: number; // Calculated trending score
  // Video fields
  videoUrl?: string; // URL to uploaded video
  videoThumbnailUrl?: string; // URL to video thumbnail
  videoDescription?: string; // Caption/description for video
  hasVideo?: boolean; // Flag indicating video exists
  videoDuration?: number; // Video duration in seconds
  videoViews?: number; // Video-specific view count
  // Timestamps
  createdAt?: string; // Story creation timestamp
  updatedAt?: string; // Story last update timestamp
}

export enum AppState {
  API_KEY_SELECT = 'API_KEY_SELECT',
  INPUT = 'INPUT',
  PROCESSING_TEXT = 'PROCESSING_TEXT',
  PROCESSING_IMAGES = 'PROCESSING_IMAGES',
  GENERATING_VIDEO = 'GENERATING_VIDEO',
  VIDEO_READY = 'VIDEO_READY',
  ERROR = 'ERROR'
}

// ============================================================================
// Social Interaction Types
// ============================================================================

export interface StoryLike {
  id: string;
  storyId: string;
  userId: string;
  createdAt: string;
}

export interface StoryComment {
  id: string;
  storyId: string;
  userId: string;
  content: string;
  parentId?: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    fullName: string;
    avatarUrl?: string;
    username?: string;
  };
  replies?: StoryComment[];
}

export interface UserFollow {
  id: string;
  followerId: string;
  followingId: string;
  createdAt: string;
}

export interface StoryBookmark {
  id: string;
  storyId: string;
  userId: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName?: string;
  username?: string;
  avatarUrl?: string;
  bio?: string;
  followerCount?: number;
  followingCount?: number;
  storyCount?: number;
  createdAt: string;
  updatedAt: string;
  isFollowing?: boolean; // Whether current user is following this profile
}

// ============================================================================
// Discovery Types
// ============================================================================

export interface DiscoverSlide {
  storyId: string;
  pageIndex: number;
  imageData: string;
  slideTitle?: string;
  narration: string;
  storyTitle: string;
  creatorName?: string;
  creatorAvatar?: string;
  creatorId?: string;
  likeCount?: number;
  viewCount?: number;
  commentCount?: number;
  trendingScore?: number;
}

// ============================================================================
// Video Types (for persisted videos)
// ============================================================================

export interface Video {
  id: string;
  title: string;
  videoUrl: string | null;
  videoThumbnailUrl: string | null;
  videoDescription: string | null;
  videoDuration: number | null;
  videoViews: number;
  createdAt: string;
  updatedAt: string;
  isPublic: boolean;
  userId: string;
  likeCount: number;
  commentCount: number;
  bookmarkCount: number;
  creator?: {
    id: string;
    username?: string;
    fullName?: string;
    avatarUrl?: string;
    followerCount?: number;
    isFollowing?: boolean;
  };
}

// Note: Story and StoryPage types are kept for in-memory video generation
// They are used internally by VideoGenerationOrchestrator but not persisted

