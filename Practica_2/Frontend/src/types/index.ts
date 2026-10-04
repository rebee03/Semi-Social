export interface User {
  id: number;
  username: string;
  email: string;
  profile_photo_url?: string;
  profile_photo_url_full?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Task {
  id: number;
  user_id: number;
  title: string;
  description: string;
  completed: boolean;
  created_at: string;
  updated_at?: string;
}

export interface FileItem {
  id: number;
  user_id: number;
  filename: string;
  original_name: string;
  file_type: string;
  file_url: string;
  file_url_full?: string;
  view_url?: string;
  file_size: number;
  created_at: string;
}

export interface ServerHealth {
  status: string;
  backend: 'node' | 'python' | string;
  runtime?: string;
  timestamp?: string;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}
