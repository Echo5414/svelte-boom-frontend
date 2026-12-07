import { writable, get } from 'svelte/store';
import { browser } from '$app/environment';

const STRAPI_URL = import.meta.env.VITE_STRAPI_URL;

export interface GrenadeItem {
  id: number;
  documentId: string;
  title: string;
  author: string;
  likes: number;
  views: number;
  type: string;
  map: string;
  team: string;
  createdAt: string;
  publishedAt?: string | null;
  status: 'published' | 'draft';
  image: string;
  video: {
    src: string;
    preview: string;
  } | null;
  likedBy: Array<{ id: number; username?: string }>;
}

export const grenadeStore = writable({
  lastUpdate: Date.now()
});

export const publishedGrenades = writable<GrenadeItem[]>([]);
export const grenadesLoading = writable<boolean>(true);

let isLoaded = false;
let fetchPromise: Promise<void> | null = null;

export function mapApiGrenade(grenade: any): GrenadeItem {
  return {
    id: grenade.id,
    documentId: grenade.documentId,
    title: grenade.title || 'Untitled',
    author: grenade.user?.username || 'Unknown',
    likes: grenade.likes || 0,
    views: grenade.views || 0,
    type: grenade.type?.name || 'Unknown',
    map: grenade.map?.name || 'Unknown',
    team: grenade.team?.name || 'Unknown',
    createdAt: grenade.createdAt,
    publishedAt: grenade.publishedAt,
    status: grenade.publishedAt ? 'published' : 'draft',
    image: grenade.thumbnail ? `${STRAPI_URL}${grenade.thumbnail.url}` : '/images/default.jpg',
    video: grenade.video
      ? {
          src: `${STRAPI_URL}${grenade.video.url}`,
          preview: grenade.thumbnail
            ? `${STRAPI_URL}${grenade.thumbnail.url}`
            : '/images/default.jpg'
        }
      : null,
    likedBy: Array.isArray(grenade.likedBy)
      ? grenade.likedBy.map((u: any) => ({ id: u.id, username: u.username }))
      : []
  };
}

export async function loadPublishedGrenades(force = false): Promise<void> {
  if (!browser) return;

  if (fetchPromise) {
    return fetchPromise;
  }

  if (isLoaded && !force) {
    return;
  }

  if (!isLoaded) {
    grenadesLoading.set(true);
  }

  fetchPromise = (async () => {
    try {
      const pageSize = 100;
      const firstRes = await fetch(
        `${STRAPI_URL}/api/grenades?status=published&populate=*&pagination[page]=1&pagination[pageSize]=${pageSize}`
      );
      if (!firstRes.ok) {
        throw new Error(`Failed to fetch grenades: ${firstRes.status}`);
      }

      const firstJson = await firstRes.json();
      let allItems = Array.isArray(firstJson.data) ? [...firstJson.data] : [];
      const pageCount = firstJson.meta?.pagination?.pageCount || 1;

      if (pageCount > 1) {
        const remainingRequests = [];
        for (let page = 2; page <= pageCount; page++) {
          remainingRequests.push(
            fetch(
              `${STRAPI_URL}/api/grenades?status=published&populate=*&pagination[page]=${page}&pagination[pageSize]=${pageSize}`
            ).then((r) => r.json())
          );
        }
        const remainingPages = await Promise.all(remainingRequests);
        for (const pageJson of remainingPages) {
          if (Array.isArray(pageJson.data)) {
            allItems = allItems.concat(pageJson.data);
          }
        }
      }

      const mapped = allItems
        .map(mapApiGrenade)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      publishedGrenades.set(mapped);
      isLoaded = true;
    } catch (error) {
      console.error('Error fetching published grenades:', error);
    } finally {
      grenadesLoading.set(false);
      fetchPromise = null;
    }
  })();

  return fetchPromise;
}

export function updateGrenadeInStore(
  documentId: string,
  patch: Partial<Pick<GrenadeItem, 'likes' | 'views' | 'likedBy'>>
) {
  publishedGrenades.update((list) =>
    list.map((g) => (g.documentId === documentId ? { ...g, ...patch } : g))
  );
}

export function notifyGrenadeChange() {
  grenadeStore.update((state) => ({
    ...state,
    lastUpdate: Date.now()
  }));
  if (browser && get(publishedGrenades).length >= 0) {
    loadPublishedGrenades(true);
  }
}
