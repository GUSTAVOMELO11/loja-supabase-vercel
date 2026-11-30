import type { ThemeSnapshot } from './admin.functions';
export type EditorDraft = { version: 1; snapshot: ThemeSnapshot; pageId: string; productSlug: string; savedAt: string };
export function editorDraftKey(storeId: string, userId: string) { return `theme-editor:draft:v1:${userId}:${storeId}`; }
export function mergeVisualSnapshot<T extends { checkout?: object; header?: object }>(published: T, snapshot: ThemeSnapshot): T {
 return { ...published, ...snapshot, checkout: { ...published.checkout, ...snapshot.checkout }, header: { ...published.header, ...snapshot.header }, ...(snapshot.home ? { home: snapshot.home } : {}) };
}
export function restoreEditorDraft(raw: string | null): EditorDraft | null {
 if (!raw) return null;
 try { const value = JSON.parse(raw); return value.version === 1 && value.snapshot && typeof value.snapshot === 'object' && typeof value.pageId === 'string' ? value : null; } catch { return null; }
}
