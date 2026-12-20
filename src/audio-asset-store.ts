import type { WorkspaceScope } from './workspace-storage';
export type CabinAudioRole = 'mood' | 'welcome' | 'tour';

export type StoredCabinAudioAsset = {
  readonly key: string;
  readonly projectId: string;
  readonly role: CabinAudioRole;
  readonly sceneId: string | null;
  readonly title: string;
  readonly fileName: string;
  readonly mediaType: string;
  readonly rightsReference: string;
  readonly savedAt: string;
  readonly blob: Blob;
};

const DATABASE_NAME = 'adigun-cabin-audio-assets';
const DATABASE_VERSION = 1;
const STORE_NAME = 'audio-assets';
const databases = new Map<string, Promise<IDBDatabase>>();
function assertScope(scope?: WorkspaceScope) { if (scope && !scope.active) throw new Error('Account workspace changed'); }

/** Keeps browser-local audio roles isolated by project and scene without putting media in scene exports. */
export function cabinAudioAssetKey(projectId: string, role: CabinAudioRole, sceneId?: string): string {
  return JSON.stringify([projectId, role, role === 'mood' ? sceneId ?? '' : '']);
}

function openAudioDatabase(scope?: WorkspaceScope): Promise<IDBDatabase> {
  assertScope(scope);
  const databaseName = scope ? DATABASE_NAME + '/v2/' + scope.prefix : DATABASE_NAME;
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('IndexedDB is unavailable in this browser.'));
  const existing = databases.get(databaseName);
  if (existing) return existing;

  const databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME, { keyPath: 'key' });
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => {
        database.close();
        databases.delete(databaseName);
      };
      resolve(database);
    };
    request.onerror = () => {
      databases.delete(databaseName);
      reject(request.error ?? new Error('Could not open browser-local audio storage.'));
    };
    request.onblocked = () => {
      databases.delete(databaseName);
      reject(new Error('Browser-local audio storage is busy in another tab.'));
    };
  });
  databases.set(databaseName, databasePromise);
  return databasePromise;
}

export async function saveCabinAudioAsset(asset: StoredCabinAudioAsset, scope?: WorkspaceScope): Promise<void> {
  const database = await openAudioDatabase(scope);
  assertScope(scope);
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(asset);
    transaction.oncomplete = () => { try { assertScope(scope); resolve(); } catch (error) { reject(error); } };
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the browser-local audio asset.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser-local audio save was aborted.'));
  });
}

export async function readCabinAudioAsset(key: string, scope?: WorkspaceScope): Promise<StoredCabinAudioAsset | undefined> {
  const database = await openAudioDatabase(scope);
  assertScope(scope);
  return new Promise<StoredCabinAudioAsset | undefined>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(key);
    let result: StoredCabinAudioAsset | undefined;
    request.onsuccess = () => { result = request.result as StoredCabinAudioAsset | undefined; };
    transaction.oncomplete = () => { try { assertScope(scope); resolve(result); } catch (error) { reject(error); } };
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not read the browser-local audio asset.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser-local audio read was aborted.'));
  });
}

export async function deleteCabinAudioAsset(key: string, scope?: WorkspaceScope): Promise<void> {
  const database = await openAudioDatabase(scope);
  assertScope(scope);
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => { try { assertScope(scope); resolve(); } catch (error) { reject(error); } };
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove the browser-local audio asset.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser-local audio removal was aborted.'));
  });
}
