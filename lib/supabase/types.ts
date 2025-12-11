export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          email: string
          follower_count: number
          following_count: number
          full_name: string | null
          id: string
          story_count: number
          updated_at: string
          username: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email: string
          follower_count?: number
          following_count?: number
          full_name?: string | null
          id: string
          story_count?: number
          updated_at?: string
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          email?: string
          follower_count?: number
          following_count?: number
          full_name?: string | null
          id?: string
          story_count?: number
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      stories: {
        Row: {
          audio_id: string | null
          bookmark_count: number
          comment_count: number
          created_at: string
          has_video: boolean
          id: string
          is_public: boolean
          like_count: number
          share_token: string | null
          style_id: string | null
          title: string
          updated_at: string
          user_id: string
          video_description: string | null
          video_duration: number | null
          video_thumbnail_url: string | null
          video_url: string | null
          video_views: number
          view_count: number
        }
        Insert: {
          audio_id?: string | null
          bookmark_count?: number
          comment_count?: number
          created_at?: string
          has_video?: boolean
          id?: string
          is_public?: boolean
          like_count?: number
          share_token?: string | null
          style_id?: string | null
          title: string
          updated_at?: string
          user_id: string
          video_description?: string | null
          video_duration?: number | null
          video_thumbnail_url?: string | null
          video_url?: string | null
          video_views?: number
          view_count?: number
        }
        Update: {
          audio_id?: string | null
          bookmark_count?: number
          comment_count?: number
          created_at?: string
          has_video?: boolean
          id?: string
          is_public?: boolean
          like_count?: number
          share_token?: string | null
          style_id?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          video_description?: string | null
          video_duration?: number | null
          video_thumbnail_url?: string | null
          video_url?: string | null
          video_views?: number
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "stories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_pages: {
        Row: {
          created_at: string
          id: string
          image_data: string | null
          image_prompt: string
          narration: string
          page_number: number
          slide_title: string | null
          start_time: number | null
          story_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          image_data?: string | null
          image_prompt: string
          narration: string
          page_number: number
          slide_title?: string | null
          start_time?: number | null
          story_id: string
        }
        Update: {
          created_at?: string
          id?: string
          image_data?: string | null
          image_prompt?: string
          narration?: string
          page_number?: number
          slide_title?: string | null
          start_time?: number | null
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_pages_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
        ]
      }
      story_likes: {
        Row: {
          created_at: string
          id: string
          story_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_likes_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          parent_id: string | null
          story_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          parent_id?: string | null
          story_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          parent_id?: string | null
          story_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_comments_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "story_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      story_bookmarks: {
        Row: {
          created_at: string
          id: string
          story_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          story_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          story_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_bookmarks_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      hashtags: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          usage_count: number
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          usage_count?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          usage_count?: number
        }
        Relationships: []
      }
      story_hashtags: {
        Row: {
          created_at: string
          hashtag_id: string
          id: string
          story_id: string
        }
        Insert: {
          created_at?: string
          hashtag_id: string
          id?: string
          story_id: string
        }
        Update: {
          created_at?: string
          hashtag_id?: string
          id?: string
          story_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "story_hashtags_story_id_fkey"
            columns: ["story_id"]
            isOneToOne: false
            referencedRelation: "stories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "story_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
        ]
      }
      gemini_usage: {
        Row: {
          id: string
          user_id: string
          call_type: string
          created_at: string
          metadata: Json
        }
        Insert: {
          id?: string
          user_id: string
          call_type: string
          created_at?: string
          metadata?: Json
        }
        Update: {
          id?: string
          user_id?: string
          call_type?: string
          created_at?: string
          metadata?: Json
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      delete_story: {
        Args: { p_story_id: string; p_user_id: string }
        Returns: boolean
      }
      get_story_with_pages: {
        Args: { p_story_id: string; p_user_id: string }
        Returns: {
          audio_id: string
          created_at: string
          pages: Json
          story_id: string
          style_id: string
          title: string
          updated_at: string
        }[]
      }
      get_user_stories: {
        Args: { p_limit?: number; p_offset?: number; p_user_id: string }
        Returns: {
          audio_id: string
          created_at: string
          id: string
          page_count: number
          style_id: string
          title: string
          updated_at: string
        }[]
      }
      get_user_story_stats: {
        Args: { p_user_id: string }
        Returns: {
          average_pages_per_story: number
          latest_story_date: string
          stories_with_audio: number
          total_pages: number
          total_stories: number
        }[]
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      update_story_with_pages: {
        Args: {
          p_audio_id?: string
          p_pages?: Json
          p_story_id: string
          p_style_id?: string
          p_title?: string
          p_user_id: string
        }
        Returns: string
      }
      calculate_story_score: {
        Args: { story_id_param: string }
        Returns: number
      }
      add_hashtag_to_story: {
        Args: { story_id_param: string; hashtag_name: string }
        Returns: void
      }
      increment_story_likes: {
        Args: { story_id_param: string }
        Returns: void
      }
      decrement_story_likes: {
        Args: { story_id_param: string }
        Returns: void
      }
      increment_story_comments: {
        Args: { story_id_param: string }
        Returns: void
      }
      decrement_story_comments: {
        Args: { story_id_param: string }
        Returns: void
      }
      increment_user_followers: {
        Args: { user_id_param: string }
        Returns: void
      }
      decrement_user_followers: {
        Args: { user_id_param: string }
        Returns: void
      }
      increment_user_following: {
        Args: { user_id_param: string }
        Returns: void
      }
      decrement_user_following: {
        Args: { user_id_param: string }
        Returns: void
      }
      increment_story_bookmarks: {
        Args: { story_id_param: string }
        Returns: void
      }
      decrement_story_bookmarks: {
        Args: { story_id_param: string }
        Returns: void
      }
      increment_story_views: {
        Args: { story_id_param: string }
        Returns: void
      }
      increment_video_views: {
        Args: { story_id_param: string }
        Returns: void
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

