# Feed Composition Improvements

## Overview

Enhanced the feed system to intelligently separate and combine images and video content with sophisticated ranking, sorting, and content diversity algorithms.

## Key Improvements

### 1. Unified Feed Item Type

Created a `UnifiedFeedItem` interface that represents all content types (videos, stories, images) in a single, consistent structure:

```typescript
interface UnifiedFeedItem {
  id: string;
  type: 'video' | 'story' | 'image';
  createdAt: string;
  // Engagement metrics
  viewCount, likeCount, commentCount, bookmarkCount
  // Content-specific data
  story?: Story;
  image?: FeedImagePost;
  // Ranking score
  rankScore?: number;
}
```

**Benefits:**
- Single source of truth for all feed content
- Easier to sort, filter, and manipulate
- Type-safe content type discrimination

### 2. Feed Composition Service

Created `FeedCompositionService` that intelligently combines images and videos with:

#### Ranking Algorithm

Multi-factor ranking system that considers:

1. **Engagement Score** (40% weight)
   - Views: 10% weight
   - Likes: 40% weight
   - Comments: 30% weight
   - Bookmarks: 20% weight

2. **Recency Score** (30% weight)
   - Exponential decay based on content age
   - Half-life of 48 hours
   - Newer content gets higher scores

3. **Trending Score** (20% weight)
   - Uses existing trending score from backend
   - Normalized to 0-1 range

4. **Content Type Weight** (10% weight)
   - Configurable weights for videos, images, stories
   - Default: 40% videos, 30% images, 30% stories

#### Content Diversity

- **Consecutive Type Limiting**: Prevents more than 3 consecutive items of the same type
- **Minimum Ratios**: Ensures at least 20% videos and 20% images in the feed
- **Smart Rebalancing**: Automatically adjusts when ratios aren't met

### 3. Configurable Composition Options

```typescript
interface FeedCompositionOptions {
  videoWeight?: number;      // 0-1, default: 0.4
  imageWeight?: number;      // 0-1, default: 0.3
  storyWeight?: number;      // 0-1, default: 0.3
  engagementWeight?: number;  // 0-1, default: 0.4
  recencyWeight?: number;     // 0-1, default: 0.3
  minVideoRatio?: number;     // 0-1, default: 0.2
  minImageRatio?: number;     // 0-1, default: 0.2
  maxConsecutiveSameType?: number; // default: 3
}
```

Allows fine-tuning of feed composition for different use cases:
- Trending feed: Higher engagement weight
- Following feed: Higher recency weight
- For You feed: Balanced approach

### 4. Enhanced VerticalFeed Component

Updated `VerticalFeed` to:
- Accept unified feed items (preferred)
- Maintain backward compatibility with legacy stories/images props
- Render content based on unified item type
- Properly handle video vs story vs image discrimination

### 5. Updated Feed Data Hook

`useFeedData` hook now:
- Uses `FeedCompositionService` to compose unified items
- Maintains both unified items and separated stories/images
- Supports composition options per feed load
- Provides better state management

## Architecture

```
FeedDataService (fetches raw data)
    ↓
FeedEnrichmentService (adds user interactions)
    ↓
FeedCompositionService (intelligently combines & ranks)
    ↓
UnifiedFeedItem[] (final feed items)
    ↓
VerticalFeed (renders based on type)
```

## Usage Example

```typescript
// In FeedPageClient or similar
const { state } = useFeedData(activeTab, userId, limit);

// state.items contains UnifiedFeedItem[]
// Already sorted, ranked, and balanced

<VerticalFeed
  items={state.items}  // Preferred: unified items
  // Legacy support still works:
  stories={state.stories}
  images={state.images}
  ...
/>
```

## Custom Composition

```typescript
// Load feed with custom composition options
loadFeed({
  page: 0,
  limit: 20,
  compositionOptions: {
    videoWeight: 0.5,        // Prefer videos
    engagementWeight: 0.6,    // Emphasize engagement
    minVideoRatio: 0.3,      // Ensure 30% videos
    maxConsecutiveSameType: 2, // Stricter diversity
  }
});
```

## Benefits

### User Experience
- **Better Content Mix**: Balanced representation of videos, images, and stories
- **Engagement Optimization**: Most engaging content surfaces first
- **Fresh Content**: Recent content gets visibility
- **No Monotony**: Prevents long streaks of same content type

### Developer Experience
- **Type Safety**: Strong TypeScript types throughout
- **Configurable**: Easy to adjust composition strategy
- **Observable**: Can track content distribution
- **Maintainable**: Clear separation of concerns

### Performance
- **Efficient Sorting**: Single-pass ranking algorithm
- **Smart Filtering**: Early filtering of invalid items
- **Cached Results**: Composition can be cached per page

## Content Distribution Tracking

```typescript
import { FeedCompositionService } from '@/app/feed/services';

const distribution = FeedCompositionService.getContentDistribution(state.items);
// Returns: { video: 8, image: 6, story: 6, total: 20 }
```

## Future Enhancements

1. **Machine Learning**: Learn user preferences and adjust weights dynamically
2. **A/B Testing**: Test different composition strategies
3. **Personalization**: Per-user composition preferences
4. **Analytics**: Track engagement by content type
5. **Caching**: Cache composed feeds for better performance
6. ✅ **Infinite Scroll Optimization**: Pre-compose next page (IMPLEMENTED)

## Migration Notes

### Backward Compatibility

The system maintains full backward compatibility:
- `VerticalFeed` still accepts `stories` and `images` props
- Falls back to legacy combination if unified items not provided
- Existing code continues to work

### Recommended Migration

1. Update to use `state.items` instead of separate `stories`/`images`
2. Remove manual sorting/combining logic
3. Use composition service for any custom feed needs

## Testing

Each component can be tested independently:

- `FeedCompositionService.composeFeedItems()`: Test ranking and diversity
- `FeedCompositionService.getContentDistribution()`: Verify ratios
- `UnifiedFeedItem` type discrimination: Ensure proper rendering
- Integration tests: Verify end-to-end feed composition

## Infinite Scroll Optimization (Pre-Composition)

### Overview

Implemented intelligent pre-composition of the next page to provide instant loading when users scroll to the end of the feed.

### Features

1. **Background Pre-Composition**
   - Automatically fetches and composes next page in background
   - No user-visible loading when pre-composed items are available
   - Silent failure if pre-composition fails (doesn't block user)

2. **Smart Triggering**
   - Triggers when user is within 3 items of the end (configurable)
   - Auto-triggers when feed is initially loaded with items
   - Prevents duplicate pre-composition requests

3. **Instant Loading**
   - Uses pre-composed cache when available
   - Seamless transition to next page
   - Falls back to normal loading if cache unavailable

### Implementation

```typescript
// In FeedPageClient
const { state, loadFeed, preComposeNextPage } = useFeedData(...);

// Auto-triggers pre-composition
const { checkAndPreCompose } = useFeedPreComposition(state, preComposeNextPage, {
  enabled: true,
  triggerDistance: 3, // Pre-compose when 3 items from end
});

// Load more uses pre-composed items if available
loadFeed({
  page: nextPage,
  usePreComposed: true, // Uses cache if available
});
```

### Benefits

- **Zero Loading Time**: Next page appears instantly when pre-composed
- **Better UX**: No loading spinners for pagination
- **Efficient**: Only pre-composes when needed
- **Resilient**: Gracefully handles failures

### Configuration

```typescript
interface FeedPreCompositionOptions {
  enabled?: boolean;           // Enable/disable pre-composition
  triggerDistance?: number;    // Items from end to trigger (default: 3)
  compositionOptions?: {...};  // Composition options for next page
}
```

## Conclusion

The feed composition system now provides:
- ✅ Intelligent content mixing
- ✅ Engagement-based ranking
- ✅ Content diversity guarantees
- ✅ Configurable composition strategies
- ✅ Type-safe unified feed items
- ✅ Backward compatibility
- ✅ Infinite scroll optimization with pre-composition

This creates a more engaging, balanced, and maintainable feed experience with instant pagination.
