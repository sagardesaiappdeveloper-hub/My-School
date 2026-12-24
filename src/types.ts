export type Language = 'mr' | 'hi' | 'en';

export type MemoryCategory =
  | 'all'
  | 'classroom'
  | 'picnic'
  | 'farewell'
  | 'festivals'
  | 'reunion';

export type FrameStyle = 'none' | 'gold' | 'royal' | 'polaroid' | 'antique';

export type SlideshowTransition = 'crossfade' | 'zoom' | 'slide' | 'soft';

export type MusicTrackId = 'golden_nostalgia' | 'friendship_waltz' | 'evening_breeze' | 'silent';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export type PhoneVisibility = 'all' | 'admin_only' | 'selected' | 'none';

export type EventType =
  | 'birthday'
  | 'wedding'
  | 'anniversary'
  | 'puja'
  | 'vastushanti'
  | 'naamkaran'
  | 'munj'
  | 'sakharpuda'
  | 'gruhpravesh'
  | 'other';

export interface PhotoAdjustments {
  brightness: number; // 50 - 150
  contrast: number; // 50 - 160
  saturation: number; // 0 - 180
  warmth: number; // 0 - 100 (sepia-like gentle warmth)
  fade: number; // 0 - 40
  vignette: number; // 0 - 80
  grayscale: number; // 0 - 100
  presetId: string;
}

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  fade: 0,
  vignette: 0,
  grayscale: 0,
  presetId: 'original',
};

export interface LocalizedText {
  mr: string;
  hi: string;
  en: string;
}

export type MediaType = 'image' | 'video';

export interface MemoryItem {
  id: string;
  ownerUid?: string;
  title: LocalizedText;
  story: LocalizedText;
  year: string;
  dateLabel?: string;
  location: LocalizedText;
  category: Exclude<MemoryCategory, 'all'>;
  friends: string[];
  imageSrc: string;
  mediaType?: MediaType;
  mimeType?: string;
  mediaBlob?: Blob;
  fileName?: string;
  driveFileId?: string;
  driveThumbnail?: string;
  originalSize?: number;
  compressedSize?: number;
  rotation?: number;
  isFavorite: boolean;
  frame: FrameStyle;
  adjustments: PhotoAdjustments;
  createdAt: number;
  isCustom?: boolean;
  approvalStatus?: ApprovalStatus;
}

export interface FriendshipNote {
  id: string;
  ownerUid?: string;
  author: string;
  batch: string;
  message: LocalizedText;
  createdAt: number;
  isCustom?: boolean;
  approvalStatus?: ApprovalStatus;
}

export interface FriendContact {
  id: string;
  ownerUid?: string;
  name: string;
  phone: string;
  village: string;
  currentLocation: string;
  school: string;
  addedBy?: string;
  isBlocked: boolean;
  canViewOthersPhones: boolean;
  hideMyPhone: boolean;
  phoneVisibility?: PhoneVisibility;
  allowedViewerUids?: string[];
  birthDate?: string; // YYYY-MM-DD
  approvalStatus: ApprovalStatus;
  createdAt: number;
}

export interface MemberProfile {
  uid: string;
  displayName: string;
  email: string;
  isBlocked: boolean;
  canPost: boolean;
  role: 'admin' | 'member';
  createdAt: number;
  lastActiveAt: number;
}

export interface FamilyEvent {
  id: string;
  ownerUid: string;
  ownerEmail?: string;
  eventType: EventType;
  hostName: string;
  honoreeName: string;
  eventDate: string; // YYYY-MM-DD
  eventDay: string;
  eventTime: string;
  venue: string;
  fullAddress: string;
  inviterName: string;
  contactPhone: string;
  specialInfo: string;
  cardTitle: string;
  cardBlessing: string;
  cardTheme: string;
  photoDriveFileId?: string;
  photoUrl?: string;
  approvalStatus: ApprovalStatus;
  rejectionReason: string;
  guestCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface InviteeRecord {
  id: string;
  ownerUid: string;
  name: string;
  phone: string;
  village: string;
  address: string;
  familyCount: number;
  sourceFile: string;
  createdAt: number;
}
