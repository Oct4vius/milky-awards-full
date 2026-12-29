export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      added_people: {
        Row: {
          edition_id: string;
          member_id: string;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          edition_id: string;
          member_id: string;
          total: number;
        };
        Update: {
          edition_id?: string;
          member_id?: string;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'added_people_edition_id_fkey';
            columns: ['edition_id'];
            isOneToOne: false;
            referencedRelation: 'editions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'added_people_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      categories: {
        Row: {
          created_at: string;
          description: string | null;
          edition_id: string;
          id: string;
          kind: Database['public']['Enums']['category_kind'] | null;
          origin: Database['public']['Enums']['category_origin'];
          position: number | null;
          revealed_at: string | null;
          status: Database['public']['Enums']['category_status'];
          suggested_by: string | null;
          title: string;
          title_key: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          edition_id: string;
          id?: string;
          kind?: Database['public']['Enums']['category_kind'] | null;
          origin: Database['public']['Enums']['category_origin'];
          position?: number | null;
          revealed_at?: string | null;
          status: Database['public']['Enums']['category_status'];
          suggested_by?: string | null;
          title: string;
          title_key: string;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          edition_id?: string;
          id?: string;
          kind?: Database['public']['Enums']['category_kind'] | null;
          origin?: Database['public']['Enums']['category_origin'];
          position?: number | null;
          revealed_at?: string | null;
          status?: Database['public']['Enums']['category_status'];
          suggested_by?: string | null;
          title?: string;
          title_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_edition_id_fkey';
            columns: ['edition_id'];
            isOneToOne: false;
            referencedRelation: 'editions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'categories_suggested_by_fkey';
            columns: ['suggested_by'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      category_supports: {
        Row: {
          category_id: string;
          created_at: string;
          member_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          member_id: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          member_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'category_supports_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'category_supports_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      clip_uploads: {
        Row: {
          category_id: string;
          created_at: string;
          member_id: string;
          path: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          member_id: string;
          path?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          member_id?: string;
          path?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'clip_uploads_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'clip_uploads_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      clips: {
        Row: {
          author_id: string;
          category_id: string;
          created_at: string;
          file_version: string | null;
          id: string;
          path: string | null;
          status: Database['public']['Enums']['clip_status'];
          title: string;
          youtube_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          category_id: string;
          created_at?: string;
          file_version?: string | null;
          id?: string;
          path?: string | null;
          status?: Database['public']['Enums']['clip_status'];
          title: string;
          youtube_id?: string | null;
        };
        Update: {
          author_id?: string;
          category_id?: string;
          created_at?: string;
          file_version?: string | null;
          id?: string;
          path?: string | null;
          status?: Database['public']['Enums']['clip_status'];
          title?: string;
          youtube_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'clips_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'clips_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
        ];
      };
      editions: {
        Row: {
          categories_close_at: string | null;
          created_at: string;
          id: string;
          nominations_close_at: string | null;
          stage: Database['public']['Enums']['edition_stage'];
          voting_close_at: string | null;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          categories_close_at?: string | null;
          created_at?: string;
          id?: string;
          nominations_close_at?: string | null;
          stage?: Database['public']['Enums']['edition_stage'];
          voting_close_at?: string | null;
          year: number;
        };
        Update: {
          categories_close_at?: string | null;
          created_at?: string;
          id?: string;
          nominations_close_at?: string | null;
          stage?: Database['public']['Enums']['edition_stage'];
          voting_close_at?: string | null;
          year?: number;
        };
        Relationships: [];
      };
      finalists: {
        Row: {
          category_id: string;
          clip_id: string | null;
          id: string;
          person_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          clip_id?: string | null;
          id?: string;
          person_id?: string | null;
        };
        Update: {
          category_id?: string;
          clip_id?: string | null;
          id?: string;
          person_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'finalists_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'finalists_clip_id_category_id_fkey';
            columns: ['clip_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'clips';
            referencedColumns: ['id', 'category_id'];
          },
          {
            foreignKeyName: 'finalists_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      gala_state: {
        Row: {
          award: number;
          edition_id: string;
          started_at: string;
          step: number;
        };
        ComputedFields: never;
        Insert: {
          award?: number;
          edition_id: string;
          started_at?: string;
          step?: number;
        };
        Update: {
          award?: number;
          edition_id?: string;
          started_at?: string;
          step?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'gala_state_edition_id_fkey';
            columns: ['edition_id'];
            isOneToOne: true;
            referencedRelation: 'editions';
            referencedColumns: ['id'];
          },
        ];
      };
      gala_videos: {
        Row: {
          stage: Database['public']['Enums']['edition_stage'];
          youtube_id: string;
        };
        ComputedFields: never;
        Insert: {
          stage: Database['public']['Enums']['edition_stage'];
          youtube_id: string;
        };
        Update: {
          stage?: Database['public']['Enums']['edition_stage'];
          youtube_id?: string;
        };
        Relationships: [];
      };
      members: {
        Row: {
          active: boolean;
          avatar_url: string | null;
          created_at: string;
          discord_id: string | null;
          discord_username: string | null;
          display_name: string;
          id: string;
          is_admin: boolean;
          is_owner: boolean;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          avatar_url?: string | null;
          created_at?: string;
          discord_id?: string | null;
          discord_username?: string | null;
          display_name: string;
          id?: string;
          is_admin?: boolean;
          is_owner?: boolean;
          user_id?: string | null;
        };
        Update: {
          active?: boolean;
          avatar_url?: string | null;
          created_at?: string;
          discord_id?: string | null;
          discord_username?: string | null;
          display_name?: string;
          id?: string;
          is_admin?: boolean;
          is_owner?: boolean;
          user_id?: string | null;
        };
        Relationships: [];
      };
      nominations: {
        Row: {
          category_id: string;
          clip_id: string | null;
          created_at: string;
          id: string;
          member_id: string;
          person_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          clip_id?: string | null;
          created_at?: string;
          id?: string;
          member_id: string;
          person_id?: string | null;
        };
        Update: {
          category_id?: string;
          clip_id?: string | null;
          created_at?: string;
          id?: string;
          member_id?: string;
          person_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'nominations_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nominations_clip_id_category_id_fkey';
            columns: ['clip_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'clips';
            referencedColumns: ['id', 'category_id'];
          },
          {
            foreignKeyName: 'nominations_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'nominations_person_id_fkey';
            columns: ['person_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      votes: {
        Row: {
          category_id: string;
          finalist_id: string;
          member_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          finalist_id: string;
          member_id: string;
        };
        Update: {
          category_id?: string;
          finalist_id?: string;
          member_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'votes_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'votes_finalist_id_category_id_fkey';
            columns: ['finalist_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'finalists';
            referencedColumns: ['id', 'category_id'];
          },
          {
            foreignKeyName: 'votes_member_id_fkey';
            columns: ['member_id'];
            isOneToOne: false;
            referencedRelation: 'members';
            referencedColumns: ['id'];
          },
        ];
      };
      winners: {
        Row: {
          category_id: string;
          finalist_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          finalist_id: string;
        };
        Update: {
          category_id?: string;
          finalist_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'winners_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'winners_finalist_id_category_id_fkey';
            columns: ['finalist_id', 'category_id'];
            isOneToOne: false;
            referencedRelation: 'finalists';
            referencedColumns: ['id', 'category_id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_close_categories: {
        Args: { p_nominations_close_at: string; p_tiebreak: string[] };
        Returns: undefined;
      };
      admin_close_nominations: { Args: { p_voting_close_at: string }; Returns: undefined };
      admin_close_voting: { Args: Record<PropertyKey, never>; Returns: undefined };
      admin_count_edition: {
        Args: Record<PropertyKey, never>;
        Returns: {
          categories: number;
          supports: number;
        }[];
      };
      admin_create_edition: { Args: { p_closes_at: string; p_year: number }; Returns: string };
      admin_create_required: {
        Args: {
          p_description: string;
          p_kind: Database['public']['Enums']['category_kind'];
          p_title: string;
        };
        Returns: string;
      };
      admin_delete_category: { Args: { p_category: string }; Returns: undefined };
      admin_delete_edition: { Args: { p_edition: string }; Returns: undefined };
      admin_drop_category: { Args: { p_category: string }; Returns: undefined };
      admin_finish_gala: { Args: Record<PropertyKey, never>; Returns: undefined };
      admin_gala: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          description: string;
          kind: Database['public']['Enums']['category_kind'];
          revealed_at: string;
          title: string;
          winner_ids: string[];
        }[];
      };
      admin_gala_state: {
        Args: Record<PropertyKey, never>;
        Returns: {
          award: number;
          started_at: string;
          step: number;
        }[];
      };
      admin_gala_videos: {
        Args: Record<PropertyKey, never>;
        Returns: {
          stage: Database['public']['Enums']['edition_stage'];
          youtube_id: string;
        }[];
        SetofOptions: {
          from: '*';
          to: 'gala_videos';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      admin_list_clips: {
        Args: Record<PropertyKey, never>;
        Returns: {
          author_name: string;
          category_title: string;
          id: string;
          path: string;
          status: Database['public']['Enums']['clip_status'];
          title: string;
          youtube_id: string;
        }[];
      };
      admin_list_members: {
        Args: Record<PropertyKey, never>;
        Returns: {
          active: boolean;
          avatar_url: string | null;
          created_at: string;
          discord_id: string | null;
          discord_username: string | null;
          display_name: string;
          id: string;
          is_admin: boolean;
          is_owner: boolean;
          user_id: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'members';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      admin_nomination_status: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          enough: boolean;
          pending_clips: number;
          title: string;
        }[];
      };
      admin_order_awards: { Args: { p_categories: string[] }; Returns: undefined };
      admin_preview_cut: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          open_places: number;
          origin: Database['public']['Enums']['category_origin'];
          outcome: string;
          supports: number;
          title: string;
        }[];
      };
      admin_review_category: {
        Args: {
          p_approve: boolean;
          p_category: string;
          p_kind: Database['public']['Enums']['category_kind'];
          p_title: string;
        };
        Returns: undefined;
      };
      admin_review_clip: { Args: { p_approve: boolean; p_clip: string }; Returns: undefined };
      admin_save_gala_step: { Args: { p_award: number; p_step: number }; Returns: undefined };
      admin_save_member: {
        Args: {
          p_discord_username: string;
          p_display_name: string;
          p_id: string;
          p_is_admin: boolean;
        };
        Returns: string;
      };
      admin_set_deadline: { Args: { p_closes_at: string }; Returns: undefined };
      admin_set_member_active: { Args: { p_active: boolean; p_id: string }; Returns: undefined };
      admin_start_gala: { Args: Record<PropertyKey, never>; Returns: undefined };
      admin_voting_status: {
        Args: Record<PropertyKey, never>;
        Returns: {
          finished: number;
          voters: number;
        }[];
      };
      cast_vote: { Args: { p_finalist: string }; Returns: undefined };
      category_rules: {
        Args: Record<PropertyKey, never>;
        Returns: {
          description_max: number;
          title_max: number;
          title_min: number;
          total: number;
        }[];
      };
      claim_membership: {
        Args: Record<PropertyKey, never>;
        Returns: {
          active: boolean;
          avatar_url: string | null;
          created_at: string;
          discord_id: string | null;
          discord_username: string | null;
          display_name: string;
          id: string;
          is_admin: boolean;
          is_owner: boolean;
          user_id: string | null;
        };
        SetofOptions: {
          from: '*';
          to: 'members';
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      list_categories: {
        Args: Record<PropertyKey, never>;
        Returns: {
          description: string;
          id: string;
          kind: Database['public']['Enums']['category_kind'];
          origin: Database['public']['Enums']['category_origin'];
          status: Database['public']['Enums']['category_status'];
          suggested_by_me: boolean;
          suggested_by_name: string;
          supported_by_me: boolean;
          supports: number;
          title: string;
        }[];
      };
      list_clips: {
        Args: { p_category: string };
        Returns: {
          id: string;
          mine: boolean;
          path: string;
          status: Database['public']['Enums']['clip_status'];
          title: string;
          youtube_id: string;
        }[];
      };
      list_finalists: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_url: string;
          category_id: string;
          id: string;
          mine: boolean;
          name: string;
          path: string;
          youtube_id: string;
        }[];
      };
      list_nominations: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          chosen_ids: string[];
          chosen_names: string[];
          description: string;
          gone_names: string[];
          kind: Database['public']['Enums']['category_kind'];
          title: string;
        }[];
      };
      list_votes: {
        Args: Record<PropertyKey, never>;
        Returns: {
          category_id: string;
          description: string;
          finalist_id: string;
          kind: Database['public']['Enums']['category_kind'];
          title: string;
        }[];
      };
      list_winners: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_url: string;
          category_id: string;
          kind: Database['public']['Enums']['category_kind'];
          name: string;
          path: string;
          title: string;
          year: number;
          youtube_id: string;
        }[];
      };
      my_progress: {
        Args: Record<PropertyKey, never>;
        Returns: {
          done: number;
          total: number;
        }[];
      };
      my_unused_uploads: { Args: Record<PropertyKey, never>; Returns: string[] };
      nominate_clip: { Args: { p_category: string; p_clip: string }; Returns: undefined };
      nominate_new_person: { Args: { p_category: string; p_name: string }; Returns: string };
      nominate_person: { Args: { p_category: string; p_person: string }; Returns: undefined };
      nomination_rules: {
        Args: Record<PropertyKey, never>;
        Returns: {
          clip_max_bytes: number;
          clip_max_seconds: number;
          clip_title_max: number;
          clip_title_min: number;
          clip_types: string[];
          clips_per_category: number;
          finalists: number;
          min_candidates: number;
          nominations_per_category: number;
        }[];
      };
      prepare_clip_upload: { Args: { p_category: string }; Returns: string };
      remove_nomination: { Args: { p_candidate: string; p_category: string }; Returns: undefined };
      reveal_winner: { Args: { p_category: string }; Returns: string[] };
      set_category_support: { Args: { p_category: string; p_supported: boolean }; Returns: number };
      submit_clip: {
        Args: {
          p_category: string;
          p_path: string;
          p_seconds: number;
          p_title: string;
          p_youtube_url: string;
        };
        Returns: string;
      };
      suggest_category: { Args: { p_description: string; p_title: string }; Returns: string };
    };
    Enums: {
      category_kind: 'person' | 'moment';
      category_origin: 'required' | 'optional';
      category_status: 'suggested' | 'approved' | 'rejected' | 'selected' | 'discarded';
      clip_status: 'pending' | 'approved' | 'rejected';
      edition_stage: 'categories' | 'nominations' | 'voting' | 'gala' | 'finished';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      category_kind: ['person', 'moment'],
      category_origin: ['required', 'optional'],
      category_status: ['suggested', 'approved', 'rejected', 'selected', 'discarded'],
      clip_status: ['pending', 'approved', 'rejected'],
      edition_stage: ['categories', 'nominations', 'voting', 'gala', 'finished'],
    },
  },
} as const;
