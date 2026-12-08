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
}

export interface AuthResponse {
  success: boolean;
  user?: User;
  error?: string;
}

