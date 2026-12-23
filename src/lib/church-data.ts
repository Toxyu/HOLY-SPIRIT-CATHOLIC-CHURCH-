export type ChurchEvent = {
  id: string;
  group_slug: "cwa" | "cma" | "mym" | "ysc" | "youth" | null;
  title: string;
  description: string;
  category: string;
  starts_at: string;
  ends_at: string | null;
  venue: string;
};

export type ChurchNotice = {
  id: string;
  title: string;
  body: string;
  published_at: string | null;
};

export type FaithResource = {
  id: string;
  title: string;
  description: string;
  resource_type: string;
  price_kes: number;
  requires_payment: boolean;
};

function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Church information service is not configured.");
  return { url: url.replace(/\/$/, ""), key };
}

async function publicRows<T>(table: string, query: URLSearchParams): Promise<T[]> {
  const { url, key } = supabaseConfig();
  const response = await fetch(`${url}/rest/v1/${table}?${query.toString()}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Unable to load ${table} (${response.status}).`);
  return response.json() as Promise<T[]>;
}

export function getPublishedEvents(from: string, to: string, groupSlug?: string) {
  const query = new URLSearchParams({
    select: "id,group_slug,title,description,category,starts_at,ends_at,venue",
    published: "eq.true",
    starts_at: `gte.${from}`,
    and: `(starts_at.lt.${to})`,
    order: "starts_at.asc",
  });
  if (groupSlug) query.set("group_slug", `eq.${groupSlug}`);
  return publicRows<ChurchEvent>("church_events", query);
}

export function getPublishedNotices() {
  const query = new URLSearchParams({
    select: "id,title,body,published_at",
    published: "eq.true",
    order: "published_at.desc.nullslast",
    limit: "30",
  });
  return publicRows<ChurchNotice>("church_notices", query);
}

export function getPublishedResources() {
  const query = new URLSearchParams({
    select: "id,title,description,resource_type,price_kes,requires_payment",
    published: "eq.true",
    order: "created_at.desc",
  });
  return publicRows<FaithResource>("faith_resources", query);
}
