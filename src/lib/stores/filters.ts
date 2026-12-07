import { writable, get, derived } from 'svelte/store';
import { browser } from '$app/environment';

const STRAPI_URL = import.meta.env.VITE_STRAPI_URL;

export const isFiltersLoading = writable(false);

interface FilterItem {
  id: number;
  documentId?: string;
  name: string;
  value?: string;
  icon?: string | null;
  category?: { name: string } | null;
}

function deduplicateByKey<T extends FilterItem>(items: T[] = []): T[] {
  const map = new Map<string, T>();

  for (const item of items) {
    const key = (item.value || item.name || String(item.id)).toUpperCase();
    const existing = map.get(key);

    if (!existing) {
      map.set(key, item);
      continue;
    }

    // Prefer the canonical entry that has an icon, or the earliest id
    if (!existing.icon && item.icon) {
      map.set(key, item);
    } else if (Boolean(existing.icon) === Boolean(item.icon) && item.id < existing.id) {
      map.set(key, item);
    }
  }

  return Array.from(map.values());
}

const filterData = writable<{
  maps: FilterItem[];
  teams: FilterItem[];
  types: FilterItem[];
  collections: FilterItem[];
}>({
  maps: [],
  teams: [],
  types: [],
  collections: []
});

export const mapOptions = derived(filterData, ($data) => $data.maps);
export const teamOptions = derived(filterData, ($data) => $data.teams);
export const grenadeTypes = derived(filterData, ($data) => $data.types);
export const collections = derived(filterData, ($data) => $data.collections);

export const filters = writable({
  map: 'All Maps',
  team: 'Both Teams',
  grenade: 'All Grenades',
  collection: 'No Collection'
});

let isDataLoaded = false;
let loadingPromise: Promise<void> | null = null;

export async function loadFilterData() {
  if (!browser) return;

  if (loadingPromise) {
    return loadingPromise;
  }

  if (isDataLoaded || get(isFiltersLoading)) {
    return;
  }

  isFiltersLoading.set(true);

  loadingPromise = (async () => {
    try {
      const pageQuery = 'populate=*&pagination[pageSize]=100';
      const [mapsRes, teamsRes, typesRes, collectionsRes] = await Promise.all([
        fetch(`${STRAPI_URL}/api/maps?${pageQuery}`),
        fetch(`${STRAPI_URL}/api/teams?${pageQuery}`),
        fetch(`${STRAPI_URL}/api/types?${pageQuery}`),
        fetch(`${STRAPI_URL}/api/collections?${pageQuery}`)
      ]);

      const [mapsData, teamsData, typesData, collectionsData] = await Promise.all([
        mapsRes.json(),
        teamsRes.json(),
        typesRes.json(),
        collectionsRes.json()
      ]);

      filterData.set({
        maps: deduplicateByKey(mapsData.data || []),
        teams: deduplicateByKey(teamsData.data || []),
        types: deduplicateByKey(typesData.data || []),
        collections: deduplicateByKey(collectionsData.data || [])
      });

      isDataLoaded = true;
    } catch (error) {
      console.error('Error loading filter data:', error);
    } finally {
      isFiltersLoading.set(false);
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

export function resetFilterData() {
  isDataLoaded = false;
  filterData.set({
    maps: [],
    teams: [],
    types: [],
    collections: []
  });
}
