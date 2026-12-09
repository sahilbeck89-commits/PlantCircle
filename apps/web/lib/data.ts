import {
  AuthCredentials,
  AuthResponse,
  CareSchedule,
  CommunityPost,
  DashboardData,
  Group,
  Plant,
  PostComment,
  PostType,
  ResendConfirmationResponse,
  ScheduleCareType,
  User,
  WateringResult,
  WateringStatus,
} from "@/types";
import { ApiError, apiRequest, getAccessToken } from "./api-client";
import {
  formatAuthError,
  getAuthRedirectUrl,
  isEmailNotConfirmedError,
  logSanitizedAuthDiagnostic,
} from "./auth-helpers";
import {
  MOCK_CURRENT_USER,
  MOCK_GROUPS,
  MOCK_PLANTS,
  MOCK_WEATHER_NOTE,
} from "./mock-data";
import { getSupabaseClient, isSupabaseConfigured } from "./supabase";

const ALLOW_MOCK_FALLBACK =
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_ENABLE_MOCK_FALLBACK === "true";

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
  avatar_url?: string | null;
  bio?: string | null;
  location?: string | null;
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
    wateringRequirement:
      row.watering_frequency || `Every ${row.watering_interval_days} days`,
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
    wateringRequirement:
      scan.watering_frequency || `Every ${scan.watering_interval_days} days`,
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
  if (!token) {
    if (ALLOW_MOCK_FALLBACK) return { ...MOCK_CURRENT_USER };
    throw new ApiError(401, "Please sign in to view your profile.");
  }

  const profile = await apiRequest<ApiProfile>("/profiles/me");
  const displayName =
    profile.full_name || profile.username || "PlantCircle Member";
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
}

export async function getPlants(
  statusFilter?: WateringStatus | "all"
): Promise<Plant[]> {
  const token = await getAccessToken();
  if (!token) {
    if (ALLOW_MOCK_FALLBACK) {
      return !statusFilter || statusFilter === "all"
        ? [...plantsStore]
        : plantsStore.filter((p) => p.wateringStatus === statusFilter);
    }
    throw new ApiError(401, "Please sign in to view your plants.");
  }

  const query =
    statusFilter && statusFilter !== "all" ? `?status=${statusFilter}` : "";
  const res = await apiRequest<{ items: ApiPlant[] }>(`/plants${query}`);
  return res.items.map((item) => mapApiPlant(item));
}

export async function createPlant(input: {
  plantName: string;
  species?: string;
  wateringIntervalDays?: number;
  sunlightRequirement?: string;
  imageUrl?: string;
}): Promise<Plant> {
  const created = await apiRequest<ApiPlant>("/plants", {
    method: "POST",
    body: {
      plant_name: input.plantName.trim(),
      species: input.species?.trim() || undefined,
      watering_interval_days: input.wateringIntervalDays ?? 7,
      sunlight_requirement: input.sunlightRequirement?.trim() || undefined,
      image_url: input.imageUrl?.trim() || undefined,
    },
  });
  const qr = await apiRequest<{ qr_token: string }>(
    `/plants/${created.id}/qr-code`,
    { method: "POST", body: { regenerate: false } }
  );
  return mapApiPlant(created, qr.qr_token);
}

export async function updatePlant(
  plantId: string,
  input: {
    plantName?: string;
    species?: string;
    wateringIntervalDays?: number;
    sunlightRequirement?: string;
  }
): Promise<Plant> {
  const updated = await apiRequest<ApiPlant>(
    `/plants/${encodeURIComponent(plantId)}`,
    {
      method: "PATCH",
      body: {
        ...(input.plantName !== undefined
          ? { plant_name: input.plantName.trim() }
          : {}),
        ...(input.species !== undefined ? { species: input.species.trim() } : {}),
        ...(input.wateringIntervalDays !== undefined
          ? { watering_interval_days: input.wateringIntervalDays }
          : {}),
        ...(input.sunlightRequirement !== undefined
          ? { sunlight_requirement: input.sunlightRequirement.trim() }
          : {}),
      },
    }
  );
  return mapApiPlant(updated);
}

export async function deletePlant(plantId: string): Promise<void> {
  await apiRequest<void>(`/plants/${encodeURIComponent(plantId)}`, {
    method: "DELETE",
  });
}

export async function getGroups(): Promise<Group[]> {
  const token = await getAccessToken();
  if (!token) {
    if (ALLOW_MOCK_FALLBACK) return [...MOCK_GROUPS];
    throw new ApiError(401, "Please sign in to view community groups.");
  }

  const rows = await apiRequest<ApiGroup[]>("/groups");
  return rows.map((g) => ({
    id: g.id,
    name: g.name,
    location: g.description || "Community Circle",
    memberCount: 1,
    plantCount: 0,
  }));
}

export async function createGroup(input: {
  name: string;
  description?: string;
  visibility?: "public" | "private";
}): Promise<Group> {
  const created = await apiRequest<ApiGroup>("/groups", {
    method: "POST",
    body: {
      name: input.name.trim(),
      description: input.description?.trim() || undefined,
      visibility: input.visibility ?? "public",
    },
  });
  return {
    id: created.id,
    name: created.name,
    location: created.description || "Community Circle",
    memberCount: 1,
    plantCount: 0,
  };
}

export async function joinGroup(groupId: string): Promise<void> {
  await apiRequest(`/groups/${encodeURIComponent(groupId)}/join`, {
    method: "POST",
  });
}

export async function leaveGroup(groupId: string): Promise<void> {
  await apiRequest(`/groups/${encodeURIComponent(groupId)}/leave`, {
    method: "POST",
  });
}

export async function getDashboardData(): Promise<DashboardData> {
  const [user, allPlants, groups] = await Promise.all([
    getCurrentUser(),
    getPlants(),
    getGroups(),
  ]);

  const attentionPlants = allPlants
    .filter(
      (p) => p.wateringStatus === "overdue" || p.wateringStatus === "due_today"
    )
    .sort(
      (a, b) =>
        STATUS_PRIORITY[a.wateringStatus] - STATUS_PRIORITY[b.wateringStatus]
    );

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
    if (ALLOW_MOCK_FALLBACK) {
      const found = plantsStore.find((plant) => plant.qrToken === qrToken);
      return found ? { ...found } : null;
    }
    throw err;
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
    if (err instanceof ApiError && err.status === 401) {
      const current = await getPlantByQrToken(qrToken);
      return {
        success: false,
        requiresAuth: true,
        plant: current || MOCK_PLANTS[0],
        message: "Your session expired. Please sign in to record watering.",
      };
    }
    throw err;
  }
}

export async function loginUser(
  credentials: AuthCredentials
): Promise<AuthResponse> {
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
    const authErr = error as { message?: string; code?: string; status?: number } | null;
    logSanitizedAuthDiagnostic("auth.signInWithPassword", authErr);
    return {
      success: false,
      emailNotConfirmed: isEmailNotConfirmedError(authErr),
      error: formatAuthError(authErr, "Invalid email or password."),
      errorCode: authErr?.code,
      errorStatus: authErr?.status,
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

export async function signupUser(
  credentials: AuthCredentials
): Promise<AuthResponse> {
  if (!credentials.name?.trim()) {
    return {
      success: false,
      error:
        "Please enter your name so your community knows who watered the plants.",
    };
  }

  if (!credentials.email.includes("@") || credentials.password.length < 6) {
    return {
      success: false,
      error:
        "Please provide a valid email and a password of at least 6 characters.",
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
      emailRedirectTo: getAuthRedirectUrl(credentials.nextPath),
    },
  });

  if (error || !data.user) {
    const authErr = error as { message?: string; code?: string; status?: number } | null;
    logSanitizedAuthDiagnostic("auth.signUp", authErr);
    return {
      success: false,
      error: formatAuthError(authErr, "Unable to create account."),
      errorCode: authErr?.code,
      errorStatus: authErr?.status,
    };
  }

  const requiresEmailConfirmation = !data.session;

  return {
    success: true,
    requiresEmailConfirmation,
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

export async function resendConfirmationEmail(
  email: string,
  nextPath?: string
): Promise<ResendConfirmationResponse> {
  const trimmedEmail = email.trim();
  if (!trimmedEmail || !trimmedEmail.includes("@")) {
    return {
      success: false,
      error: "Please enter a valid email address.",
    };
  }

  if (!isSupabaseConfigured) {
    return {
      success: false,
      error: "Supabase is not configured in apps/web/.env.local.",
    };
  }

  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: trimmedEmail,
    options: {
      emailRedirectTo: getAuthRedirectUrl(nextPath),
    },
  });

  if (error) {
    const authErr = error as { message?: string; code?: string; status?: number };
    logSanitizedAuthDiagnostic("auth.resend", authErr);
    return {
      success: false,
      error: formatAuthError(authErr, "Unable to resend confirmation email."),
    };
  }

  return {
    success: true,
    message:
      "If an unconfirmed account exists for this email, a confirmation link has been sent. Please check your inbox and spam folder.",
  };
}

export async function getProfileDetails(): Promise<ApiProfile> {
  return apiRequest<ApiProfile>("/profiles/me");
}

export async function updateProfile(input: {
  fullName?: string;
  username?: string;
  bio?: string;
  location?: string;
  avatarUrl?: string;
}): Promise<ApiProfile> {
  return apiRequest<ApiProfile>("/profiles/me", {
    method: "PATCH",
    body: {
      ...(input.fullName !== undefined ? { full_name: input.fullName.trim() } : {}),
      ...(input.username !== undefined ? { username: input.username.trim() } : {}),
      ...(input.bio !== undefined ? { bio: input.bio.trim() } : {}),
      ...(input.location !== undefined ? { location: input.location.trim() } : {}),
      ...(input.avatarUrl !== undefined ? { avatar_url: input.avatarUrl } : {}),
    },
  });
}

export async function logoutUser(): Promise<void> {
  if (!isSupabaseConfigured) return;
  await getSupabaseClient().auth.signOut();
}

export async function uploadImage(
  bucket: "avatars" | "plant-images" | "group-covers" | "community-posts",
  file: File
): Promise<{ path: string; publicUrl: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await apiRequest<{ path: string; public_url: string }>(
    `/storage/${bucket}/upload`,
    { method: "POST", body: formData }
  );
  return { path: res.path, publicUrl: res.public_url };
}

export async function getSchedules(): Promise<CareSchedule[]> {
  const rows = await apiRequest<
    {
      id: string;
      plant_id: string;
      care_type: ScheduleCareType;
      frequency_days: number;
      next_due_at: string;
      reminder_enabled: boolean;
    }[]
  >("/schedules");
  return rows.map((r) => ({
    id: r.id,
    plantId: r.plant_id,
    careType: r.care_type,
    frequencyDays: r.frequency_days,
    nextDueAt: r.next_due_at,
    reminderEnabled: r.reminder_enabled,
  }));
}

export async function createSchedule(input: {
  plantId: string;
  careType: ScheduleCareType;
  frequencyDays: number;
}): Promise<CareSchedule> {
  const r = await apiRequest<{
    id: string;
    plant_id: string;
    care_type: ScheduleCareType;
    frequency_days: number;
    next_due_at: string;
    reminder_enabled: boolean;
  }>("/schedules", {
    method: "POST",
    body: {
      plant_id: input.plantId,
      care_type: input.careType,
      frequency_days: input.frequencyDays,
    },
  });
  return {
    id: r.id,
    plantId: r.plant_id,
    careType: r.care_type,
    frequencyDays: r.frequency_days,
    nextDueAt: r.next_due_at,
    reminderEnabled: r.reminder_enabled,
  };
}

export async function toggleScheduleReminder(
  scheduleId: string,
  reminderEnabled: boolean
): Promise<CareSchedule> {
  const r = await apiRequest<{
    id: string;
    plant_id: string;
    care_type: ScheduleCareType;
    frequency_days: number;
    next_due_at: string;
    reminder_enabled: boolean;
  }>(`/schedules/${encodeURIComponent(scheduleId)}`, {
    method: "PATCH",
    body: { reminder_enabled: reminderEnabled },
  });
  return {
    id: r.id,
    plantId: r.plant_id,
    careType: r.care_type,
    frequencyDays: r.frequency_days,
    nextDueAt: r.next_due_at,
    reminderEnabled: r.reminder_enabled,
  };
}

export async function deleteSchedule(scheduleId: string): Promise<void> {
  await apiRequest(`/schedules/${encodeURIComponent(scheduleId)}`, {
    method: "DELETE",
  });
}

export async function getPosts(params?: {
  postType?: PostType | "all";
  q?: string;
}): Promise<CommunityPost[]> {
  const sp = new URLSearchParams();
  if (params?.postType && params.postType !== "all") {
    sp.set("post_type", params.postType);
  }
  if (params?.q?.trim()) {
    sp.set("q", params.q.trim());
  }
  const qs = sp.toString();
  const res = await apiRequest<{
    items: {
      id: string;
      user_id: string;
      group_id?: string | null;
      title: string;
      content: string;
      image_url?: string | null;
      post_type: PostType;
      like_count: number;
      comment_count: number;
      created_at?: string | null;
    }[];
  }>(`/posts${qs ? `?${qs}` : ""}`);
  return res.items.map((p) => ({
    id: p.id,
    userId: p.user_id,
    groupId: p.group_id || undefined,
    title: p.title,
    content: p.content,
    imageUrl: p.image_url || undefined,
    postType: p.post_type,
    likeCount: p.like_count,
    commentCount: p.comment_count,
    createdAt: p.created_at || undefined,
  }));
}

export async function createPost(input: {
  title: string;
  content: string;
  postType: PostType;
  imageUrl?: string;
}): Promise<CommunityPost> {
  const p = await apiRequest<{
    id: string;
    user_id: string;
    group_id?: string | null;
    title: string;
    content: string;
    image_url?: string | null;
    post_type: PostType;
    like_count: number;
    comment_count: number;
    created_at?: string | null;
  }>("/posts", {
    method: "POST",
    body: {
      title: input.title.trim(),
      content: input.content.trim(),
      post_type: input.postType,
      image_url: input.imageUrl || undefined,
    },
  });
  return {
    id: p.id,
    userId: p.user_id,
    groupId: p.group_id || undefined,
    title: p.title,
    content: p.content,
    imageUrl: p.image_url || undefined,
    postType: p.post_type,
    likeCount: p.like_count,
    commentCount: p.comment_count,
    createdAt: p.created_at || undefined,
  };
}

export async function deletePost(postId: string): Promise<void> {
  await apiRequest(`/posts/${encodeURIComponent(postId)}`, {
    method: "DELETE",
  });
}

export async function likePost(postId: string): Promise<void> {
  await apiRequest(`/posts/${encodeURIComponent(postId)}/like`, {
    method: "POST",
  });
}

export async function getComments(postId: string): Promise<PostComment[]> {
  const rows = await apiRequest<
    {
      id: string;
      post_id: string;
      user_id: string;
      content: string;
      created_at?: string | null;
    }[]
  >(`/posts/${encodeURIComponent(postId)}/comments`);
  return rows.map((c) => ({
    id: c.id,
    postId: c.post_id,
    userId: c.user_id,
    content: c.content,
    createdAt: c.created_at || undefined,
  }));
}

export async function createComment(
  postId: string,
  content: string
): Promise<PostComment> {
  const c = await apiRequest<{
    id: string;
    post_id: string;
    user_id: string;
    content: string;
    created_at?: string | null;
  }>(`/posts/${encodeURIComponent(postId)}/comments`, {
    method: "POST",
    body: { content: content.trim() },
  });
  return {
    id: c.id,
    postId: c.post_id,
    userId: c.user_id,
    content: c.content,
    createdAt: c.created_at || undefined,
  };
}
