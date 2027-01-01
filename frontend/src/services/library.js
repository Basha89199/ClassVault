import { api } from "./api.js";

export async function fetchCurrentUser(signal) {
  const response = await api.get("/accounts/me/", { signal });
  return response.data;
}

export async function registerStudent(payload, signal) {
  const response = await api.post("/accounts/register/", payload, { signal });
  return response.data;
}

export async function requestStudentPasswordReset(email, signal) {
  const response = await api.post(
    "/accounts/password-reset/",
    { email },
    { signal }
  );
  return response.data;
}

export async function confirmStudentPasswordReset(payload, signal) {
  const response = await api.post(
    "/accounts/password-reset/confirm/",
    payload,
    { signal }
  );
  return response.data;
}

export async function uploadProfilePicture(file, signal) {
  const formData = new FormData();
  formData.append("profile_picture", file);
  const response = await api.patch("/accounts/me/", formData, {
    signal,
    headers: { "Content-Type": "multipart/form-data" }
  });
  return response.data;
}

export async function removeProfilePicture(signal) {
  const response = await api.patch(
    "/accounts/me/",
    { profile_picture: null },
    { signal }
  );
  return response.data;
}

export async function fetchSubjects(params = {}, signal) {
  const response = await api.get("/subjects/", { params, signal });
  return response.data;
}

export async function fetchSubject(subjectId, signal) {
  const response = await api.get(`/subjects/${encodeURIComponent(subjectId)}/`, { signal });
  return response.data;
}

export async function fetchVideos(params = {}, signal) {
  const response = await api.get("/videos/", { params, signal });
  return response.data;
}

export async function fetchVideo(videoId, signal) {
  const response = await api.get(`/videos/${encodeURIComponent(videoId)}/`, { signal });
  return response.data;
}

export async function submitVideo(payload, signal) {
  const response = await api.post("/videos/", payload, { signal });
  return response.data;
}

export async function updateVideo(videoId, payload, signal) {
  const response = await api.patch(`/videos/${encodeURIComponent(videoId)}/`, payload, { signal });
  return response.data;
}

export async function reportVideo(videoId, payload, signal) {
  const response = await api.post(
    `/videos/${encodeURIComponent(videoId)}/reports/`,
    payload,
    { signal }
  );
  return response.data;
}

export function getCollection(data) {
  const items = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray(data.results)
      ? data.results
      : null;

  if (!items) {
    throw new Error("The server returned an unexpected collection format.");
  }

  const count = Array.isArray(data) ? items.length : Number(data.count ?? items.length);

  if (!Number.isFinite(count) || count < 0) {
    throw new Error("The server returned an invalid collection count.");
  }

  return {
    items,
    count
  };
}

export function getDriveFileId(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (host !== "drive.google.com" && host !== "docs.google.com")
    ) {
      return null;
    }

    const match =
      url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/) ||
      url.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/) ||
      url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/) ||
      url.pathname.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/);
    const id = match?.[1] || url.searchParams.get("id");

    return id && /^[a-zA-Z0-9_-]{10,}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function getDisplayName(user) {
  return (
    user?.full_name ||
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.roll_number ||
    user?.username ||
    user?.email ||
    "Student"
  );
}

export function getPresenterName(video) {
  const presenter = video?.presenter || video?.student || video?.user;
  return (
    presenter?.full_name ||
    [presenter?.first_name, presenter?.last_name].filter(Boolean).join(" ") ||
    presenter?.roll_number ||
    presenter?.username ||
    presenter?.name ||
    "Student presenter"
  );
}
