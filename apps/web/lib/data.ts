import {
  AuthCredentials,
  AuthResponse,
  DashboardData,
  Group,
  Plant,
  User,
  WateringResult,
  WateringStatus,
} from "@/types";
import { ApiError, apiRequest, getAccessToken } from "./api-client";
import {
  MOCK_CURRENT_USER,
  MOCK_GROUPS,
  MOCK_PLANTS,
  MOCK_WEATHER_NOTE,
} from "./mock-data";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

interface ApiPlant {
  id: string;
  plant_name: string;
  scientific_name?: string | null;
  image_url?: string | null;
  group_id?: string | null;
  group_name?: string | null;
  location_detail?: string | null;
  watering_status: WateringStatus;
  watering_frequency?: string | null;
  watering_interval_days: number;
  sunlight_requirement?: string | null;
  last_watered_at?: string | null;
  last_watered_by?: string | null;
  next_watering_at?: string | null;
  description?: string | null;
  qr_token?: string;
}

interface ApiPublicScan {
  plant_id: string;
  qr_token: string;
  plant_name: string;
  scientific_name?: string | null;
  description?: string | null;
  image_url?: string | null;
  group_name?: string | null;
  location_detail?: string | null;
  sunlight_requirement?: string | null;
  watering_frequency?: string | null;
  watering_interval_days: number;
  last_watered_at?: string | null;
  last_watered_by?: string | null;
  next_watering_at?: string | null;
  watering_status: WateringStatus;
}

interface ApiGroup {
  id: string;
  name: string;
  description?: string | null;
}

interface ApiProfile {
  id: string;
  username?: string | null;
  full_name: string;
}

const plantsStore: Plant[] = MOCK_PLANTS.map((p) => ({ ...p }));

const STATUS_PRIORITY: Record<WateringStatus, number> = {
  overdue: 0,
  due_today: 1,
  healthy: 2,
  recently_watered: 3,
};

function mapApiPlant(row: ApiPlant, fallbackQrToken = ""): Plant {
  return {
    id: row.id,
    qrToken: row.qr_token || fallbackQrToken || row.id,
    name: row.plant_name,
    scientificName: row.scientific_name || "",
    imageUrl: row.image_url || "/images/plants/monstera.jpg",
    groupId: row.group_id || "",
    groupName: row.group_name || "Personal Collection",
    locationDetail: row.location_detail || "Indoor space",
    wateringStatus: row.watering_status,
    wateringRequirement: row.watering_frequency || `Every ${row.watering_interval_days} days`,
    wateringIntervalDays: row.watering_interval_days || 7,
    sunlightRequirement: row.sunlight_requirement || "Indirect light",
    lastWateredAt: row.last_watered_at || new Date().toISOString(),
    lastWateredBy: row.last_watered_by || "Community Member",
    nextWateringDate: row.next_watering_at || new Date().toISOString(),
    notes: row.description || undefined,
  };
}

function mapPublicScanToPlant(scan: ApiPublicScan): Plant {
  return {
    id: scan.plant_id,
    qrToken: scan.qr_token,
    name: scan.plant_name,
    scientificName: scan.scientific_name || "",
    imageUrl: scan.image_url || "/images/plants/monstera.jpg",
    groupId: "",
    groupName: scan.group_name || "Community Space",
    locationDetail: scan.location_detail || "Shared area",
    wateringStatus: scan.watering_status,
    wateringRequirement: scan.watering_frequency || `Every ${scan.watering_interval_days} days`,
    wateringIntervalDays: scan.watering_interval_days || 7,
    sunlightRequirement: scan.sunlight_requirement || "Indirect light",
    lastWateredAt: scan.last_watered_at || new Date().toISOString(),
    lastWateredBy: scan.last_watered_by || "Community Member",
    nextWateringDate: scan.next_watering_at || new Date().toISOString(),
    notes: scan.description || undefined,
  };
}

export async function isUserAuthenticated(): Promise<boolean> {
  const token = await getAccessToken();
  return Boolean(token);
}

export async function getCurrentUser(): Promise<User> {
  const token = await getAccessToken();
  if (token) {
    try {
      const profile = await apiRequest<ApiProfile>("/profiles/me");
      const displayName = profile.full_name || profile.username || "PlantCircle Member";
      const initials = displayName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();
      return {
        id: profile.id,
        name: displayName,
        email: "",
        role: "Community Member",
        avatarInitials: initials || "PC",
      };
    } catch {
      // Fallback to mock user if backend is offline
    }
  }
  return { ...MOCK_CURRENT_USER };
}

export async function getPlants(statusFilter?: WateringStatus | "all"): Promise<Plant[]> {
  const token = await getAccessToken();
  if (token) {
    try {
      const query = statusFilter && statusFilter !== "all" ? `?status=${statusFilter}` : "";
      const res = await apiRequest<{ items: ApiPlant[] }>(`/plants${query}`);
      return res.items.map((item) => mapApiPlant(item));
    } catch {
      // Fallback to mock store if backend is not running locally
    }
  }

  const all = [...plantsStore];
  if (!statusFilter || statusFilter === "all") {
    return all;
  }
  return all.filter((plant) => plant.wateringStatus === statusFilter);
}

export async function getGroups(): Promise<Group[]> {
  const token = await getAccessToken();
  if (token) {
    try {
      const rows = await apiRequest<ApiGroup[]>("/groups");
      return rows.map((g) => ({
        id: g.id,
        name: g.name,
        location: g.description || "Community Circle",
        memberCount: 1,
        plantCount: 0,
      }));
    } catch {
      // Fallback to mock groups if backend is offline
    }
  }
  return [...MOCK_GROUPS];
}

export async function getDashboardData(): Promise<DashboardData> {
  const [user, allPlants, groups] = await Promise.all([
    getCurrentUser(),
    getPlants(),
    getGroups(),
  ]);

  const attentionPlants = allPlants
    .filter((p) => p.wateringStatus === "overdue" || p.wateringStatus === "due_today")
    .sort((a, b) => STATUS_PRIORITY[a.wateringStatus] - STATUS_PRIORITY[b.wateringStatus]);

  const wateredToday = allPlants.filter((p) => {
    const wateredDate = new Date(p.lastWateredAt);
    const today = new Date();
    return (
      wateredDate.getDate() === today.getDate() &&
      wateredDate.getMonth() === today.getMonth() &&
      wateredDate.getFullYear() === today.getFullYear()
    );
  }).length;

  return {
    user,
    stats: {
      totalPlants: allPlants.length,
      needingAttention: attentionPlants.length,
      wateredToday,
      activeGroups: groups.length,
    },
    attentionPlants,
    allPlants,
    weatherNote: MOCK_WEATHER_NOTE,
  };
}

export async function getPlantByQrToken(qrToken: string): Promise<Plant | null> {
  try {
    const scan = await apiRequest<ApiPublicScan>(
      `/qr/${encodeURIComponent(qrToken)}/scan`,
      { requireAuth: false }
    );
    return mapPublicScanToPlant(scan);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    // Fallback to mock store when local FastAPI server is not running
    const found = plantsStore.find((plant) => plant.qrToken === qrToken);
    return found ? { ...found } : null;
  }
}

export async function recordPlantWatering(
  qrToken: string,
  notes?: string
): Promise<WateringResult> {
  const token = await getAccessToken();
  if (!token) {
    const existing = await getPlantByQrToken(qrToken);
    if (!existing) {
      throw new Error("Plant not found");
    }
    return {
      success: false,
      requiresAuth: true,
      plant: existing,
      message: "Please sign in to record watering.",
    };
  }

  try {
    const res = await apiRequest<{
      status: string;
      message: string;
      plant_id: string;
      qr_token: string;
      plant_name: string;
      last_watered_at: string;
      last_watered_by: string;
      next_watering_at: string;
    }>(`/qr/${encodeURIComponent(qrToken)}/water`, {
      method: "POST",
      body: notes?.trim() ? { notes: notes.trim() } : {},
      requireAuth: true,
    });

    const current = (await getPlantByQrToken(qrToken)) || {
      ...MOCK_PLANTS[0],
      id: res.plant_id,
      qrToken: res.qr_token,
      name: res.plant_name,
    };

    return {
      success: true,
      plant: {
        ...current,
        wateringStatus: "recently_watered",
        lastWateredAt: res.last_watered_at,
        lastWateredBy: res.last_watered_by,
        nextWateringDate: res.next_watering_at,
      },
      message: res.message,
    };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 401) {
        const current = await getPlantByQrToken(qrToken);
        return {
          success: false,
          requiresAuth: true,
          plant: current || MOCK_PLANTS[0],
          message: "Your session expired. Please sign in to record watering.",
        };
      }
      throw new Error(err.message);
    }
    throw err;
  }
}

export async function loginUser(credentials: AuthCredentials): Promise<AuthResponse> {
  if (!credentials.email.includes("@") || credentials.password.length < 6) {
    return {
      success: false,
      error: "Please enter a valid email and a password of at least 6 characters.",
    };
  }

  if (!isSupabaseConfigured) {
    return {
      success: false,
      error: "Supabase is not configured in apps/web/.env.local.",
    };
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: credentials.email.trim(),
    password: credentials.password,
  });

  if (error || !data.user) {
    return {
      success: false,
      error: error?.message || "Invalid email or password.",
    };
  }

  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ||
    data.user.email?.split("@")[0] ||
    "Member";

  return {
    success: true,
    user: {
      id: data.user.id,
      name: fullName,
      email: data.user.email || credentials.email,
      role: "Community Member",
      avatarInitials: fullName.slice(0, 2).toUpperCase(),
    },
  };
}

export async function signupUser(credentials: AuthCredentials): Promise<AuthResponse> {
  if (!credentials.name?.trim()) {
    return {
      success: false,
      error: "Please enter your name so your community knows who watered the plants.",
    };
  }

  if (!credentials.email.includes("@") || credentials.password.length < 6) {
    return {
      success: false,
      error: "Please provide a valid email and a password of at least 6 characters.",
    };
  }

  if (!isSupabaseConfigured) {
    return {
      success: false,
      error: "Supabase is not configured in apps/web/.env.local.",
    };
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: credentials.email.trim(),
    password: credentials.password,
    options: {
      data: { full_name: credentials.name.trim() },
    },
  });

  if (error || !data.user) {
    return {
      success: false,
      error: error?.message || "Unable to create account.",
    };
  }

  return {
    success: true,
    user: {
      id: data.user.id,
      name: credentials.name.trim(),
      email: data.user.email || credentials.email,
      role: "Community Member",
      avatarInitials: credentials.name
        .trim()
        .split(" ")
        .map((n) => n[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
    },
  };
}

export async function logoutUser(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await getSupabaseClient().auth.signOut();
}
