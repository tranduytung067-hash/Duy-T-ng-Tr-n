import { useEffect, useState } from 'react';

export type BannerSlotId = 'sales' | 'activation' | 'home' | 'display';

export interface BannerSlotMeta {
  id: BannerSlotId;
  label: string;
  slideIndex: number;
  description: string;
}

export const BANNER_ASPECT_RATIO = 2.1;
export const BANNER_EXPORT_WIDTH = 1260;
export const BANNER_EXPORT_HEIGHT = 600; // 1260 / 600 = 2.1

export const BANNER_SLOTS: readonly BannerSlotMeta[] = [
  { id: 'sales', label: 'Số Bán', slideIndex: 0, description: 'Hiển thị đầu phân hệ Số Bán' },
  { id: 'activation', label: 'Kích Hoạt', slideIndex: 1, description: 'Hiển thị đầu phân hệ Kích Hoạt' },
  { id: 'home', label: 'Trang Chủ', slideIndex: 2, description: 'Hiển thị đầu phân hệ Trang Chủ' },
  { id: 'display', label: 'Trưng Bày', slideIndex: 3, description: 'Hiển thị đầu phân hệ Trưng Bày' },
] as const;

export const getBannerSlotMeta = (slot: BannerSlotId): BannerSlotMeta =>
  BANNER_SLOTS.find((item) => item.id === slot) || BANNER_SLOTS[2];

interface BannerRecord {
  slot: BannerSlotId;
  blob: Blob;
  updatedAt: number;
}

const DB_NAME = 'app_custom_banners_db';
const DB_VERSION = 1;
const STORE_NAME = 'banners';

type StoreListener = () => void;

const listeners = new Set<StoreListener>();
const urlCache = new Map<BannerSlotId, { url: string; updatedAt: number }>();
let loadedFromDb = false;
let loadPromise: Promise<void> | null = null;

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber errors
    }
  });
}

function openBannerDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('Trình duyệt không hỗ trợ lưu ảnh cục bộ (IndexedDB).'));
      return;
    }
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Không mở được kho lưu ảnh.'));
  });
}

function updateCachedUrl(slot: BannerSlotId, record: BannerRecord | null) {
  const existing = urlCache.get(slot);
  if (existing && record && existing.updatedAt === record.updatedAt) {
    return;
  }
  if (existing) {
    try {
      URL.revokeObjectURL(existing.url);
    } catch {
      // ignore revoke errors
    }
    urlCache.delete(slot);
  }
  if (record?.blob) {
    urlCache.set(slot, {
      url: URL.createObjectURL(record.blob),
      updatedAt: record.updatedAt,
    });
  }
}

export async function ensureCustomBannersLoaded(): Promise<void> {
  if (loadedFromDb) return;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const db = await openBannerDb();
      const records = await new Promise<BannerRecord[]>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => resolve((req.result as BannerRecord[]) || []);
        req.onerror = () => reject(req.error || new Error('Không đọc được dữ liệu banner.'));
      });
      db.close();

      const seen = new Set<BannerSlotId>();
      for (const rec of records) {
        if (rec && rec.slot && rec.blob instanceof Blob) {
          seen.add(rec.slot);
          updateCachedUrl(rec.slot, rec);
        }
      }
      BANNER_SLOTS.forEach(({ id }) => {
        if (!seen.has(id)) updateCachedUrl(id, null);
      });
    } catch (err) {
      console.warn('Không thể tải ảnh banner tùy chọn:', err);
    } finally {
      loadedFromDb = true;
      loadPromise = null;
      notifyListeners();
    }
  })();

  return loadPromise;
}

export async function saveCustomBannerBlob(slot: BannerSlotId, blob: Blob): Promise<void> {
  const db = await openBannerDb();
  const record: BannerRecord = {
    slot,
    blob,
    updatedAt: Date.now(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Không lưu được ảnh banner.'));
    tx.onabort = () => reject(tx.error || new Error('Lưu ảnh banner bị hủy.'));
  });
  db.close();

  loadedFromDb = true;
  updateCachedUrl(slot, record);
  notifyListeners();
}

export async function deleteCustomBanner(slot: BannerSlotId): Promise<void> {
  const db = await openBannerDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Không xóa được ảnh banner.'));
    tx.onabort = () => reject(tx.error || new Error('Xóa ảnh banner bị hủy.'));
  });
  db.close();

  updateCachedUrl(slot, null);
  notifyListeners();
}

export function getCustomBannerSnapshot(): Record<BannerSlotId, string | null> {
  return {
    sales: urlCache.get('sales')?.url ?? null,
    activation: urlCache.get('activation')?.url ?? null,
    home: urlCache.get('home')?.url ?? null,
    display: urlCache.get('display')?.url ?? null,
  };
}

export function useAllCustomBanners() {
  const [banners, setBanners] = useState<Record<BannerSlotId, string | null>>(() =>
    getCustomBannerSnapshot()
  );
  const [ready, setReady] = useState<boolean>(loadedFromDb);

  useEffect(() => {
    const sync = () => {
      setBanners(getCustomBannerSnapshot());
      setReady(loadedFromDb);
    };
    listeners.add(sync);
    void ensureCustomBannersLoaded();
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  return { banners, ready };
}

export function useCustomBanner(slot: BannerSlotId) {
  const { banners, ready } = useAllCustomBanners();
  return {
    url: banners[slot],
    ready,
  };
}

export interface CropTransformParams {
  naturalWidth: number;
  naturalHeight: number;
  frameWidth: number;
  frameHeight: number;
  zoom: number;
  /** Offset in frame CSS pixels relative to centered image */
  offsetX: number;
  offsetY: number;
}

export function clampCropOffsets(
  naturalWidth: number,
  naturalHeight: number,
  frameWidth: number,
  frameHeight: number,
  zoom: number,
  offsetX: number,
  offsetY: number
): { x: number; y: number; maxX: number; maxY: number; drawWidth: number; drawHeight: number } {
  if (naturalWidth <= 0 || naturalHeight <= 0 || frameWidth <= 0 || frameHeight <= 0) {
    return { x: 0, y: 0, maxX: 0, maxY: 0, drawWidth: frameWidth, drawHeight: frameHeight };
  }
  const baseScale = Math.max(frameWidth / naturalWidth, frameHeight / naturalHeight);
  const scale = baseScale * Math.max(1, zoom);
  const drawWidth = naturalWidth * scale;
  const drawHeight = naturalHeight * scale;
  const maxX = Math.max(0, (drawWidth - frameWidth) / 2);
  const maxY = Math.max(0, (drawHeight - frameHeight) / 2);
  return {
    x: Math.max(-maxX, Math.min(maxX, offsetX)),
    y: Math.max(-maxY, Math.min(maxY, offsetY)),
    maxX,
    maxY,
    drawWidth,
    drawHeight,
  };
}

export async function renderCroppedBannerBlob(
  image: HTMLImageElement,
  params: CropTransformParams
): Promise<Blob> {
  const { naturalWidth, naturalHeight, frameWidth, frameHeight, zoom, offsetX, offsetY } = params;
  const clamped = clampCropOffsets(
    naturalWidth,
    naturalHeight,
    frameWidth,
    frameHeight,
    zoom,
    offsetX,
    offsetY
  );

  const canvas = document.createElement('canvas');
  canvas.width = BANNER_EXPORT_WIDTH;
  canvas.height = BANNER_EXPORT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không khởi tạo được trình xử lý ảnh.');
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Map visible frame rect back into natural image coordinates
  const scaleToFrame = clamped.drawWidth / naturalWidth;
  const imgLeftInFrame = (frameWidth - clamped.drawWidth) / 2 + clamped.x;
  const imgTopInFrame = (frameHeight - clamped.drawHeight) / 2 + clamped.y;

  const sx = Math.max(0, -imgLeftInFrame / scaleToFrame);
  const sy = Math.max(0, -imgTopInFrame / scaleToFrame);
  const sw = Math.min(naturalWidth - sx, frameWidth / scaleToFrame);
  const sh = Math.min(naturalHeight - sy, frameHeight / scaleToFrame);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.88)
  );
  if (!blob) {
    throw new Error('Không xuất được ảnh banner.');
  }
  return blob;
}
