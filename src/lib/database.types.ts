/**
 * HAND-WRITTEN to match supabase/migrations/ — regenerate once the hosted
 * project is linked:  npx supabase gen types typescript --linked > src/lib/database.types.ts
 */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          role: string;
          avatar_color: string;
          created_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          role?: string;
          avatar_color?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          role?: string;
          avatar_color?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          name: string;
          address: string | null;
          phase: string;
          status_summary: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          address?: string | null;
          phase?: string;
          status_summary?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          address?: string | null;
          phase?: string;
          status_summary?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          id: string;
          project_id: string;
          title: string;
          is_current: boolean;
          sort_order: number;
          completed_at: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          title: string;
          is_current?: boolean;
          sort_order?: number;
          completed_at?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          title?: string;
          is_current?: boolean;
          sort_order?: number;
          completed_at?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          project_id: string;
          goal_id: string | null;
          title: string;
          status: string;
          assignee: string | null;
          due_date: string | null;
          notes: string | null;
          sort_order: number;
          created_by: string;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          goal_id?: string | null;
          title: string;
          status?: string;
          assignee?: string | null;
          due_date?: string | null;
          notes?: string | null;
          sort_order?: number;
          created_by: string;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          goal_id?: string | null;
          title?: string;
          status?: string;
          assignee?: string | null;
          due_date?: string | null;
          notes?: string | null;
          sort_order?: number;
          created_by?: string;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          project_id: string;
          content: string;
          version: number;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          content?: string;
          version?: number;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          content?: string;
          version?: number;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      voice_notes: {
        Row: {
          id: string;
          project_id: string;
          author: string;
          audio_path: string | null;
          mime_type: string | null;
          transcript: string | null;
          duration_seconds: number | null;
          status: string;
          error_message: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          author: string;
          audio_path?: string | null;
          mime_type?: string | null;
          transcript?: string | null;
          duration_seconds?: number | null;
          status?: string;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          author?: string;
          audio_path?: string | null;
          mime_type?: string | null;
          transcript?: string | null;
          duration_seconds?: number | null;
          status?: string;
          error_message?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      folders: {
        Row: {
          id: string;
          project_id: string;
          name: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          name: string;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          name?: string;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      files: {
        Row: {
          id: string;
          project_id: string;
          folder_id: string;
          storage_path: string;
          filename: string;
          size_bytes: number;
          mime_type: string;
          uploaded_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          folder_id: string;
          storage_path: string;
          filename: string;
          size_bytes: number;
          mime_type: string;
          uploaded_by: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          folder_id?: string;
          storage_path?: string;
          filename?: string;
          size_bytes?: number;
          mime_type?: string;
          uploaded_by?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      activity: {
        Row: {
          id: number;
          project_id: string;
          actor: string | null;
          verb: string;
          target_type: string;
          target_id: string | null;
          summary: string;
          created_at: string;
        };
        Insert: never; // written only by SECURITY DEFINER triggers
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_workspace_member: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      set_current_goal: {
        Args: { p_goal_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
