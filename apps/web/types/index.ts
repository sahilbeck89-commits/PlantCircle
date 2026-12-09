export type WateringStatus = "overdue" | "due_today" | "healthy" | "recently_watered";

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarInitials: string;
}

export interface Group {
  id: string;
  name: string;
  location: string;
  memberCount: number;
  plantCount: number;
}

export interface CareHistoryEntry {
  id: string;
  plantId: string;
  action: "watered" | "misted" | "fertilized";
  actorName: string;
  timestamp: string;
  note?: string;
}

export interface Plant {
  id: string;
  qrToken: string;
  name: string;
  scientificName: string;
  imageUrl: string;
  groupId: string;
  groupName: string;
  locationDetail: string;
  wateringStatus: WateringStatus;
  wateringRequirement: string;
  wateringIntervalDays: number;
  sunlightRequirement: string;
  lastWateredAt: string;
  lastWateredBy: string;
  nextWateringDate: string;
  notes?: string;
}

export interface WeatherNote {
  id: string;
  location: string;
  condition: string;
  temperatureC: number;
  advisory: string;
  isMock: true;
}

export interface DashboardStats {
  totalPlants: number;
  needingAttention: number;
  wateredToday: number;
  activeGroups: number;
}

export interface DashboardData {
  user: User;
  stats: DashboardStats;
  attentionPlants: Plant[];
  allPlants: Plant[];
  weatherNote: WeatherNote;
}

export interface WateringResult {
  success: boolean;
  requiresAuth?: boolean;
  plant: Plant;
  message: string;
}

export interface AuthCredentials {
  email: string;
  password: string;
  name?: string;
  rememberMe?: boolean;
  nextPath?: string;
}

export interface AuthResponse {
  success: boolean;
  user?: User;
  requiresEmailConfirmation?: boolean;
  emailNotConfirmed?: boolean;
  error?: string;
  errorCode?: string;
  errorStatus?: number;
}

export interface ResendConfirmationResponse {
  success: boolean;
  message?: string;
  error?: string;
}

export type ScheduleCareType = "watering" | "fertilizing" | "pruning" | "misting" | "other";

export interface CareSchedule {
  id: string;
  plantId: string;
  careType: ScheduleCareType;
  frequencyDays: number;
  nextDueAt: string;
  reminderEnabled: boolean;
}

export type PostType = "discussion" | "question" | "help";

export interface CommunityPost {
  id: string;
  userId: string;
  groupId?: string;
  title: string;
  content: string;
  imageUrl?: string;
  postType: PostType;
  likeCount: number;
  commentCount: number;
  createdAt?: string;
}

export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  content: string;
  createdAt?: string;
}

