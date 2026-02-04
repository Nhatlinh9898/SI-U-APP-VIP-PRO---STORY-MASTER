export interface Character {
  ten: string;
  vai_tro: string;
  mo_ta: string;
  tinh_cach?: string;
  diem_manh?: string[];
  diem_yeu?: string[];
  dong_luc?: string;
  arc?: string;
}

export interface StoryBible {
  ten_truyen: string;
  the_loai: string[];
  boi_canh: string;
  nhan_vat: Character[];
  chu_de: string[];
  cot_truyen_tong_quat: string;
  original_source?: string; // SOURCE_ORIGINAL: Immutable storage for user input
  additional_sources?: {
      id: string;
      content: string;
      timestamp: string;
  }[]; // SOURCE_APPEND: Content added later
}

export interface Item {
  so_muc: number;
  tom_tat_muc: string;
  noi_dung?: string; // Content written by writer agent
  last_updated?: number;
}

export interface Section {
  so_phan: number;
  tom_tat_phan: string;
  muc: Item[];
}

export interface Chapter {
  so_chuong: number;
  ten_chuong: string;
  tom_tat_chuong: string;
  phan: Section[];
}

export interface StoryStructure {
  chuong: Chapter[];
}

export interface AgentLogEntry {
  id: string;
  timestamp: number;
  agentName: string;
  message: string;
  type: 'info' | 'success' | 'error' | 'working';
}

export enum AppState {
  INPUT = 'INPUT',
  ANALYZING = 'ANALYZING',
  PLANNING = 'PLANNING',
  WRITING = 'WRITING',
}

export interface UserPreferences {
  tone: string;
  targetAudience: string;
  writingStyle: string;
  focusElements: string[];
}

// --- CONTENT LIBRARY ENGINE TYPES ---

export type ContentType = 'chuong' | 'phan' | 'muc' | 'tiep_noi' | 'tom_tat' | 'timeline' | 'nhan_vat' | 'story_bible' | 'structure';

export interface LibraryItem {
  id: string;
  loai_noi_dung: ContentType;
  duong_dan: string; // path: story/chapter/section/item
  noi_dung: any; // Can be string or JSON object
  tom_tat?: string;
  metadata?: Record<string, any>;
  thoi_gian_tao: string;
  thoi_gian_cap_nhat: string;
  version: number;
}

// --- STORY LIFECYCLE CONTROLLER TYPES ---

export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface ProjectMetadata {
    id: string;
    name: string;
    status: ProjectStatus;
    createdAt: number;
    lastModified: number;
    description?: string;
}